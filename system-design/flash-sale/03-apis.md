---
marp: true
title: "Flash sale | 03 APIs"
header: "Flash sale / 03 APIs"
footer: "Practice design | Requirements > Entities > APIs > Design > Deep dives"
---

# 3. API or system interface

| Request | Purpose |
| --- | --- |
| `GET /sales/{saleId}` | View the sale |
| `POST /sales/{saleId}/checkouts` | Try to reserve a unit |
| `POST /checkouts/{id}/payments` | Start payment |
| `GET /checkouts/{id}` | Check the outcome |

<!--
Derive these from the three functional requirements.
Customer identity comes from login. A customer can only access their own
checkout. Prices come from the server; use provider payment-method references,
not raw card details.
-->

---

## A retry must find the same attempt

Send a request key in `Idempotency-Key`.

**Lost response?** Send the same key; find the saved attempt.

**Same key, different details?** Return an error.

**New key, same account?** The one-unit rule still applies.

<!--
The key is a way to identify a repeated request, not the customer purchase limit.
Don't allow a second charge while the first one's outcome is unknown.
Provider retries need their own saved, stable reference too.
-->

---

## Be clear about the response

**Reserved:** checkout ID and the hold deadline.

**Processing:** payment is not yet resolved.

**Confirmed:** the charge was verified and the order was saved.

A waiting-room pass will allow a new checkout attempt.
It must not be required to check an existing purchase.

**Next:** 04 High-level design.

<!--
An accepted payment request is not a completed purchase.
When adding the waiting room later, add join and queue-status endpoints.
Do not make buyers rejoin the queue just to learn whether they paid.
-->
