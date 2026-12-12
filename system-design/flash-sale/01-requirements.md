---
marp: true
title: "Flash sale | 01 Requirements"
description: A practical system design interview and teaching deck.
header: "Flash sale / 01 Requirements"
footer: "Practice design | Requirements > Entities > APIs > Design > Deep dives"
---

# Flash sale system design

**10,000 units. One million shoppers. Fifteen minutes.**

How do we keep checkout useful without selling stock twice?

<!--
Teach this as a series of choices, not a shopping list of technologies.
The numerical assumptions are for practice, not claims about a real company.
The five numbered decks follow Hello Interview's delivery framework.
-->

---

## 1. Requirements: what can the buyer do?

1. View the product, price, and sale times.
2. Reserve one available unit for a limited time.
3. Pay and check whether the purchase succeeded.

**Out of scope:** search, shipping, returns, and creating sales.

<!--
Start by agreeing on these three buyer actions. Login and a payment-provider
integration already exist. Don't start with caches, queues, or databases.
Keep this part short so the interview leaves time for difficult decisions.
-->

---

## Clarify the promises

| Question | Our starting assumption |
| --- | --- |
| How much can one account buy? | One unit |
| How long is a hold? | Five minutes |
| What happens at closing? | No new holds; existing deadlines still apply |
| Is a place in line a hold? | No |

<!--
These are proposed defaults, not hidden facts from the question. Let the
interviewer change them. A per-account limit isn't a limit per human.
Assume the payment provider supports holding funds before charging and can
recognize repeated requests. We will explain why that matters in the design.
-->

---

## Non-functional requirements: what must hold?

- Never sell more than the 10,000 units.
- Never create another purchase or charge because of a retry.
- Keep browsing available if checkout needs to pause.
- Recover unfinished purchases after a lost response or restart.

**Speed target:** 99 out of 100 reservation decisions within 500 ms,
once admitted to checkout. Waiting and payment time are separate.

<!--
The latency target is an assumption to validate, not a benchmark result.
Stock and payment correctness take priority over accepting new purchases
when we cannot safely update inventory. Slightly old display stock is fine.
-->

---

## Capacity: estimate what changes the design

**1,000,000 / 60 = about 16,700 arrivals per second.**

That is an average, not the opening peak or the checkout rate.

Only **1%** of those shoppers can buy the 10,000 units.

**Decision:** size browsing and checkout separately.

<!--
Include assets, refreshes, queue checks, and retries when measuring real load.
We do not know checkout capacity from the arrival rate. Measure it.
Avoid spending interview time calculating storage if it won't change a choice.
-->

---

## How I would open the answer

> A place in line is not a reservation, and a reservation is not
> a purchase. I can show slightly old stock on the product page.
> At checkout, I'd rather ask someone to wait than promise a
> unit I can't prove we have.

**Next:** 02 Core entities.

<!--
Delivery order and approximate interview time:
1. Requirements: 5 minutes, including functional and non-functional needs.
2. Core entities: 2 minutes.
3. API or system interface: 5 minutes.
4. High-level design: 10-15 minutes.
5. Deep dives: about 10 minutes.
The optional separate data-flow step is covered while walking the design.
For Principal-level discussion, connect choices to business policy and
operational ownership instead of simply adding more components.

Structural reference:
https://www.hellointerview.com/learn/system-design/in-a-hurry/delivery
Additional reading:
https://www.hellointerview.com/learn/system-design/problem-breakdowns/flash-sale
https://www.linkedin.com/pulse/system-design-flash-sale-e-commerce-nikhil-kumar-xgt5c
https://grokkingtechcareer.substack.com/p/amazon-flash-sale-system-design-survive
This is an independently developed proposal, not a reproduction of those pages.
-->
