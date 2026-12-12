---
marp: true
title: "Flash sale | 04 High-level design"
header: "Flash sale / 04 High-level design"
---

# 4. A flash-sale reservation and checkout system

**Input:** An eligible shopper asks to buy one unit from a fixed stock allocation.

**Output:** A hold with a deadline, then a confirmed order, an explicit failure,
or a checkout ID the buyer can use while payment is unresolved.

**Boundary:** We own the line, the stock decision, and getting the order to a
known outcome. We use the existing catalog, account service, and external
payment provider. We hand confirmed orders to fulfillment.

<!--
This is an online transaction-processing system, not an analytics pipeline, a
general shopping site, or just a rate limiter. Most traffic can read nearby
cached copies. One inventory writer decides who owns a unit. Work involving a
bank can outlive an HTTP request, so it must resume from saved progress.
-->

---

## The four-layer purchase path

```mermaid
flowchart LR
    %% The edge admits buyers; Inventory uses Redis and SQL; Kafka feeds order workers; expiry and repair recover stock and payments.
    E["CDN + queue"] -->|pass| I["Redis + SQL"]
    I -->|via Kafka| W["Order workers"]
    W -->|charge| B["Provider"]
    X["Expiry + repair"] -->|release| I
    X -->|look up| B
```

Most shoppers stop at the edge. A pass permits an attempt; a Redis ticket
selects a unit; **only a committed inventory row promises it to the buyer**.

<!--
Draw the purchase path first; then add the expiry and repair arrows. The CDN
serves product HTML, images and scripts. Queue checks stay at the edge.
Use login before the sale, per-account limits, and extra bot checks for
suspicious traffic. Give clients a retry interval with random delay; disabling
a button helps usability but is not enforcement. Passes are signed, short-lived
and bound to account and sale. Reading status and finishing accepted purchases
bypass the new-admission gate. No sale writes at the edge are authoritative.
-->

---

## Walk Maya through the four requests

1. **View:** the cached page still says available. No stock has changed.
2. **Reserve:** Redis selects a candidate unit. Inventory claims it and
   saves H7, its deadline, and `ReservationCreated` together. Return H7.
3. **Pay:** Orders finds or creates pending O7 for H7. Hold funds, assign H7 to O7
   before expiry, **then** charge. Record confirmation and delivery work together.
4. **Read status:** while the charge is unknown, Maya sees “processing.”
   Once confirmed, she reads the same order and receipt.

<!--
Only a bounded set of candidates reaches the inventory database. We deliberately
pay for one short durable transaction before acknowledging a five-minute hold;
otherwise a Redis failover could erase a promise already shown to Maya. Slow
order creation, provider calls, and delivery work are not on that path.
Workers resume incomplete orders from the next saved step. Each remote command
can be repeated by its original ID, including assignment of H7 to O7. A crash
after a call but before saving progress must not repeat its side effect.
The inventory transaction never waits for the bank. Holding a database lock
across a network call would make one slow bank request block unrelated buyers,
and still wouldn't make the charge part of the database transaction.
-->

---

## What if the service dies before publishing to Kafka?

| Crash point | What survives? | Next action |
| --- | --- | --- |
| Redis picked unit 42; SQL did not commit | No buyer owns 42. | Check its durable row and reoffer it if free. |
| SQL committed H7; nothing reached Kafka | H7 **and** an unsent event exist. | The relay sends the saved event. Maya keeps H7. |
| Kafka delivered; the relay didn't save its progress | The event may arrive twice. | Orders creates or finds O7 by H7. No second order. |

<!--
An outbox is a small table of messages saved by the same transaction that
changes business state. A relay retries unsent messages; a duplicate is
normal, not an exceptional case. Commit consumer progress after saving the
result. Consumers use event IDs, hold IDs and state versions to ignore repeats
or older updates. Partition events by hold ID when per-hold ordering helps.
Creation alone doesn't start a charge. Monitor age of the oldest unprocessed
event, not just queue length: if work is routinely older than the hold window,
admitting new buyers makes the sale worse. Keep processing existing orders.
-->

---

## Why reserve before charging?

| Choice | Consequence for the last unit |
| --- | --- |
| Charge first | Both buyers can pay; one needs a refund. |
| Hold stock, hold funds, assign, charge | One buyer pays; an abandoned hold costs up to five minutes of availability. |

I'd choose the second. **A hard failure** before assignment releases the
funds; **an unknown charge** after assignment keeps the unit with the order.

<!--
Ask whether the provider really supports separate authorization and capture.
If it only supports immediate charges, assign stock before the charge and
accept that a slow or unknown result keeps the unit longer. If it cannot look
up or safely deduplicate a lost charge, don't automatically issue a second
one: route it for investigation. Those are provider contract decisions, not
problems a message queue solves.
-->

---

## If the inventory region goes dark

**Keep:** cached browsing, queue updates, and work on payments whose
stock assignment is already durably known.

**Stop:** new grants and any charge without proof the unit was assigned.
An available replica isn't necessarily an up-to-date stock ledger.

**Resume:** fence off the old writer and verify the replacement has every
acknowledged hold. Rebuild Redis tickets from **free unit rows**, not
from the number of orders Kafka consumers happen to have created.

<!--
Start with one write region and a synchronously replicated inventory database
across failure zones. Use the store's supported promotion and single-writer
controls. An asynchronous copy in another region might be missing H7 even
though Maya saw "reserved." Promoting it blindly could sell her unit again.
Redis replicas and persistence can shorten recovery; neither establishes which
SQL holds were committed. For a simple rebuild, pause grants, drain in-flight
claims, snapshot free units with versions, catch up subsequent release events,
then reopen with a new ticket generation. Older candidates still cannot pass a
durable version check. Don't turn a stale replica into a second stock writer.
If cross-region continuity is worth the cost, discuss disjoint regional quotas
or synchronous cross-region writes; don't claim both zero loss and instant
failover from an asynchronous copy. Operators can pause new admissions without
blocking status reads or payment investigation.
-->
