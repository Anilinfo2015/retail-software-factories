---
marp: true
title: "Flash sale | 01 Requirements"
header: "Flash sale / 01 Requirements"
---

# A million shoppers. Which 10,000 get a unit?

A single product goes on sale at noon for 15 minutes. A million
shoppers arrive in the first minute. There are 10,000 units.

**System type:** A transactional e-commerce system for **stock reservations
and checkout**. It owns the promise of a unit and a purchase outcome, not
the whole store.

> Before I draw anything: what promise have we made when the
> customer sees **available**, **held for you**, or **confirmed**?

<!--
Open with the question, not with a queue or a database. This design narrows
traffic in four stages: CDN and waiting room, fast stock selection with a
durable hold, asynchronous orders and payments, and expiry and repair.
The interview follows
requirements, core entities, APIs, high-level design, then four deep dives.
The numbers and policies are worked assumptions, not production measurements.
-->

---

## 1. Functional requirements: three different promises

| What the buyer sees | What we promise |
| --- | --- |
| Available | A recent estimate. Another buyer can still beat you. |
| Held until 12:05 | One unit is yours to check out before that deadline. |
| Confirmed | The provider charged you and we recorded your order. |

One successful purchase per eligible account. Joining the line is not a hold.
After a lost response, the buyer must be able to find the original result.

<!--
Assume login, a catalog, and a provider that can authorize funds, charge later,
and look up a payment by our reference. Shipping, returns, and recommendations
are out of scope. An account limit is not a claim that we can identify every
human who owns multiple accounts.
-->

---

## Decisions to settle before the sale opens

- **Stock:** Inventory sets aside 10,000 units. The regular store cannot
  sell from that same allocation.
- **Fairness:** One place per account in the waiting room. Promise the
  order *we record*, not who clicked first worldwide.
- **Closing:** No new holds at or after 12:15. A hold granted at 12:14
  still gets its full five minutes.

<!--
Ask product whether every charge must finish by 12:15. That would be a
different product: late buyers would get shorter holds. Keep accepting status
checks and finishing existing purchases after closing. Return unsold stock to
the regular store only when it is demonstrably free; don't release all 10,000
on a timer. If the stock allocation isn't isolated, two individually correct
checkout systems can still oversell the same physical unit.
-->

---

## 2. Non-functional requirements: what can we sacrifice?

**Hard limit:** Free units + active holds + units assigned to orders = 10,000.
A paid order stays in the assigned count.

**Target:** 99% of admitted reservation requests get a decision within
500 ms. Measure queue wait separately; don't hide it in an average.

**Failure policy:** Browsing can show old data. If we can't prove who
owns the stock, stop new holds. Keep resolving purchases already accepted.

<!--
The equation is over the fixed sale allocation, before any post-sale return
of stock to the regular store. Counts must also be nonnegative and an account
must not hold or own two units. Never capture twice for one order. Sell-through
is a business goal, not permission to give away a unit whose charge is unknown.
Show queue age, abandonment and admitted latency together; fast rejections
alone are not evidence of a good buying experience.
-->

---

## 3. Capacity estimation: three very different rates

| Question | Back-of-the-envelope answer |
| --- | --- |
| How many people arrive? | 1M / 60 s ≈ **16,700/s on average**; the peak is unknown. |
| What if 1M waiting browsers refresh every 2 s? | **500,000 status reads/s**, even with checkout paused. |
| What pace would sell all units in 15 min? | 10,000 / 900 s ≈ **11 paid orders/s** on average. |

Don't size the payment system for page views. Don't size the waiting
room for completed orders.

<!--
These are different denominators, not three estimates of the same traffic.
Only 1% can buy; that does not prove that the CDN or gateway will absorb
exactly 99% of all requests. Measure cache hits, joins, and admitted attempts
separately. Never use a claimed Redis throughput or gateway latency as a
capacity plan without measuring our actual operation and payload.
The last number is an illustrative business target, not a guarantee or a
checkout cap. Holds that finish after closing are allowed. The middle number
is a stress scenario: clients need inexpensive status reads and instructions
on when to check again. In the deep dives we'll derive a starting admission
budget and show why even that budget can admit too many buyers.
-->

---

## Interview route

| Step | Time | Decision to leave on the board |
| --- | --- | --- |
| 01 Requirements | 5 min | Which promises must survive a failure? |
| 02 Core entities | 2 min | Who can change the state of a unit? |
| 03 API or system interface | 5 min | What does the buyer do after a timeout? |
| 04 High-level design | 10–15 min | Trace one purchase and its restart path. |
| 05 Deep dives | 10 min | Pick the two risks the interviewer probes first. |

Structure: [Hello Interview's delivery framework](https://www.hellointerview.com/learn/system-design/in-a-hurry/delivery).

<!--
Walk the optional data flow as part of the high-level design rather than twice.
The last deck covers four questions for teaching; there is no need to rush
through all four in a live interview. The worked design is independent.
Further reading:
https://www.hellointerview.com/learn/system-design/problem-breakdowns/flash-sale
https://www.linkedin.com/pulse/system-design-flash-sale-e-commerce-nikhil-kumar-xgt5c
https://grokkingtechcareer.substack.com/p/amazon-flash-sale-system-design-survive
-->
