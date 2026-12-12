---
marp: true
title: "Flash sale | 02 Core entities"
header: "Flash sale / 02 Core entities"
---

# 2. Who owns each fact?

| Record | Owner | What it decides |
| --- | --- | --- |
| Sale units | Inventory | Is unit 42 free? |
| Hold | Inventory | Who has it, and until when? |
| Order | Orders | Is the purchase confirmed? |
| Payment attempt | Payments | Which charge do we look up? |

**Checkout ID = hold ID.** A new attempt after expiry gets a new ID.

<!--
The catalog can copy the sale price for display. Inventory records the sale
price and deadline in the hold at grant; Orders uses that price, never a value
from the browser. Account identity comes from the existing identity service.
The numbers identify sale units, not physical serial numbers. Each unit row
has a state and a version that increases on change. Redis stores copies of
free (unit, version) tickets; losing Redis cannot erase a promised hold.
Payments keeps our reference and the provider result; the provider is the
authority on whether money actually moved. A pending order created from a
reservation event is not permission to charge someone who hasn't pressed Pay.
-->

---

## A unit changes hands in only one place

| Inventory decision | Free | Held | Assigned |
| --- | ---: | ---: | ---: |
| Grant a new hold | −1 | +1 | 0 |
| Expire that hold | +1 | −1 | 0 |
| Assign a valid hold to its order | 0 | −1 | +1 |
| Release after a **definitive** charge failure | +1 | 0 | −1 |

A successful charge changes payment and order state, **not** the stock
count. A timeout changes none of the counts.

<!--
Compute all three counts from the durable unit rows at the same instant, not
from three unrelated counters. Update the unit, its hold history, and a record
of the event to send (the outbox) in one inventory transaction.
Every command names the exact hold ID and expected prior state. A late expiry
for an old hold cannot touch the same account's new hold. Release of assigned
stock requires a terminal cancellation: Payments knows the charge cannot
succeed later and Orders has stopped attempts to charge this purchase.
-->

---

## Follow one interrupted purchase

| Inventory says | Payments says | Orders says |
| --- | --- | --- |
| Hold H7 assigned to order O7 | Charge C7 succeeded | O7 processing |

These records can **temporarily disagree without being wrong**. The
worker may have crashed after the charge but before confirming O7.

**Repair:** look up C7 and confirm O7. Do not charge again, grant a new
hold, or let expiry release H7.

<!--
One order per hold, one effective charge per order. Use different stable
operation IDs for authorization and charge; retry an operation with its own
original ID. This is cheaper to reason about than trying to make our database
and a payment provider commit at precisely the same instant.
-->
