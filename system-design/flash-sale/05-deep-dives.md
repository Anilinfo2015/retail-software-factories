---
marp: true
title: "Flash sale | 05 Deep dives"
header: "Flash sale / 05 Deep dives"
footer: "Practice design | Decision > Tradeoff > Common mistake"
---

# 5. Deep dives

Four questions worth spending interview time on:

1. Who gets the last unit?
2. What happens when a hold expires?
3. Who gets through the waiting room?
4. Did the timed-out charge go through?

<!--
In an interview, choose the most important two or three with the interviewer.
For teaching, cover all four. Ask each question before revealing the answer.
Tie choices to correctness, capacity, and recovery rather than product names.
-->

---

## 1. What stops you selling the last unit twice?

> Inventory lowers stock only if a unit remains and saves the
> hold in the same database transaction. The first request
> gets the last unit; the second gets "none available."
> A second tab finds that account's existing hold.

**The product-page count never decides who gets stock.**

<!--
Also ask: what stops one account buying twice?
Inventory enforces one active or completed allocation per account for this
sale, even when two requests carry different request keys. If any part of
the reservation transaction fails, the stock change is undone.
An expired hold allows a fresh attempt; a completed purchase does not.
-->

---

## 1. The tradeoff and the trap

**Tradeoff:** one stock record is simple, but updates take turns.
Limit incoming work before adding complexity.

**Change course if:** load tests show it still cannot keep up.
Fixed stock pools spread work but can leave stock stuck in another pool.

**Common mistake:** reduce a cache counter, then save the hold
elsewhere. A failure between those writes leaves stock unaccounted for.

<!--
For example, ten fixed pools of 1,000 must still total 10,000.
One pool may say unavailable while another has units; moving stock must
not create extra units. The per-account limit must span all pools.
Two request keys from two tabs also defeat any account limit enforced only
by the request key. These are reasons not to split stock prematurely.
-->

---

## 2. Payment arrives just as the hold expires. Who wins?

> Inventory checks the deadline on its own clock.
> If assigning the unit to the order arrives late, it refuses,
> even if cleanup has not run. We release the held funds.
> Expiry and assignment can only change a still-held unit:
> one wins, never both.

**Example:** funds held at 4:58; assignment arrives at 5:01. Too late.

<!--
The five minutes start when the reservation is created.
The funds hold is not a charge. If assignment succeeded before the deadline,
normal expiry must not touch the unit while charge processing finishes.
Cleanup may lag, but that cannot extend the reservation.
-->

---

## 2. The tradeoff and the trap

**Tradeoff:** longer holds help slow payers but keep others waiting.
Shorter holds recover abandoned stock sooner.

**Change course if:** successful payments usually finish much sooner.
Use payment-time and abandonment data to choose the window.

**Common mistake:** cleanup returns the unit, then the late payment's
failure handler returns it again. Stock now contains an extra unit.

<!--
Five minutes is a business policy, not a magic technical constant.
Discuss slow banking-app approvals before reducing it.
Holds created near closing can leave stock unsold if abandoned afterward,
because we issue no new holds after closing. Product owns that tradeoff.
Changing a hold's status and returning stock must be one protected operation.
-->

---

## 3. What actually reaches checkout during the rush?

> About 16,700 arrivals a second is an average, not our checkout
> capacity. Cache the product page. Put checkout behind a
> bounded waiting room with one place per account.
> Admit buyers based on free stock and measured checkout
> and payment capacity.

**If all stock is held:** pause admission, not recovery.

<!--
Introduce the waiting room into the original diagram:
Customer -> Cached page / Waiting room -> Checkout -> Inventory / Payments.
Give clients a server-checked pass and a time to check again.
Spread status checks so everyone doesn't refresh together.
If sale time remains and holds may expire, show "none available right now;
some may come back," rather than claiming everything has been purchased.
-->

---

## 3. The tradeoff and the trap

**Tradeoff:** waiting protects checkout, but an enormous queue
creates false hope. Tell buyers when their chances are low.

**Change course if:** the business wants a lottery for early arrivals,
rather than an advantage for the fastest connections.

**Common mistake:** assume more servers solve the rush.
They cannot increase the payment provider's limits or the stock.

<!--
Promise ordering within the recorded queue, not perfect global fairness.
A lottery changes who gets a chance, but is not a bot defense on its own:
eligibility and multiple-account controls still matter.
Cap queue size, reject excess requests clearly, and measure safe admission.
Scale ahead of a planned sale rather than waiting for new servers at opening.
-->

---

## 4. The charge request times out. Did we take the money?

> Unknown is not failed. We saved a stable payment reference.
> Keep the order processing and the unit assigned.
> Check the same payment: charged means confirm the order;
> definitely failed means cancel and return the unit once.
> Never create another charge just because a response was lost.

**A restart resumes this attempt. It does not start another.**

<!--
This question is about charging after stock was assigned to the order.
The payment provider must recognize repeated charge requests through the
same reference/key. Look up the original operation first.
Retry only while the provider guarantees it won't repeat the charge.
Beyond that guarantee, leave pending for investigation, not a fresh attempt.
-->

---

## 4. The tradeoff and the trap

**Tradeoff:** uncertain payments tie up units and may cost sales.
That is safer than a paid customer losing their stock.

**Change course if:** unresolved payments build up. Pause new
admissions and assign payments on-call to resolve existing ones.

**Common mistake:** treat timeout as failure, release the unit,
then charge again under a new reference.

<!--
If the first charge went through, another buyer may now own the unit.
The original customer may also be charged twice.
If charging succeeded but order confirmation failed, repair confirmation.
Choose an alert deadline, such as fifteen minutes, as an example operational
policy; agree it with the payments team. Check provider retry-key lifetime.
-->

---

## Show how you would prove it

- Race two requests for the last unit and for the same account.
- Delay expiry cleanup; send payment just before and after the deadline.
- Lose payment responses and restart between saved steps.
- Test the planned admission rate before launch.
- Check that stock, orders, and provider charges agree.

**A strong answer explains what happens when the happy path breaks.**

<!--
These are proposed acceptance checks, not completed system tests.
Keep the design practical: the business policy needs an owner, capacity
needs evidence, and ambiguous money movements need someone to resolve them.
-->
