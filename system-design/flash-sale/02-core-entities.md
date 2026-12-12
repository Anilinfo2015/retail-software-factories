---
marp: true
title: "Flash sale | 02 Core entities"
header: "Flash sale / 02 Core entities"
footer: "Practice design | Requirements > Entities > APIs > Design > Deep dives"
---

# 2. Core entities

Name the records before choosing where to store them.

| Record | What it means |
| --- | --- |
| Sale | Product, price, sale times, fixed stock |
| Customer | Account and eligibility |
| Reservation | Who holds a unit, until when, and its status |
| Order | The purchase and its current status |
| Payment | Provider reference and the money's status |

<!--
This is not a complete schema exercise. We need shared terms for the APIs
and design. Reservation and payment cannot be represented by one success flag.
Inventory owns stock; orders owns purchase status; payments owns provider state.
-->

---

## Why not one "success" field?

**Stock held** does not mean **payment completed**.

The provider may have charged the customer while our order
still says "processing."

**Next action:** confirm the existing order, not charge again.

<!--
Ask the audience what to do if the payment response is lost.
The absence of a local success record isn't proof that money didn't move.
This distinction sets up the fourth deep dive.
-->

---

## What ties the records together?

```text
Sale + Customer
      |
  Reservation --> Order --> Payment reference
```

Keep the account limit across attempts, not just within one request.

An expired hold allows another attempt. A completed purchase does not.

**Next:** 03 APIs.

<!--
A second tab should find the existing hold, not reserve another unit.
The inventory database must enforce the account limit even when request keys
differ. Explain the exact check in the first deep dive, not a full schema here.
-->
