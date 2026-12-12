---
marp: true
title: "Flash sale | 05 Deep dives"
header: "Flash sale / 05 Deep dives"
---

# 5. Four decisions to defend

1. Two buyers see the last unit. Which write settles it?
2. The bank approves funds before expiry, but we hear late. Who wins?
3. A million people arrive. How many should enter checkout?
4. The bank charged Maya but its reply was lost. What happens next?

<!--
Choose the two questions that matter most to the interviewer. For each, follow
one buyer, make the decision, and name the evidence that would change it.
The four together are a teaching exercise, not four components to add.
-->

---

## 1. Two buyers see the last unit. Which write settles it?

> I'd give each sale unit a number. A short Redis Lua script takes one
> free ticket and remembers the request. That's a candidate, not a hold.
> Inventory changes unit 42 from FREE to HELD only if its version still
> matches the ticket. The promise starts when that transaction commits.

| Request | What happens in Inventory | Free / held / assigned |
| --- | --- | --- |
| Before | One unit remains | 1 / 0 / 9,999 |
| Maya wins | Store H7 for Maya and take one | 0 / 1 / 9,999 |
| Noah gets a stale ticket for 42 | The version check fails; no hold | 0 / 1 / 9,999 |

<!--
Concretely, the script returns an existing short lease for a repeated request
or uses SPOP on a free-ticket set and records a lease of (unit, version).
That operation is atomic inside Redis. In SQL, lock the unit row, check the
current database time against the sale window, then update WHERE unit=42
AND state='FREE' AND version=v, increasing its version. Require one affected
row. Save H7, request key, price, deadline and outbox event in the same commit.
A unique index on (sale, account) for HELD or ASSIGNED holds makes two tabs
with different keys safe even on different Redis shards. If the insert
conflicts, roll back and return the existing hold. A stale Redis candidate
costs a rejected attempt, not an oversell. Renew an expired hold only with
a fresh ID. An admitted buyer who lost the reply can use the replay-only lookup
even during an edge pause. A lookup miss is not permission for a new grant.
-->

---

## 1. When would you split the stock?

One Redis pool can hold all 10,000 tickets. If that pool saturates under
the **measured** burst, split into ten disjoint pools of 1,000. Keep each
Lua script's free set and request leases on the same Redis shard.

**Tradeoff:** More pools spread work but strand stock. Try another
nonempty pool at most once; don't turn one miss into ten requests.
If SQL alone meets the admitted load, omit Redis and claim a free row directly.

**Mistake:** Treat an empty shard as a sold-out sale, or assume a Lua
script on one shard enforces an account limit on every shard.

<!--
Sharding only by product doesn't help when everybody wants the same product.
Route an account to a stable starting pool; Redis Cluster hash tags can put
all keys touched by a Lua script in one slot. Per-shard request deduplication
is a speed optimization, not the global purchase limit. For fungible goods a
counter is smaller, but numbered tokens make ownership and crash recovery
inspectable. A seat or unique coupon already has a natural unit ID.
Redis cannot remove the need for the durable commit in this design; keep it
only if filtering failed claims or avoiding hot stock-row scans pays for it.
-->

---

## 2. Funds approved at 12:04:58. The hold ends at 12:05.

> I'd promise a stock deadline, not a deadline on the bank's clock.
> Inventory checks **its** time while deciding whether H7 is still held.

| When Inventory decides | Result |
| --- | --- |
| 12:04:59 | Assign H7 to O7. Later expiry does nothing. Charging may finish after 12:05. |
| 12:05:01 | Refuse assignment, even if cleanup is late. Void the funds hold. Never charge. |

<!--
Define the window precisely: assignment requires decision_time < expires_at;
expiry requires decision_time >= expires_at. Read a current database clock
after locking the row, not an application timestamp captured before waiting
for it. Assignment and expiry both require state HELD and change that state
under the same lock. Expiry returns stock in the same transaction. A retried
expiry for H7 can neither return a second unit nor expire Maya's later H8.
-->

---

## 2. A five-minute hold isn't free

At **40 successful grants/s**, abandoned five-minute holds could occupy
**12,000 units**. We only have 10,000. In that case the last free unit
is held after **250 seconds**, before the first hold expires.

**Tradeoff:** Shorter holds return abandoned stock sooner but can shut out
buyers waiting on their banking app. Compare completion, late approvals,
and time spent fully held before asking Product to change the window.

**Mistake:** Mark a hold expired in SQL, then separately increment a
Redis counter. A crash or retry can lose a unit or add it twice.

**Instead:** Commit `HELD → FREE` for the unit and its release event
together. Redis receives the *unit ID and new version*, not “add one.”

<!--
This is a worst-case thought experiment: 40 grants/s for 300 seconds with
no completions or early releases. Stock runs out first. During the sale say
"all reserved; some may return." At closing stop new holds; don't silently
cut short an existing one. Look at unsuccessful as well as successful payments:
measuring only those who finished hides buyers the deadline already excluded.
Index open holds by expiry time and sweep overdue rows in bounded batches.
Expiry commits H7=EXPIRED, unit 42=FREE at a new version, and a StockReleased
outbox event together. A worker adds (42, new version) to the Redis free set.
SADD deduplicates identical tickets; an old event arriving after a later claim
can't sell unit 42, since SQL rejects the old version. A missed notification
is retried and a periodic comparison with durable free rows finds lost tickets.
This needs no atomic write across SQL and Redis. If the bank only authorized a
late payment, void it. If settlement proves an unexpected charge on an expired
hold, Payments issues one refund keyed to that charge and alerts; never take
stock away from the next buyer.
-->

