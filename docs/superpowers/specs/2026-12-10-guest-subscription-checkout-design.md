# Guest Subscription Checkout — Design

**Linear:** LEON-523 ([Storefront] Allow guest subscription checkout with post-purchase email verification](https://linear.app/leon-personal/issue/LEON-523/storefront-allow-guest-subscription-checkout-with-post-purchase-email)), related to LEON-487
**Status:** Approved (option b, 2026-12-10)
**Branch:** `test/staging-local-test` in `~/dev/guirui-staging-local-test`

## Intent and why

Today a guest with a subscription cart never sees the checkout form: the
checkout page swaps in a sign-in gate (`checkout/page.tsx` `needsSignIn`),
and backend enrollment requires the authenticated caller to own the cart
(`subscription-guards.ts`, `enrollment.ts`). That puts the hardest friction
on the highest-value purchase path, and — with email sign-in enabled — makes
checkout completion depend on email-code delivery.

Decision (approved): **sell first, verify after purchase.** Guests may buy a
subscription through the normal checkout form. The subscription binds to the
customer record created from the checkout email. Authentication stays a hard
requirement exactly where it belongs: managing the subscription (pause, skip,
cancel, payment method) in the account area.

## Current-state constraints (verified)

- The Reorder plugin's subscribe workflow (`POST /store/carts/:id/subscribe`,
  vendored in `@reorderjs/reorder`) validates `cart.customer_id` **before**
  completing the cart and throws without it. Guest carts must therefore be
  linked to a customer record before payment/submit.
- Medusa guest checkout already creates/links a customer from the typed
  checkout email at completion for one-time orders; the backend enrollment
  comment in `enrollment.ts` acknowledges this linkage.
- Existing primitives to reuse: cart-transfer gate for signed-in identity
  mismatch (`needsSubscriptionCartTransfer`), passwordless email sign-in
  (`SubscriptionSignIn` modes `checkout`/`account`, backend identity
  resolution in `utils/subscription-email-sign-in/identity.ts` which can find
  or create+claim customers by verified email), guest-allowed pricing sync.

## Design

### Backend

1. **`assertEnrollment` gains `allowLinkedCustomer`.** Ownership passes when
   any of: caller owns the cart (existing); anonymous pricing on an
   uncompleted cart (existing `allowGuest`); **new:** anonymous caller, cart
   not completed, and `cart.customer_id` is set (cart already linked to a
   customer record). Signed-in callers who don't match `cart.customer_id`
   still fail closed. All other validations unchanged (single subscription
   item, quantity 1 for refill/starter SKUs, cadence present in an enabled
   offer, country allowlist + region match, provider per country).
2. **Guards (`subscription-guards.ts`):**
   - `POST /store/carts/:id/payment-sessions` (`guardPayment`): pass
     `allowLinkedCustomer` — this is the guest payment-initiation path
     (cart-id possession is already checked storefront-side; pricing sync
     already allows guests by the same precedent).
   - `POST /store/carts/:id/subscribe`: middleware `allowUnauthenticated`;
     `guardCart(isSubmit)` passes `allowLinkedCustomer`. Completed-cart
     replay branch: returns the existing order/subscription when the caller
     owns the cart **or** the caller is anonymous and the cart has a linked
     customer (idempotent retry by the purchaser who owns the cart cookie).
   - `GET retail-subscription-shipping-quote`: middleware allows
     unauthenticated; route passes `allowLinkedCustomer`.
   - Cancel and account management routes unchanged (customer auth required).
3. **New attach endpoint** `POST /store/carts/:id/attach-subscription-customer`
   (guest-allowed middleware). Finds or creates the customer record for the
   cart's checkout email and links it to the cart, so the plugin's
   `customer_id` requirement is met before payment:
   - Logic lives in `workflows/retail-subscriptions/attach-guest-customer.ts`
     (plain async functions over the container, following `enrollment.ts` /
     `identity.ts` precedent); the route stays thin.
   - A pure planner decides: already-linked (no-op / mismatch reject),
     link caller (signed-in), link existing customer by email, or
     create-and-link. Multiple customers matching one email fail closed.
   - Creation uses `createCustomersWorkflow` with email + shipping name
     (customer record only — **no password/auth identity**), then
     `updateCartsWorkflow` sets `cart.customer_id`. Later, the existing
     email-code sign-in identity resolution claims such customers
     (`has_account` becomes true only after verification), so no
     pre-hijack of a future password registration: attaching only links a
     cart; management still requires proving email ownership.
   - Only subscription carts, only uncompleted carts. If the cart already has
     a different customer than an authenticated caller, reject as not found
     (consistent with guard style, no existence leak).

### Storefront

