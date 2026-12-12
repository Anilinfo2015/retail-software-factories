---
marp: true
title: "Flash sale | 03 APIs"
header: "Flash sale / 03 APIs"
---

# 3. API or system interface

| Request | What the buyer learns |
| --- | --- |
| `GET /sales/{sale}` | Price, times, approximate availability |
| `POST /sales/{sale}/checkouts` | `201` with hold ID and deadline, or `409` if unavailable |
| `POST /checkouts/{id}/payments` | `202 processing` for accepted work, not a receipt |
| `GET /checkouts/{id}` | Held, expired, processing, confirmed, or cancelled |

Once we add a waiting room, require a pass for **new holds**, not for
finishing payment or reading an existing checkout.

<!--
Authenticate each request; scope reads and changes to the owner. The request to
pay takes a payment-method token, not raw card data or a buyer-supplied price.
For 409, distinguish temporarily held, sold out, and sale closed. For overload,
429 with Retry-After means no new work was accepted. An existing accepted
request should be recoverable even after its original admission pass expires.
Give the admitted buyer a signed receipt before the reserve call. Its short
grant window limits new work; a longer replay-only window lets the same account
look up the original key after a lost response. Rate-limit that lookup separately.
Don't send every anonymous miss to the inventory database.
-->

---

## The reserve call succeeded. The reply never arrived.

```text
12:00:00  Maya: POST checkouts, request key K
12:00:01  Inventory commits hold H7; response is lost
12:00:03  Maya: same request, same K  ->  H7, same deadline
12:06:00  Maya: same K again          ->  H7, now expired
```

**Where is that promise kept?** In the same inventory transaction
as the hold, not in a checkout server's memory.

<!--
Use Idempotency-Key scoped to (sale, account, operation). Bind it to the request
details and resulting hold ID; reject a reused key with different details.
Replaying the command cannot extend or recreate a hold. Return the original
identity and current status. Keep the mapping through the supported retry
window, beyond the five-minute hold. A second key while H7 is active maps to
H7 rather than acquiring another unit. After expiry, only a new request can
compete for stock while the sale is still open.
-->

---

## What survives a double tap on Pay?

Orders records the request to pay against H7 **before** returning `202`.
Two taps find the same order, even with different keys.

Payments saves a reference for each money operation **before** calling
the provider. A browser request key is not a bank charge reference.

> If Maya refreshes, she reads O7's status. She never has to guess
> whether pressing Pay again will take her money twice.

<!--
ReservationCreated may already have created a pending order. If Pay beats the
event, read the durable hold and create or find that same order by hold ID.
Only the buyer's accepted payment request starts payment. Persist the next
step with the order; a callback or duplicate Kafka message cannot start a
second charge. One unique order per hold closes the new-key loophole.
If the hold has already
expired and no payment was accepted, reject the request; an early eligibility
check does not replace the deadline check when inventory assigns the unit.
For unassigned stock, use Inventory for the hold state even if Orders already
has a pending record. Once payment starts, expose its progress through Orders. An
absent payment response is not a decline. Don't claim success from a queue
acknowledgment or from the card authorization.
-->
