# Wholesale standing orders: design

Replaces section 6.8 of `2026-11-26-wholesale-portal-design.md`. Status: for the owner's review.

## Intent

A café sets up a repeating order once and stops thinking about matcha. Guirui gets predictable demand, so tea can be reserved and reordered from the farm in time.

## Decided

| Topic | Decision | By |
|---|---|---|
| Scope | Full standing orders: several teas, charged and placed automatically | Owner, 2026-11-26, confirmed 2026-12-01 |
| Payment | Upfront only; no net terms | Owner, 2026-11-26 |
| Shipping | Free on every wholesale order | Owner, 2026-11-27 |
| Free sample box | Never part of a standing order | Follows from one per business |
| Discount | 0% at launch; a setting, 5% proposed once Faire answers. Best price wins, never stacked | Proposed |
| Price hold | Six months from the start, in place of a discount | Proposed |
| Cadence | Every 2, 4, 6 or 8 weeks; default 4 | Proposed |
| Ship day | Monday, Tuesday or Wednesday, chosen by the buyer | Proposed |
| Commitment | None: edit, skip, pause and cancel online | Proposed |
| First release | Cards only; bank debit later | Proposed |

## Non-goals

Bank debit, net terms, team approvals, standing orders on the retail site, staff creating one for a buyer.

## Anti-goals

- Charging twice for one date, or charging without placing an order.
- Charging a suspended business, a paused order, or an amount the buyer wasn't told.
- A price above what the same cart would cost as a one-off order.

## Approaches

1. **Own module (chosen).** Orders, items and dated runs of our own; charging through Medusa carts and Stripe.
2. **Retail subscription plugin.** One variant per subscription, and its retry logic already needed a patch for duplicate charges.
3. **Stripe Subscriptions.** Stripe would own the schedule and price. Stock, tax, the approved-buyer rule and the ladder would live in two places.
4. **Reorder button and reminder only.** Cheapest; the owner chose the full feature.

## How it works

**Terms.** `ship_on` is the date a parcel leaves. `charge_on` is the day before. The reminder goes out three days before `charge_on`. Dates are calendar dates in `America/Los_Angeles`.

**Start.** On the cart page an approved buyer ticks "Repeat this order", picks a cadence and a ship day, and accepts the terms shown. The choice is stored on the cart. Checkout saves the card (`setup_future_usage: off_session`). When that order is placed, a subscriber creates the standing order from it, once per order. The first repeat ships one cadence after the first order's ship week.

**A run.** One run exists per standing order and `ship_on` (unique constraint). At `charge_on`:

1. Create the run and a Wholesale cart for the customer with the saved address and free shipping.
2. Check: feature on, order active, company approved, variants published and in stock, total within the told amount.
3. Create a Stripe PaymentIntent **unconfirmed** and store its id on the run.
4. Confirm it off-session with idempotency key `standing-order-run-<run id>-<attempt>`.
5. Complete the cart and store the order id.

A crash between any two steps is resumed from the stored cart and PaymentIntent. A PaymentIntent that already succeeded is never confirmed again. Medusa's own Stripe webhook may complete the cart first; the run then adopts that order. If the cart still can't be completed on a second try at least 10 minutes later, and neither Medusa nor the webhook has settled it, the charge is refunded once; the run is marked `needs_attention` and the owner is emailed. A refunded payment never completes a cart.

**Unit price.** For each item: the lowest of the buyer's ladder price for that quantity, the list price less the discount setting, and the held price while the hold lasts. Set on the cart line, so no extra price list is needed. Rounded to cents.

**Told amount.** The reminder states the total, tax included. If the buyer then edits items, the new total they see replaces it. If the run's total is more than that, the run is held and nothing is charged. A first run with no reminder sent is held too.

**Failures**

| What | Result |
|---|---|
| Card declined or needs authentication | Retry once after 2 days, then pause; buyer and owner emailed |
| Out of stock, unpublished, or total above the told amount | Run `held`, nothing charged, both emailed |
| Company not approved | Order paused, nothing charged |
| Job more than 3 days late for a charge or retry | Run `held`, owner emailed; the next date is still scheduled |
| Charged but no order | Refunded, run `needs_attention`, owner emailed |

**Changes.** Until `charge_on`, the buyer can edit items, cadence, ship day, address and card, skip the next run, pause, resume or cancel. From `charge_on` until the run finishes, changes apply to the following run. Resuming picks the next chosen weekday at least 5 days away, so a reminder always goes out first.

**Admin.** List, detail with runs, pause, resume, cancel, and retry a held run. Suspending a company pauses its standing orders; reinstating does not resume them.

**Switches.** `STANDING_ORDERS_ENABLED` (default off) stops creation and all charging. `STANDING_ORDERS_PERCENT_OFF` (default 0, allowed 0 to 10).

**Emails (Klaviyo).** Started, Reminder, Payment Failed, Held, Paused, Canceled, and an internal notice for `needs_attention`. The owner builds the flows. Orders from runs send the existing Wholesale Order Placed.

**Legal.** Terms shown next to the checkbox: what repeats, how often, that the card is charged automatically, how to cancel. The accepted text version and time are stored. Cancelling is online and immediate. Sources disagree on whether California's renewal law covers business buyers; the lawyer should confirm the text.

## Before turning it on in production

Live Stripe keys; real stock counts; Klaviyo flows; lawyer's check of the terms; Faire's answer if the discount is above 0%.

## Left to the builder

Job frequency, admin layout, exact email property names, file splits inside the module.