4. **Checkout page:** remove the guest `needsSignIn` gate. Guests with a
   valid subscription cart go straight to `CheckoutForm`. Keep:
   - `SubscriptionBlocked` for validation/enrollment-off notices (unchanged
     precedence).
   - The cart-transfer gate when a **signed-in** customer's identity doesn't
     match the cart's customer (`needsCartTransfer`) — that prompt verifies
     ownership of the cart email before transferring; it stays.
   - Offer + renewal-shipping-quote fetching for guests too (currently only
     when `customer && !needsCartTransfer`); condition becomes
     `!needsCartTransfer`.
   - The decision is extracted to a pure predicate in
     `lib/util/subscription-sign-in.ts` for node-tested coverage.
5. **Address step (`setAddresses` in `lib/data/cart.ts`):** after the cart
   email/address is saved, if this is a subscription cart without
   `customer_id`, call the attach endpoint via the SDK. Failure surfaces as
   the address form's error (same pattern as the existing try/catch) and
   blocks progression — payment/subscribe would fail closed in the plugin
   without a linked customer, so failing early at the address step is the
   honest place.
6. **Post-purchase verification:** in `SubscriptionConfirmation`, when the
   buyer is a guest and email sign-in is enabled, replace the manage link
   with a "Verify your email to manage your subscription" block reusing
   `SubscriptionSignIn mode="account"` (destination = the manage path,
   default email = order email). Signed-in buyers and disabled-flag cases
   keep the existing manage link. `OrderCompletedTemplate` passes `guest`
   (already a prop) and the flag, and suppresses the generic `AccountPrompt`
   for subscription orders in that case (the verify block supersedes it).

### Configuration

- `SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED=true` in **both** backend and
  storefront envs (backend boot validates SMTP + Redis + JWT; already
  satisfied locally). Locally set in gitignored envs. Staging follow-up
  (not code): set the same in both Coolify services.
- Kill-switch unchanged: `SUBSCRIPTION_ENROLLMENT_ENABLED=false` (backend)
  and/or storefront enrollment flags stop new subscriptions as today.

## Security notes

- Anonymous linked-customer paths require cart-id possession (guest pricing
  precedent) plus the cart being uncompleted; completed-cart replay returns
  only the caller's own order/subscription ids.
- Linking a cart to an existing customer by typed email grants no account
  access: management still requires email-code verification or password
  sign-in. A mismatched authenticated caller is always rejected.
- No password is ever created for guest-attached customers.

## Non-goals

- Changing one-time guest checkout, PDP/cart display, or pricing math.
- Patching the vendored Reorder plugin.
- Account creation/registration flow changes.
- Enabling the flag in deployed environments (ops follow-up, documented).

## Verification

- Backend unit: linked-guest enrollment passes, mismatched/unlinked/completed
  still throw; attach planner cases; shipping-quote/payment guards via diff
  review + existing suites.
- Storefront unit: gate predicate table; confirmation verify-block rendering
  (guest+enabled, guest+disabled, signed-in).
- Full storefront suite + typecheck; backend unit suites + typecheck.
- Local e2e (orchestrator): guest adds refill subscription → checkout form
  renders (no gate) → address step attaches customer → Stripe test payment →
  confirmation shows verify block → email code sign-in reaches manage page.

## E2E discovery (2026-12-10): payment account holder for linked guests

Driving a real guest checkout in Chrome exposed a missing piece: Medusa's
payment initiation creates the Stripe account holder (Stripe customer) only
for authenticated callers. A linked-guest cart therefore gets a PaymentIntent
with no customer, no saved payment method can be resolved, and the Reorder
plugin's validate step rejects `/subscribe` ("requires a saved payment
account holder"). Signed-in flow is unaffected.

Fix: in `guardPayment`, for anonymous callers on a cart with a linked
customer, ensure an account holder exists for the country-expected provider
(`pp_stripe_stripe` US / `pp_stripe_stripe-ca` CA) before the core initiate
handler runs — create via the payment module service
(`createAccountHolder` with the customer context, which creates the Stripe
customer) and link it to the customer via remote link, reusing the existing
holder when present. Initiation then attaches the Stripe customer to the PI,
confirmation saves the card to it (`setup_future_usage=off_session`), and the
plugin resolves the saved method. Mismatched signed-in callers remain
rejected by the unchanged ownership checks before this point.

Follow-up from the same e2e: a guest cart can complete (order placed) before
`/subscribe` runs — e.g. the payment webhook or a retry completes the cart
first. The plugin workflow explicitly supports this (`allow_completed`), and
signed-in owners already pass via the completed-replay branch, but linked
guests were rejected because `linkedGuest` required an uncompleted cart.
Permit anonymous linked-guest submission on completed carts
(`allowCompletedLinkedGuest`, submit path only) and ensure the account
holder there too, so `/subscribe` can still create the subscription for the
completed order. Unlinked or mismatched callers remain rejected.

