# Scope: one checkout for carts with subscriptions and one-time items

Status: scoped, decisions made, nothing built. Date: 2026-12-10.

## Goal

A customer whose cart holds one-time items and one or more refill subscriptions pays once, gets one order, and every subscription starts from that order. No split carts, no "One more step / Finish checkout".

## Why it is split today

The subscriptions add-on (`@reorderjs/reorder` 1.1.1, pnpm-patched) only completes a cart with exactly one subscription line, quantity 1, and nothing else (`validate-subscription-cart.js:21-33`). Our own enrollment check repeats the rule (`apps/backend/src/workflows/retail-subscriptions/enrollment.ts:42-46`), so the storefront splits the cart (`splitMixedSubscriptionCart`, `lib/data/cart.ts:739`) and queues the parts in the `split_cart_ids` cookie.

## What breaks if we just remove the check

| # | Problem | Where |
|---|---------|-------|
| 1 | Only one subscription is ever created per order: the "already subscribed" check is keyed by order id, so the second line is skipped | `create-subscription-from-cart.js:49-61` |
| 2 | `reference` is unique and derived from the order code (`SUB-<code>`), so a second subscription on the same order collides | `models/subscription.js:8`, our patch `create-subscription-record.js` |
| 3 | Renewals rebuild the order from the subscription's **source cart**, matching by variant and falling back to `cart.items[0]`. A starter-tin subscription (cart line = starter variant, subscription = refill variant) would renew a one-time item, with its quantity and title | `process-renewal-cycle.js:206-232` |
| 4 | Renewals not on the R30 renewal-shipping path copy the first order's shipping method and price. Free shipping earned by the one-time items would carry to every renewal | `process-renewal-cycle.js:237` |
| 5 | Order page and emails assume one subscription per order (lookup by reference match, `[0]` line) | `lib/data/subscriptions.ts:481-500`, `subscription-confirmation/index.tsx:42` |

Already fine for N subscriptions: per-line subscription pricing, the guest payment-method check, moving subscriptions on guest-order claim, cancellation (no order dependency), the order-placed email's per-line cadence tags.

## Recommended approach

Write **our own completion workflow** for mixed carts instead of patching the add-on's compiled code further. The add-on's create step and renewal engine stay as they are.

1. **Validate** (our enrollment check): any number of one-time lines; any number of subscription lines, each quantity 1; one country/region, one Stripe provider. Starter-tin and refill rules still apply per line.
2. **Pay once**: one payment session on the whole cart with the Stripe customer and `setup_future_usage: off_session` (what guest subscriptions already do). The saved card serves every subscription.
3. **Complete once**: `completeCartWorkflow` creates one order with all lines.
4. **Per subscription line**:
   - Create a small **renewal template cart** holding only that subscription's renewal line (the refill variant, quantity 1) and the customer, address and region, with no shipping copied from the first order. Point `subscription.cart_id` at it. The renewal engine reads `cart_id`, so issues 3 and 4 go away without touching it.
   - Run the add-on's subscription-record step with that line's snapshot, payment context and frequency.
   - Reference: `SUB-<code>` for the first, `SUB-<code>-2`, `-3`… for the rest.
   - Link subscription ↔ order, customer, cart; create the first renewal cycle.
5. **Idempotency**: key on (order id, line item id) so a retry or the Stripe webhook racing the redirect never duplicates or skips a subscription; a partial failure resumes the missing ones.
6. **Route**: `POST /store/carts/:id/complete-with-subscriptions` (or make `/subscribe` call our workflow when the cart is mixed). Single-subscription carts keep using today's path until the new one is proven, then move over.

Renewal shipping: every subscription created by this path uses the computed renewal-shipping path (as R30 refills do), never a copied first-order method.

## Storefront changes

- Remove the split: `splitMixedSubscriptionCart`, `planSubscriptionSplit`, the split branch in `setAddresses`/checkout page, the cookie queue (`setPendingCartIds`, `advanceCartQueue`, `pending-carts`), `PendingCheckoutNotice`, and the "mixed cart"/"one subscription" cart messages. Keep the queue code until no customer can still hold a queued cart (one release), then delete.
- Checkout: one payment step; the subscription consent text lists every subscription with its cadence and renewal price.
- Order confirmation: list all subscriptions started by the order (look up by order link, not reference match); `?subscription=` becomes optional.
- Account subscriptions page already lists per subscription; no change beyond showing the `-2` references.

## Emails

Today each subscription sends "Subscription started" on top of the order email. With three subscriptions that is four emails. Proposed: one "Subscriptions started" email per order listing them all.

## Decisions (all five recommendations accepted 2026-12-10)

1. **Quantity**: does each subscription stay at quantity 1 (two tins = two subscriptions), or should one subscription renew several units? Recommend: stay at 1 for now.
2. **First-order free shipping**: should one-time items and subscriptions together count toward the $60 / CA$80 threshold on the first order? Recommend: yes. Renewals are judged on their own.
3. **First-order subscription discount**: applies only to the subscription lines, never to one-time items. Confirm.
4. **Emails**: one combined "Subscriptions started" email per order, or one per subscription? Recommend: combined.
5. **Card changes**: when a customer updates their card on one subscription, update it on all their subscriptions paid with that card? Recommend: yes.

## Phases and rough effort

| Phase | Work | Effort |
|-------|------|--------|
| 1 | Backend workflow (validate, complete, per-line template cart + record + links + renewal cycle), idempotency, route, references `-2` | 2–3 days |
| 2 | Renewal checks: run renewals for a mixed order (starter tin + refill + one-time item) end to end in staging; renewal shipping computed, not copied | 1 day |
| 3 | Storefront: remove split and queue, single checkout, consent copy, confirmation page listing N subscriptions | 1–2 days |
| 4 | Emails (combined notice), admin check, card-update fan-out | 1 day |
| 5 | Staging test pass, Stripe webhook race and retry tests, release | 1 day |

About 6–8 working days in total. Phases 1–2 can ship behind a flag while the split stays live.

## Risks

- **Patched add-on upgrades**: we lean on the add-on's internal record step and renewal engine; an upgrade could change them. Pin the version and cover the integration with tests.
- **Renewal template carts** are long-lived carts that must not be completed or cleaned up by any cart-expiry job. Mark them in metadata and exclude them.
- **Partial failures** after payment: the order exists but a subscription failed to create. The workflow must retry the missing ones and alert; the customer is never charged twice.
- **Shared card**: if the card fails on renewal, each subscription goes into dunning separately (expected).
- **Existing subscriptions** keep their current source carts; no migration needed.

## Tests

- Backend unit: enrollment rules for mixed carts; reference suffixing; idempotency keyed by line; template-cart builder (starter tin → refill, no shipping copied).
- Backend integration: mixed cart → one order, N subscriptions, correct links and references; replay and webhook race; first renewal of each subscription bills only its refill with computed shipping.
- Storefront: checkout with mixed cart has one payment step; confirmation lists N subscriptions; no split cookie written.
- Existing specs to update are listed in the investigation (enrollment, cart split, pending carts, summary, order-completed, subscription-confirmation, payment button, claim-order, lifecycle payloads, notices).