---

## 3. How many buyers would you admit per second?

Suppose a rehearsal supports **150 new holds/s** under the expected
mix, but our provider contract allows **120 calls/s**. Keep **40 calls/s**
for retries, lookups, and voids. A successful purchase needs two calls.

```text
New starts/s <= min(150, (120 - 40) / 2) = 40/s
```

> I'd start **at most** there, not at 16,700/s. I'd cut issuance if
> free stock runs out, charges fall behind, or reservation latency rises.

<!--
These are illustrative inputs, not measured production limits. The formula
is a steady-state starting budget assuming one authorization and one charge
per new buyer. Those calls need not arrive in the same second. Enforce the
provider's real per-call limit as well; finish charges for existing orders
before starting more authorizations. Preserve capacity for recovery. If other
products share the provider quota, use only our agreed share. Cap outstanding
unexpired passes against available stock; inventory, not the estimate,
ultimately grants the unit. Count retries as work rather than new shoppers.
-->

---

## 3. Don't move the traffic jam to the waiting room

**One entry per account.** Give the browser a ticket. Serve a cached
“now admitting through ticket N” update with a suggested next check time.
Verify the ticket at checkout; only Inventory can grant stock.

**Tradeoff:** Cache an “all held” signal at the edge to stop issuing passes.
Give it a version and a short lifetime: an expired hold can free a unit.
“All held” is **not** “all sold.” Reopen gradually as units return.

**Mistake:** Let every browser query Orders for its position.
One million browsers checking every two seconds means 500,000 reads/s.

<!--
Deduplicate joins in the waiting room. Bind signed tickets to account, sale,
position and validity period; the cutoff determines who may request a pass,
not whether they own a unit. An old cached cutoff must not bypass a pause:
check current admission state before accepting new work. Retrying an accepted
checkout must bypass this gate. Choose a queue service that can absorb the
measured join burst; caching helps the repeated status reads, not initial
joins. Strict worldwide arrival order is not our promise. A pre-sale lottery
is a product alternative if fairness matters more than recorded queue order.
-->

---

## 4. The provider charged Maya. Its reply was lost.

```mermaid
sequenceDiagram
    %% Orders resumes a pending purchase; Payments looks up the original charge rather than charging again.
    participant P as Payments
    participant B as Provider
    P->>B: Charge with key C7
    B--xP: Charged, reply lost
    P->>B: After restart, check C7
    B-->>P: Charge succeeded
```

**Orders confirms O7 from that result.** It does not start another charge.

<!--
Before calling the provider, Payments saves the intended charge key for O7.
Before starting the charge, Inventory has already assigned H7 to O7. Normal
expiry therefore cannot free it while the outcome is unknown. A callback can
wake the worker, but repeated or out-of-order callbacks cannot undo a verified
charge. Compare the order, amount, currency and provider reference. Confirm
the same order and enqueue delivery once; do not capture again.
-->

---

## 4. When is it safe to give the unit back?

| What the provider can prove | Our next step |
| --- | --- |
| Charged | Confirm the original order; retry confirmation if needed. |
| Terminal failure; no later charge possible | Stop charge attempts, cancel, and return the assigned unit **once**. |
| Unknown | Keep the unit assigned. Query again; only retry the same charge key within the provider's guarantee. |

**Tradeoff:** An unresolved charge may cost a sale. Releasing the unit
early may cost two buyers their order or their money.

**Mistake:** Turn a timeout into a cancellation and issue a new charge key.

<!--
"Not found" may mean the original request is still in flight; treat it as
unknown unless the provider contract says otherwise. Stop automatic charge
retries before its key retention ends. If a lookup still cannot settle the
outcome, Payments on-call uses the provider settlement record; do not invent
a fresh key. For terminal failure, persist the cancel decision so no worker
can restart the charge, then conditionally release H7 only from ASSIGNED.
Common mistake: a generic timeout handler cancels the order, returns stock,
and tells the buyer to pay again. The first charge may still have succeeded.
-->

---

## What would make you pause the sale?

| Rehearse this failure | Evidence before resuming new holds |
| --- | --- |
| Crash Inventory after a grant, before the reply | Same request returns H7. No second grant; all 10,000 units accounted for. |
| Delay charge replies while holds expire | No charged order lost its unit. Pending charges remain assigned and can be looked up. |
| Flood the waiting room | Existing buyers can still pay and check status. Admission stays inside the measured limits. |

**Control:** Pause new grants without stopping expiry, status, or payment
recovery. Reopen in small steps, not all at once.

<!--
An invariant mismatch is a hard stop, not an alert to investigate after
continuing sales. Inventory owns stock reconciliation; Payments matches
provider settlement to orders; the sale operator controls admission.
Compare records at a common cutoff and account for in-flight work, not
independently sampled totals. Watch oldest unresolved charge, queue wait
and admitted p99. If the provider slows, reduce new work; only ramp up when
existing work is draining and the provider has headroom. These are launch
tests and recovery criteria, not claims that a checkout system exists here.
-->