## Follow-up (2026-12-10): mixed and multiple-subscription carts split at checkout

Add-time conflicts are removed (LEON-522 Task 12): a cart may hold one-time
items and multiple subscriptions for browsing. The Reorder plugin still only
completes **one subscription item in a subscription-only cart**, so checkout
separates mixed carts server-side at the address step:

- `setAddresses`, after saving address/email and attaching the guest
  customer to the original cart, checks for a mixed/multiple cart. If split
  is needed, it creates one subscription-only cart per subscription line
  (copying region, email, shipping/billing addresses and shipping method;
  line item metadata preserved; guest attach + pricing sync applied per new
  cart), deletes the subscription lines from the original cart (which keeps
  the one-time items), switches the cart cookie to the first subscription
  cart, and queues the rest (remaining subscription carts, then the
  one-time original last) in a `split_cart_ids` httpOnly cookie.
- Each subscription cart then completes through the existing single-item
  flow. On successful subscription placement, the next pending cart becomes
  the active cart (cookie pop) instead of clearing it; the confirmation page
  shows a "items in another cart" notice while pending carts remain.
  Exhausting the queue clears cookie state exactly as today.
- Direct `/checkout?step=payment` arrival with a mixed cart still shows the
  blocked notice; the cart page's checkout button routes mixed carts to the
  address step so the split runs. Failures during split surface as the
  address form's error before any cookie switch (orphan server-side carts
  are harmless and invisible).

Backend plugin/guards unchanged: every split cart individually satisfies the
existing single-item rules.

## Follow-up (2026-12-10): bind post-purchase verification to the order email; subscription block inside Summary

Two defects spotted on the live confirmation page:

1. **Email substitution.** The verify block reused the generic account
   sign-in form: the order email was prefilled but editable, with a "Use a
   different email" path. Submitting any other email signs the browser in as
   *that* email's customer — the form must instead be bound server-side to
   the order's email: the code is sent only to `order.email`, the email is
   shown as fixed text (no input, no different-email reset), and the
   post-verify destination (manage path) is derived server-side from the
   validated subscription lookup after sign-in, never from client-supplied
   form fields. The generic account-mode form (used on sign-in pages, where
   entering an email is the authentication act itself) is unchanged.
2. **Layout.** "Your subscription is set up" rendered as a standalone
   highlighted section above Summary. It now renders **inside** the Summary
   section below the totals, restyled subordinate to the Summary heading
   (no standalone box), with the verify prompt as a sub-block under it. The
   generic account prompt remains suppressed for guest subscription orders
   with email sign-in enabled.

## Follow-up (2026-12-10): editable quantities on subscription lines

> **Superseded (2026-12-10):** the user clarified subscription quantity
> stays fixed at 1 per delivery by design, so the relaxation described
> below (Task 10 in the plan) was **not implemented** — no backend,
> plugin, or storefront quantity changes. Instead, one-time items gained
> quantity editing in the cart drawer: `CartItemSelect` + `updateLineItem`
> (with CartStatus announcement) for one-time lines, and the fixed "1"
> display (no editor) for subscription lines, quantity badge and Remove
> unchanged. The analysis below is retained for context only.

Subscription line quantities were fixed at 1 in three places: storefront
`canChangeQuantity` (fixed "1" box instead of the selector), our backend
enrollment guard, and the Reorder plugin's validate step. Everything
downstream already handles quantity: plugin pricing sync computes totals as
unit × quantity, renewal orders are built with the source line's quantity,
and inventory reservations scale by quantity. The two plugin hard checks
are the validate step's `quantity !== 1` throw and the renewal-shipping
step's `quantity !== 1` throw (the latter feeds our own
`resolveRetailRenewalShipping` selector, which prices a single unit).

Quantity support therefore changes exactly those points:

- **Plugin patch** (`patches/@reorderjs__reorder@1.1.1.patch`, via
  `pnpm patch`): validate accepts quantity ≥ 1; renewal shipping drops the
  quantity condition and passes `quantity` to our selector.
- **Backend**: enrollment no longer rejects quantity ≠ 1;
  `resolveRetailRenewalShipping` accepts `quantity` (default 1) and
  computes the discounted total as discounted unit × quantity for
  threshold/context purposes.
- **Storefront**: `canChangeQuantity` always true (cart selector renders
  for subscription lines), `validateSubscriptionCart` no longer raises the
  quantity issue, PDP subscription adds use the PDP quantity instead of
  forcing 1, and the PDP stepper is enabled in subscribe mode. Unit-price
  displays (PDP radio "per 30g refill") remain per-unit.

Renewal *execution* at quantity 2 (scheduled job creating the renewal
order) is not time-travel-verified locally; initial order + subscription
creation at quantity 2 is. The plugin path is quantity-aware by
construction (see above) and covered by the patch review.
