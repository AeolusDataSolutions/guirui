# Retail refill subscriptions implementation plan

> Use the Superpowers executing-plans skill when implementation begins. Track acceptance with the checkboxes below.

**Goal** — Let customers subscribe to eligible 30 g refill cartridges from the retail storefront and manage their deliveries from their account.

**Architecture** — Use the registered Medusa Reorder plugin for offers, subscription records, renewals, retries, and admin operations. Bind the storefront entry point and checkout to the actual refill variant on each cart line. Use Medusa's existing Stripe providers and transactional email transport.

**Stack** — Medusa 2.23.1, Reorder 1.1.1 with the repository's pnpm patch, Next.js, Stripe, Redis worker, and Coolify.

**Tracking** — [LEON-486 planning](https://linear.app/leon-personal/issue/LEON-486/storefront-plan-retail-refill-subscriptions-rollout), [LEON-482 Canadian Stripe](https://linear.app/leon-personal/issue/LEON-482/route-guirui-canada-retail-and-wholesale-checkout-to-canadian-stripe).

## Verified baseline

- Local `staging` fast-forwarded to `c6a050f`. [Staging CI, Coolify deploy, and live smoke test passed for that commit](https://github.com/AeolusDataSolutions/guirui/actions/runs/47472619301).
- Authenticated, read-only checks against staging returned HTTP 200 for the US and Canadian refill pages and showed no Subscribe & Save button. The Store API returned HTTP 200 with `is_subscription_available: false` for `GR-CM-R30`, `GR-HJ-R30`, and the product-wide, tin, and sachet offers on both teas. The storefront build flag value was not independently inspected.
- `apps/backend/medusa-config.ts` registers Reorder, and `patches/@reorderjs__reorder.patch` carries renewal discount and retry fixes. The original [subscribe-and-save PR](https://github.com/AeolusDataSolutions/guirui/pull/24) and the [Medusa upgrade runbook](https://github.com/AeolusDataSolutions/guirui/blob/staging/docs/runbooks/medusa-2-23-upgrade-checks.md) document earlier signup and renewal checks. The original PR used an eight-week cadence. The monthly example in the upgrade runbook was a test fixture.
- The storefront already handles subscription-only carts, account sign-in, recurring-payment consent, Stripe card saving, order confirmation, and subscription management. Reorder accepts `variant_id` on `GET /store/products/:id/subscription-offer`. The current storefront queries only by product ID, bypasses lookup on the dedicated refill pages, and looks up the checkout disclosure by product ID as well. The refill pages project a single variant from the parent product and keep the parent Medusa product ID.
- Current cancellation opens a case and leaves the next renewal scheduled until an admin finalizes it. The account card picker switches among cards already saved with Medusa. Retail subscription lifecycle reminders are absent from the repository's email subscribers. The build flag gates both new purchase UI and the account pages, so turning it off after launch would hide management from current subscribers.
- Local Node 22 runs passed 43 targeted storefront tests and 28 backend retail catalog tests. No staging orders, subscriptions, offers, or settings were changed during planning.

## 1. Confirm the pilot offer

- [ ] Confirm the launch SKUs, cadence, discount, countries, and renewal terms with the owner. Start with one 30 g refill per delivery and propose one eight-week cadence, based on the original implementation. Start the staging pilot with Ceremonial Matcha (`GR-CM-R30`), and include Roasted Hojicha (`GR-HJ-R30`) if approved. Confirm whether renewal pricing follows the current catalog price and review the shipping, tax, discount and cancellation disclosures against the resulting charge. Treat discount and launch geography as open decisions.
- [ ] In authorized staging, use Medusa Admin → Subscriptions → Plans & Offers to create one **variant-scoped** offer for each approved SKU. Resolve the variant IDs from the staging catalog. Use an eight-week fixture if the commercial cadence is still open. Confirm the lookup reports `source_scope: "variant"` and the expected cadence and discount. Verify that each parent product and the tin, sachet and any unapproved refill variant still report no active offer. Reorder falls back to the product-wide offer when it has no active variant offer, so keep product-wide offers disabled for this pilot after checking their use by existing subscribers.
- [ ] If rollout is limited to one country, enforce new-signup eligibility using the server-side cart region in both checkout and the Medusa subscribe entry point. A variant offer is global, so hiding an entry point by locale alone leaves the API available. Verify that an ineligible region cannot enroll and can still manage any existing subscriptions. If both regions launch, require a staging pass in each.

## 2. Connect refill pages and checkout to variant offers

| File | Responsibility |
| --- | --- |
| `apps/storefront/src/lib/data/subscriptions.ts` | Fetch Reorder offers using product and variant ID. Retain product-wide lookup for existing callers where needed. |
| `apps/storefront/src/modules/products/templates/index.tsx` | Fetch the offer for the projected refill variant on dedicated refill pages. Reuse the existing product actions wrapper. |
| `apps/storefront/src/modules/products/components/product-actions/index.tsx` | Keep one-time purchase as the default. Offer subscription only when the selected variant matches a variant-specific offer. Reset a selected cadence if the variant is no longer eligible. |
| `apps/storefront/src/app/[countryCode]/(checkout)/checkout/page.tsx` | Resolve the offer using the actual cart line and use it for the required checkout disclosure. |
| `apps/storefront/src/lib/util/subscriptions.ts` | Check the line's product and variant against the offer alongside the existing one-line, one-unit and cadence checks. |

- [ ] Add a regression to `apps/storefront/src/modules/products/components/product-actions/index.spec.tsx` with a product that has a refill and a tin. A refill-variant offer should show the button only with the refill selected. Switching to the tin should clear subscription selection. In `apps/storefront/src/lib/util/__tests__/subscriptions.test.ts`, use the same cadence for two variants and assert that `resolveSubscriptionLine` rejects a mismatched offer and accepts the matching one.
- [ ] Extend `getSubscriptionOffer(productId, variantId?)`. Validate supplied IDs with the existing `isValidId`, pass the Reorder query argument below, and reject a response whose product or requested variant does not match. Use the existing `refillProduct` projection to take the one refill variant ID for the dedicated page. At checkout use the actual subscription line's `product_id` and `variant_id`. Keep failed or unavailable offer lookup nonfatal on the product page and block completion with the existing clear message at checkout.

  ```ts
  query: variantId ? { variant_id: variantId } : undefined,
  ```

  Keep Reorder authoritative for eligibility and pricing at `sync-subscription-pricing` and `subscribe`. Leave ordinary carts on the existing checkout path. Verify that an expired cached offer cannot authorize a now-ineligible purchase.
- [ ] Run the focused tests and typecheck from the staging-based branch with Node 22 and pnpm 9.15.2. Expect all commands to pass. Then verify the actual refill page and checkout on desktop and mobile, including that the cart's SKU, cadence and displayed terms match.

  ```bash
  cd apps/storefront
  pnpm exec node --test src/lib/util/__tests__/subscriptions.test.ts src/lib/util/__tests__/subscription-parsers.test.ts src/lib/util/__tests__/refill-product.test.ts
  pnpm run test:ui --run src/modules/products/components/product-actions/index.spec.tsx
  pnpm run typecheck
  ```

## 3. Make subscription management and notifications ready for launch

- [ ] Wire customer cancellation through a customer-authenticated, owner-checked path using Reorder's existing cancellation workflows. The current `requestCancellation` action in `apps/storefront/src/lib/data/subscriptions.ts` opens a case. In `apps/storefront/src/modules/account/components/subscriptions/cancel-subscription.tsx`, show the effective date and completion only after Reorder confirms cancellation. Exercise an immediate cancellation and a repeat request. Confirm the worker stops subsequent charges and that recovery of a failed prior payment does not restart billing. Review the cancel-versus-due-renewal case and the resulting customer message before rollout.
- [ ] Wire retail subscription confirmation, upcoming renewal, payment failure and cancellation confirmation through the existing Medusa transactional email path in `apps/backend/src/email/` and `apps/backend/src/subscribers/`. Use Reorder's verified lifecycle hooks where available. If Reorder only records state in its activity log, use a durable worker job keyed by cycle or case ID and notice type. For renewal reminders, select eligible scheduled cycles inside the approved reminder window, exclude skipped, paused and cancelled cycles, and deduplicate per cycle. Verify delivery in staging's mail capture and replay the same cycle to confirm one notice. Confirm the actual consent copy against [Stripe's guidance for future off-session charges](https://docs.stripe.com/payments/setup-intents#future-off-session-use).
- [ ] Exercise the existing card picker in `apps/storefront/src/modules/account/components/subscriptions/payment-methods.tsx`. It selects saved methods. Before launch, agree and test how a subscriber gets a new card into the correct Stripe account when their only card expires. If providing self-service entry, use a provider-scoped Stripe setup flow and Reorder's existing payment-method update action. Verify that the next charge uses the replacement card and that the other region's saved methods cannot be used.
- [ ] Separate the control for new enrollment from access to account management before accepting production signups. Keep account list/detail, support and cancellation usable when new enrollment is paused. Verify this with an active staging subscription and a pre-existing subscription cart. Use offers or a server-side signup guard to stop new enrollment. Verify the effect on already scheduled cycles separately before using a rollback control for billing.

## 4. Verify staging and set the production gate

- [ ] Deploy the staging-based branch through CI. Confirm the staging push workflow, Coolify deployment and smoke test. Rebuild the staging retail storefront with `NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED=true` as documented in `docs/infrastructure.md`. Verify the active offer on the live staging API, the actual deployed storefront choice, and worker scheduling. Record the tested commit and rollout links.
- [ ] For each launch region, place an ordinary one-time order and an authorized test-mode refill subscription with a signed-in test customer. Verify the chosen refill variant, one subscription, one initial order and one captured payment with the correct tax, shipping, discount and currency. Include Stripe 3D Secure or redirect checkout, plus reload or webhook replay. Confirm the cart returns to the same order and creates no duplicate subscription. Test guest sign-in, ineligible variants, mixed carts and an offer removed before completion.
- [ ] Bring forward only the test fixture renewal using the Reorder admin or supported workflow. Confirm one successful off-session charge and one fulfillable renewal order for the exact SKU, with current inventory, shipping, tax, and the approved discount. Verify the next cycle advances once. Force a decline, update the card, retry, and confirm a single recovered payment/order with no double charge on worker replay. Also check out-of-stock behavior, skipped and paused renewals, address changes, and cancellation before the next charge.
- [ ] Inspect the actual Stripe payment and saved-card account for the US and Canada separately. LEON-482 verifies Canadian one-time retail checkout and **wholesale** standing-order renewal in the Canadian sandbox. Repeat the **retail Reorder** renewal on `pp_stripe_stripe-ca` and record it separately. Canadian launch depends on live Canadian routing and seller disclosures being approved and ready in LEON-482.
- [ ] Before a production rollout, record the commercial approvals, the staging CI/deploy evidence, and the regional signup, renewal, cancellation and notification results in Linear. After promotion, verify the live rollout read-only. Monitor the first scheduled cycles, including payment retries, cancellations, and fulfillment. If trouble appears, pause new enrollment while leaving subscribers with working account management and support, and handle already-scheduled renewals separately in Medusa.
