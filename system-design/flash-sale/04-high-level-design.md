---
marp: true
title: "Flash sale | 04 High-level design"
header: "Flash sale / 04 High-level design"
footer: "Practice design | Requirements > Entities > APIs > Design > Deep dives"
---

# 4. High-level design

Start with one buyer. Add the waiting room in the deep dives.

```text
Customer ----> Cached product page
    |
    v
Checkout ----> Inventory + its records
    |
    +--------> Orders + its records ----> Delivery work
    |
    +--------> Payments + its records --> Payment provider
```

<!--
Use a plain diagram because Marp does not render Mermaid by default.
Checkout calls service APIs, not their databases. Inventory alone changes
stock, initially in one write region. These service boundaries match the
repository's products, inventory, orders, and payments areas.
-->

---

## View, then reserve

**View:** read cached sale details and approximate stock.

**Reserve:** inventory checks the sale time, account limit, and stock.

Save the hold and reduce available stock together.
Return the checkout ID and deadline.

<!--
Walk GET /sales/{saleId}, then POST /sales/{saleId}/checkouts.
Only inventory can grant a unit; the product page isn't authoritative.
A lost response must lead back to the same hold when the buyer retries.
-->

---

## Pay without losing track of stock

```text
Pending order
    -> Provider holds funds (not charged yet)
    -> Inventory assigns the unexpired hold to the order
    -> Provider charges
    -> Confirm the order
```

Once assigned to the order, ordinary hold expiry cannot release the unit.

<!--
Walk POST /checkouts/{id}/payments.
Explain the difference between a funds hold and an actual charge.
Inventory refuses assignment if the reservation deadline has passed.
If the charge result is unknown, keep stock assigned and investigate.
Avoid claiming the provider and our database change in one transaction.
-->

---

## What survives a restart?

- Save progress so checkout can resume the same purchase.
- Show recorded status through `GET /checkouts/{id}`.
- Save order confirmation and required delivery work together.
- Use the order ID so repeated delivery work cannot ship twice.

**Next:** 05 Deep dives: stock, holds, traffic, and payments.

<!--
The design now covers the functional requirements.
Move on to the non-functional requirements: safe concurrent stock changes,
the opening rush, deadlines, and ambiguous payments.
Keep new sales and recovery separately controllable during an incident.
-->
