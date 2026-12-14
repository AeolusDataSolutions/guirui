# Guest Subscription Checkout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Guests can buy a subscription through normal checkout (bound to a customer record created from the checkout email); email verification moves to post-purchase; management stays authenticated.

**Architecture:** Backend relaxes enrollment ownership only for anonymous callers on carts already linked to a customer and not completed, adds a find-or-create attach endpoint so guest carts get that link at address-step time (the Reorder plugin requires `cart.customer_id` before completion), and the storefront removes the guest checkout gate (keeping the signed-in cart-transfer gate) while adding a post-purchase email-verify block to the subscription confirmation.

**Tech Stack:** Medusa v2 backend (routes thin, logic in `workflows/retail-subscriptions/`, core-flows workflows for mutations), Next.js storefront, Vitest/Jest, pnpm 9.15.2, Node 22 (`/opt/homebrew/opt/node@22/bin` first on PATH).

**Spec:** `docs/superpowers/specs/2026-12-10-guest-subscription-checkout-design.md` (Linear LEON-523, related LEON-487)

## Global Constraints

- Branch `test/staging-local-test` in `~/dev/guirui-staging-local-test`; do not switch branches/worktrees. Do not kill/restart the running dev server (orchestrator restarts for e2e). No `pnpm install`.
- Before backend code: load `building-with-medusa` references `reference/api-routes.md` and `reference/workflows.md`; verify `createCustomersWorkflow` / `updateCartsWorkflow` input shapes from `@medusajs/core-flows` types in `node_modules` — do not guess signatures.
- Storefront API calls via Medusa JS SDK (`sdk.client.fetch` for custom routes, plain-object bodies, never `JSON.stringify`, never raw `fetch`).
- Prices as-is, never divided/multiplied. No `.env*` edits by implementer (orchestrator flips `SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED=true` locally after implementation; never print env values). No lockfile edits.
- Keep the enrollment kill-switches and all existing validations (single item, qty 1, cadence/offer, country/region, provider-per-country). Mismatched signed-in callers must still fail closed everywhere.
- TDD per task: failing test first, run it red, implement, run green, commit only that task's files (`fix(storefront):` / `fix(backend):` conventional messages as specified per task).

## Review Focus

1. Guest + linked cart + payment initiation: succeeds (cart-id possession, uncompleted).
2. Guest + unlinked cart + payment initiation/enrollment: still rejected (attach must happen first; fail closed).
3. Signed-in customer mismatched to `cart.customer_id`: rejected everywhere (transfer gate path unchanged).
4. Completed cart replay (`/subscribe` retry): owner or anonymous-linked returns existing order/subscription; anonymous-unlinked rejected.
5. Attach endpoint abuse cases: non-subscription cart, completed cart, missing email, duplicate-email customers, already-linked mismatch — all reject/idempotent as specified, never create a password identity.
6. Post-purchase: guest+enabled sees verify form and no manage link; guest+disabled and signed-in see manage link; generic AccountPrompt suppressed only in the guest+enabled+subscription case.

---

### Task 1: Backend linked-guest enrollment allowance

**Files:**
- Modify: `apps/backend/src/workflows/retail-subscriptions/enrollment.ts:23-33`
- Modify: `apps/backend/src/api/store/carts/subscription-guards.ts`
- Modify: `apps/backend/src/api/store/carts/[id]/retail-subscription-shipping-quote/route.ts` (auth + options only; read it first)
- Test: `apps/backend/src/workflows/retail-subscriptions/__tests__/enrollment.unit.spec.ts`

**Interfaces:**
- Consumes: existing `assertEnrollment(container, cart, customerId, requireShipping, options)` and spec fixtures (`cart`, `guestCart` helpers already in the spec).
- Produces: options gain `allowLinkedCustomer?: boolean`. Semantics: anonymous caller (`customerId` undefined) + `cart.customer_id` set + cart not completed ⇒ ownership passes. Everything else unchanged.

- [ ] **Step 1: Add failing enrollment cases** (follow the spec's existing cart/query mocks): linked guest (`customer_id` set, passes `undefined` caller with `{ allowLinkedCustomer: true }`, `requireShipping: true`) resolves like the signed-in case; linked guest on a completed cart rejects; mismatched signed-in caller (`cus_2`) with `{ allowLinkedCustomer: true }` still rejects with "Cart not found".
- [ ] **Step 2: Run red.** `export PATH="/opt/homebrew/opt/node@22/bin:$PATH"; pnpm --filter @dtc/backend run test:unit -- src/workflows/retail-subscriptions/__tests__/enrollment.unit.spec.ts` — expected FAIL on the linked-guest resolve case.
- [ ] **Step 3: Implement the option** in `assertEnrollment`:

```ts
export async function assertEnrollment(container: MedusaContainer, cart: Cart, customerId: string | undefined, requireShipping: boolean, options: { allowGuest?: boolean; allowLinkedCustomer?: boolean } = {}) {
  const invalid = (message: string): never => { throw new MedusaError(MedusaError.Types.INVALID_DATA, message) }
  // Pricing a cart is safe: it only rewrites that cart's own discount and
  // reports two booleans. Guest carts are often already linked to a customer
  // record created from the email typed at checkout, so "guest" means an
  // anonymous caller, not a cart without a customer. Enrolling stays strict
  // about identity consistency: an anonymous caller may only proceed on a
  // cart already linked to a customer, and a signed-in caller must match it.
  const ownsCart = Boolean(customerId) && cart.customer_id === customerId
  const guestPricing = options.allowGuest && !customerId && !cart.completed_at
  const linkedGuest = options.allowLinkedCustomer && !customerId && !!cart.customer_id && !cart.completed_at
  if (!ownsCart && !guestPricing && !linkedGuest) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found")
  }
  // ... rest unchanged
```

- [ ] **Step 4: Relax the guards** in `subscription-guards.ts`:
  - `guardCart`: completed-replay branch — allow when caller owns the cart **or** caller is anonymous and `cart.customer_id` is set; use `const ownerId = customerId ?? cart.customer_id` for the subscription lookup filter. Non-completed path: `assertEnrollment(..., { allowGuest: !isSubmit, allowLinkedCustomer: true })`.
  - `guardPayment`: `assertEnrollment(req.scope, cart, actorId, true, { allowLinkedCustomer: true })`.
  - Middleware: `/subscribe` POST uses `guestCustomer` (allow-unauthenticated) instead of `customer`; shipping-quote GET likewise uses `guestCustomer`; update the line-39 comment to cover linked-guest submit.
  - Shipping-quote route: pass `{ allowLinkedCustomer: true }` to its `assertEnrollment` call.
- [ ] **Step 5: Run green + quote suite:** enrollment spec, then `pnpm --filter @dtc/backend run test:unit -- src/api/store/retail-subscription-quote` — expected PASS.
- [ ] **Step 6: Commit**

```bash
git add apps/backend/src/workflows/retail-subscriptions/enrollment.ts apps/backend/src/workflows/retail-subscriptions/__tests__/enrollment.unit.spec.ts apps/backend/src/api/store/carts/subscription-guards.ts "apps/backend/src/api/store/carts/[id]/retail-subscription-shipping-quote/route.ts"
git commit -m "feat(backend): allow linked-guest subscription carts through enrollment guards"
```

### Task 2: Backend attach-guest-customer endpoint

**Files:**
- Create: `apps/backend/src/workflows/retail-subscriptions/attach-guest-customer.ts`
- Create: `apps/backend/src/workflows/retail-subscriptions/__tests__/attach-guest-customer.unit.spec.ts`
- Create: `apps/backend/src/api/store/carts/[id]/attach-subscription-customer/route.ts`
- Modify: `apps/backend/src/api/store/carts/subscription-guards.ts` (register matcher)

**Interfaces:**
- Produces: `planGuestCustomerAttach(input)` pure decision; `attachGuestCustomerToSubscriptionCart(container, { cartId, callerCustomerId }) -> { customerId, created }`; `POST /store/carts/:id/attach-subscription-customer` → `{ customer_id, created }`.
- Consumes: `enrollmentCart`/`hasSubscription` from `enrollment.ts`; `createCustomersWorkflow` + `updateCartsWorkflow` from `@medusajs/medusa/core-flows` (verify input shapes from package types first).

- [ ] **Step 1: Write planner tests first.** Pure cases: already-linked + anonymous → `already-linked`; already-linked + mismatched caller → `reject-mismatch`; no cart customer + caller set (no other existing) → `link` caller; no caller + email + one existing → `link` existing; no caller + email + zero existing → `create`; no caller + no email → `reject-no-email`; any case with >1 existing email matches → `reject-mismatch` (fail closed).
- [ ] **Step 2: Run red** (new spec file) with the Task 1 unit command pattern.
- [ ] **Step 3: Implement planner + executor.** Executor: load cart via `enrollmentCart` plus a query for `email, shipping_address.first_name/last_name/company` (enrollmentCart's field list lacks email — fetch what you need); reject non-subscription carts (`hasSubscription` false → INVALID_DATA "Not a subscription cart") and completed carts (INVALID_DATA); normalize email trim/lowercase; find existing customers by email via `query.graph`; apply planner:
  - mismatch → `MedusaError(NOT_FOUND, "Cart not found")` (no existence leak, consistent with guards)
  - no-email → `MedusaError(INVALID_DATA, "A checkout email is required to complete a subscription purchase.")`
  - link/create → `updateCartsWorkflow` sets `customer_id`; create first via `createCustomersWorkflow` with `{ email, first_name, last_name, company }` from shipping address (customer record only, no password/auth identity). Return `{ customerId, created }`.
- [ ] **Step 4: Thin route + middleware.** Route: `POST` handler on plain `MedusaRequest`, reads `req.params.id` and optional `req.auth_context?.actor_id`, calls executor, `res.json({ customer_id, created })`. Register in `subscription-guards.ts`: `{ matcher: "/store/carts/:id/attach-subscription-customer", method: "POST", middlewares: [guestCustomer] }`.
- [ ] **Step 5: Run green** (planner spec + enrollment spec).
- [ ] **Step 6: Commit**

```bash
git add apps/backend/src/workflows/retail-subscriptions/attach-guest-customer.ts apps/backend/src/workflows/retail-subscriptions/__tests__/attach-guest-customer.unit.spec.ts "apps/backend/src/api/store/carts/[id]/attach-subscription-customer/route.ts" apps/backend/src/api/store/carts/subscription-guards.ts
git commit -m "feat(backend): attach checkout-email customer to guest subscription carts"
```

### Task 3: Storefront — drop guest gate, attach at address step

**Files:**
- Modify: `apps/storefront/src/lib/util/subscription-sign-in.ts` (+ tests in `src/lib/util/__tests__/subscription-sign-in.test.ts`)
- Modify: `apps/storefront/src/app/[countryCode]/(checkout)/checkout/page.tsx`
- Modify: `apps/storefront/src/lib/data/cart.ts` (`setAddresses`)

**Interfaces:**
- Produces: `subscriptionCheckoutGate({ isSubscriptionCart, needsCartTransfer, hasSubscriptionNotice }): "transfer" | null` in `lib/util/subscription-sign-in.ts` (client-safe).
- Consumes: attach endpoint from Task 2 via `sdk.client.fetch` (plain-object body `{}`).

- [ ] **Step 1: Predicate tests first** (existing node test file style): guest sub cart, no transfer, no notice → `null`; signed-in mismatch (`needsCartTransfer: true`) → `"transfer"`; notice present → `null`; non-subscription cart → `null`.
- [ ] **Step 2: Run red:** `export PATH="/opt/homebrew/opt/node@22/bin:$PATH"; pnpm --filter @dtc/storefront exec vitest run src/lib/util/__tests__/subscription-sign-in.test.ts` — wait, this suite runs under `node --test` (see package.json `test` script: `node --test "src/lib/util/__tests__/*.test.ts" ...`). Run: `cd apps/storefront && export PATH="/opt/homebrew/opt/node@22/bin:$PATH" && node --test src/lib/util/__tests__/subscription-sign-in.test.ts` — expected FAIL (function missing).
- [ ] **Step 3: Implement predicate + page changes.**
  - `subscription-sign-in.ts`: add the predicate with a comment that guests are no longer gated (identity is established by the checkout email; only the signed-in-mismatch transfer needs the gate).
  - `checkout/page.tsx`: delete `needsSignIn`; change the offer/quote fetch condition from `customer && !needsCartTransfer` to `!needsCartTransfer`; render becomes notice → `SubscriptionBlocked`, else `subscriptionCheckoutGate(...) === "transfer"` → `SubscriptionGate` (with `cartTransferPending`), else `CheckoutForm`. Update the lines 73-75 comment to match.
  - `cart.ts` `setAddresses`: after `await updateCart(data)` (line 684) and before `applyReferralCode`, if the (re-fetched) cart `isSubscriptionCart` and has no `customer_id`, `POST` the attach endpoint via `sdk.client.fetch` with `getAuthHeaders()`. Fetch the cart following this file's existing retrieve patterns. Let attach errors throw into the action's existing catch (form error state); referral remains never-fail.
- [ ] **Step 4: Run green** (predicate node test + `pnpm --filter @dtc/storefront run typecheck`).
- [ ] **Step 5: Commit**

```bash
git add apps/storefront/src/lib/util/subscription-sign-in.ts apps/storefront/src/lib/util/__tests__/subscription-sign-in.test.ts "apps/storefront/src/app/[countryCode]/(checkout)/checkout/page.tsx" apps/storefront/src/lib/data/cart.ts
git commit -m "feat(storefront): let guests check out subscription carts, attach customer at address step"
```

### Task 4: Storefront — post-purchase email verification prompt

**Files:**
- Modify: `apps/storefront/src/modules/order/components/subscription-confirmation/index.tsx`
- Modify: `apps/storefront/src/modules/order/templates/order-completed-template.tsx`
- Create: `apps/storefront/src/modules/order/components/subscription-confirmation/index.spec.tsx`

**Interfaces:**
- Produces: props `guest: boolean`, `emailSignInEnabled?: boolean` on `SubscriptionConfirmation`. Guest+enabled renders `SubscriptionSignIn mode="account"` with destination = manage path; all other cases keep the existing manage link byte-identical.

- [ ] **Step 1: Write the failing spec.** Mock `@lib/data/subscriptions` (`retrieveOrderSubscription` resolves a minimal subscription) and `@modules/account/components/subscription-sign-in` (default → `<div data-testid="subscription-verify-form" />`). `vi.stubEnv("NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED", "true")`. Await the async server component and render its result. Cases: guest+enabled → verify form present, manage link absent; guest+disabled → manage link present, no form; signed-in+enabled → manage link present, no form.
- [ ] **Step 2: Run red:** `pnpm --filter @dtc/storefront exec vitest run src/modules/order/components/subscription-confirmation/index.spec.tsx` (Node 22 PATH) — expected FAIL (props/behavior missing).
- [ ] **Step 3: Implement.**
  - `SubscriptionConfirmation`: extract `managePath`; when `guest && emailSignInEnabled`, render inside the existing section after the copy paragraph: heading "Verify your email to manage your subscription", one explainer sentence (same email as this order; code signs you in to pause/skip/cancel and update the renewal card), then `<SubscriptionSignIn mode="account" countryCode={order.currency_code?.toLowerCase() === "cad" ? "ca" : "us"} destination={managePath} defaultEmail={order.email ?? undefined} />`; otherwise the existing `LocalizedClientLink` unchanged.
  - Template: import `isSubscriptionEmailSignInEnabled` from `@lib/data/subscription-sign-in-flag` and `getSubscriptionItems` from `@lib/util/subscriptions`; compute `hasSubscriptionItem`; pass `guest` + flag to `SubscriptionConfirmation`; render `AccountPrompt` only when not (`guest && hasSubscriptionItem && emailSignInEnabled`).
- [ ] **Step 4: Run green** (new spec + typecheck).
- [ ] **Step 5: Commit**

```bash
git add apps/storefront/src/modules/order/components/subscription-confirmation/index.tsx apps/storefront/src/modules/order/components/subscription-confirmation/index.spec.tsx apps/storefront/src/modules/order/templates/order-completed-template.tsx
git commit -m "feat(storefront): prompt guests to verify email after subscribing"
```

### Task 5: Verification (no code changes expected)

- [ ] **Step 1:** Backend unit: `pnpm --filter @dtc/backend run test:unit -- src/workflows/retail-subscriptions` and the quote route spec — expected PASS.
- [ ] **Step 2:** Backend typecheck: `pnpm --filter @dtc/backend run typecheck` — expected PASS. Do **not** run `medusa build` while the orchestrator's dev server runs from this workdir (shared `.medusa` output); the running `medusa develop` compiles/lints on change — report any errors it logs.
- [ ] **Step 3:** Storefront: `pnpm --filter @dtc/storefront run test` (full) and `pnpm --filter @dtc/storefront run typecheck` — expected PASS; report any unrelated failures by name.
- [ ] **Step 4:** `git status --short` — expected clean except possibly wholesale-generated files from the running dev server (delete/restore and note; never stage). Orchestrator performs env flag flip + restart + browser e2e afterwards.

### Task 6 (e2e discovery): ensure Stripe account holder for linked-guest payment initiation

**Files:**
- Modify: `apps/backend/src/workflows/retail-subscriptions/enrollment.ts` (export provider derivation)
- Modify: `apps/backend/src/workflows/retail-subscriptions/attach-guest-customer.ts` (holder helper)
- Modify: `apps/backend/src/api/store/carts/subscription-guards.ts` (`guardPayment`)
- Create: `apps/backend/src/workflows/retail-subscriptions/__tests__/attach-guest-customer-account-holder.unit.spec.ts` (or extend the existing attach spec file — follow its mocking pattern)

**Interfaces:**
- Produces: `expectedSubscriptionProviderId(countryCode)` from `enrollment.ts` (`us` → `pp_stripe_stripe`, `ca` → `pp_stripe_stripe-ca`, else `undefined`); `assertSubscriptionProvider` refactored to use it with identical behavior. `ensureSubscriptionAccountHolder(container, { customerId, providerId }) -> { id, created }` in `attach-guest-customer.ts`.

- [ ] **Step 1: Failing tests.** Helper cases with a fake container (resolve switch on `ContainerRegistrationKeys.QUERY` / `Modules.PAYMENT` / `ContainerRegistrationKeys.LINK`): existing holder for provider (customer query returns `account_holders` with matching `provider_id` + `external_id`) → `{ created: false }`, no create/link calls; missing holder → `createAccountHolder` called once with `{ provider_id, context: { customer } }` (assert customer id/email passed through) and remote link created with `{ [Modules.CUSTOMER]: { customer_id }, [Modules.PAYMENT]: { account_holder_id } }` (match the link shape in `src/workflows/hooks/cart-created.ts`); unknown customer → throws NOT_FOUND. Plus provider-mapping cases in the enrollment spec if not already covered.
- [ ] **Step 2: Run red** (backend unit for the new/existing specs).
- [ ] **Step 3: Implement.** Helper queries the customer via `query.graph` (`id,email,first_name,last_name,company_name,phone,billing_address.*,account_holders.id,account_holders.provider_id,account_holders.external_id`), returns existing holder if `external_id` present, else `paymentModule.createAccountHolder({ provider_id: providerId, context: { customer } })` then remote-link create. In `guardPayment`, after `assertSubscriptionProvider` passes: if no actor id and `cart.customer_id`, `await ensureSubscriptionAccountHolder(req.scope, { customerId: cart.customer_id, providerId: expectedSubscriptionProviderId(cart.shipping_address?.country_code) })` (skip when provider derivation is undefined — `assertSubscriptionProvider` has already thrown in that case).
- [ ] **Step 4: Run green** (helper + enrollment + quote suites, backend typecheck).
- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/workflows/retail-subscriptions/enrollment.ts apps/backend/src/workflows/retail-subscriptions/attach-guest-customer.ts apps/backend/src/api/store/carts/subscription-guards.ts apps/backend/src/workflows/retail-subscriptions/__tests__/enrollment.unit.spec.ts apps/backend/src/workflows/retail-subscriptions/__tests__/attach-guest-customer.unit.spec.ts
git commit -m "feat(backend): ensure Stripe account holder for linked-guest subscription payments"
```

(Adjust the `git add` list to the spec file you actually created/extended. Do not run `medusa build` — dev server compiles on change; orchestrator restarts and re-runs e2e.)

### Task 7 (e2e discovery): linked-guest subscribe on completed carts

**Files:**
- Modify: `apps/backend/src/workflows/retail-subscriptions/enrollment.ts`
- Modify: `apps/backend/src/api/store/carts/subscription-guards.ts` (`guardCart` only)
- Test: `apps/backend/src/workflows/retail-subscriptions/__tests__/enrollment.unit.spec.ts` (extend)

**Interfaces:**
- Produces: `assertEnrollment` option `allowCompletedLinkedGuest?: boolean`. Ownership passes for anonymous callers when the cart has a linked customer and (cart uncompleted under `allowLinkedCustomer`, or cart completed under `allowCompletedLinkedGuest`).

- [ ] **Step 1: Failing tests.** Completed cart with `customer_id`: anonymous + `{ allowLinkedCustomer: true }` (no completed allowance) still rejects; anonymous + `{ allowLinkedCustomer: true, allowCompletedLinkedGuest: true }` resolves like the signed-in completed case in the existing fixtures; mismatched signed-in caller with completed allowance still rejects.
- [ ] **Step 2: Run red** (enrollment spec).
- [ ] **Step 3: Implement.** (a) `linkedGuest` becomes `options.allowLinkedCustomer && !customerId && !!cart.customer_id && (!cart.completed_at || options.allowCompletedLinkedGuest)`. (b) In `guardCart`, when `isSubmit && !customerId && cart.customer_id`, ensure the account holder (provider from `expectedSubscriptionProviderId(cart.shipping_address?.country_code)`, skip if undefined) **before** the `assertEnrollment` call, and pass `{ allowGuest: !isSubmit, allowLinkedCustomer: true, allowCompletedLinkedGuest: isSubmit }`. The completed-replay early return for existing subscriptions stays first.
- [ ] **Step 4: Run green** (enrollment + attach + quote suites, backend typecheck).
- [ ] **Step 5: Commit**

```bash
git add apps/backend/src/workflows/retail-subscriptions/enrollment.ts apps/backend/src/workflows/retail-subscriptions/__tests__/enrollment.unit.spec.ts apps/backend/src/api/store/carts/subscription-guards.ts
git commit -m "feat(backend): allow linked-guest subscribe on completed carts"
```

### Task 9: Split mixed carts at the address step

**Files:**
- Modify: `apps/storefront/src/lib/data/cookies.ts` (pending split-cart cookie helpers mirroring cart-id helpers)
- Modify: `apps/storefront/src/lib/util/subscriptions.ts` (`planSubscriptionSplit` pure helper)
- Modify: `apps/storefront/src/lib/data/cart.ts` (`splitMixedSubscriptionCart`, wired into `setAddresses` after attach)
- Modify: `apps/storefront/src/lib/data/subscriptions.ts` (`placeSubscriptionOrder` pending-cart pop on success)
- Modify: `apps/storefront/src/modules/cart/templates/summary.tsx` (`getCheckoutStep`: mixed/multiple subscription cart → `"address"`)
- Modify: `apps/storefront/src/modules/order/templates/order-completed-template.tsx` (pending-carts notice when split cookie non-empty)
- Test: `apps/storefront/src/lib/util/__tests__/subscriptions.test.ts` (planner), `apps/storefront/src/lib/data/cart.spec.ts` (split orchestration mocks)

**Interfaces:**
- Produces: `planSubscriptionSplit(items) -> { subscriptionItems, oneTimeItems, needsSplit }` (pure; needsSplit when subscriptionItems.length ≥ 1 and (oneTimeItems.length > 0 or subscriptionItems.length > 1)).
- Cookies: `getPendingCartIds(): Promise<string[]>`, `setPendingCartIds(ids)`, `clearPendingCartIds()` on cookie `split_cart_ids` (JSON array, same attrs as cart cookie).
- `splitMixedSubscriptionCart(cart)`: for each subscription item create a cart (`sdk.store.cart.create` with region_id, email, shipping/billing addresses copy), add the line with its metadata (`createLineItem`), copy shipping method when present (`sdk.store.cart.update` with `shipping_methods`), call attach endpoint + `syncSubscriptionPricing` (failures: attach failure aborts before cookie switch; sync failures ignored per existing pattern). Then delete subscription lines from the original cart, set active cookie to first subscription cart, store the remaining queue (other subscription carts, then original if it still has one-time items) via pending cookie. Returns first cart id or null when no split needed.
- `placeSubscriptionOrder` success: pending queue pop (next cart becomes active; empty queue → existing `removeCartId()` + clear pending).

- [ ] **Step 1: Failing tests.** Planner table cases (empty, one-time only, single sub only → no split; sub+one-time, two subs, sub+sub+one-time → split with correct grouping). Orchestration (mocked sdk cart create/lineItem/delete/update + attach fetch): mixed cart → creates per-subscription carts, deletes sub lines from original, switches cookie + pending queue order [sub carts…, original]; single-sub cart → no-op null.
- [ ] **Step 2: Run red.**
- [ ] **Step 3: Implement** per Interfaces. In `setAddresses`, after the attach block: fetch cart, if `planSubscriptionSplit(cart.items).needsSplit`, `await splitMixedSubscriptionCart(cart)` (errors throw into the action's existing catch so the form shows them and no cookie switch has happened). Redirect target unchanged (delivery step of the now-active subscription cart).
- [ ] **Step 4: Run green** (util + cart specs, full storefront suite, typecheck).
- [ ] **Step 5: Commit**

```bash
git add apps/storefront/src/lib/data/cookies.ts apps/storefront/src/lib/util/subscriptions.ts apps/storefront/src/lib/data/cart.ts apps/storefront/src/lib/data/cart.spec.ts apps/storefront/src/lib/util/__tests__/subscriptions.test.ts apps/storefront/src/lib/data/subscriptions.ts apps/storefront/src/modules/cart/templates/summary.tsx apps/storefront/src/modules/order/templates/order-completed-template.tsx
git commit -m "feat(storefront): split mixed carts at checkout address step"
```

(Adjust add list to actuals. Orchestrator e2e-verifies in Chrome: mixed cart → address submit → subscription checkout first → confirmation notice → one-time cart checkout.)

### Task 8 (review follow-up): order-bound email verification + subscription block inside Summary

**Files:**
- Modify: `apps/storefront/src/lib/data/subscription-sign-in.ts` (order-bound actions)
- Modify: `apps/storefront/src/modules/account/components/subscription-sign-in/index.tsx` (new `order` mode)
- Modify: `apps/storefront/src/modules/order/components/subscription-confirmation/index.tsx` (compact in-summary styling, `order` mode)
- Modify: `apps/storefront/src/modules/order/templates/order-completed-template.tsx` (render inside Summary section)
- Test: `apps/storefront/src/lib/data/subscription-sign-in.spec.ts`, `apps/storefront/src/modules/account/components/subscription-sign-in/subscription-sign-in.spec.tsx`, `apps/storefront/src/modules/order/components/subscription-confirmation/index.spec.tsx`

**Interfaces:**
- Produces: server actions `requestSubscriptionSignInCodeForOrder` / `verifySubscriptionSignInForOrder` in `lib/data/subscription-sign-in.ts`. Both derive the email server-side from the order identified by the form's `order_id` (via `retrieveOrder` from `./orders`, publishable context — never a submitted `email` field) and normalize it; unknown/invalid order or missing email returns the existing generic error states without calling the challenge endpoints with a client-supplied address. Verify sets the auth cookie first, then derives the destination server-side: subscription lookup for the order (`retrieveOrderSubscription` with the order's `display_id` and the form's optional `subscription_id` hint, now authenticated) → `/<country>/account/subscriptions/<id>`, falling back to `/<country>/account/subscriptions`; country from `order.currency_code` (`cad`→`ca`, else `us`).
- Component: `SubscriptionSignIn` gains mode `"order"` with required prop `orderId`. In order mode: no email input (fixed order email shown as text via new `lockedEmail` prop), hidden fields carry `order_id` (+ `subscription_id` when provided) instead of `email`/`destination`, no "Use a different email" button. `account`/`checkout` modes byte-identical behavior.

- [ ] **Step 1: Failing tests.** (a) Data actions: forged form `email` is ignored — backend request/verify called with the order's email (mock `./orders` retrieveOrder + sdk fetch capture, following the existing spec's mocking); unknown order → generic error and no challenge call. (b) Component: order mode shows fixed email text, no email textbox, no different-email button; account mode still shows the email input. (c) Confirmation spec: guest+enabled passes mode/order plumbing and the block renders inside Summary (assert via updated mock capturing props + template structure test if existing spec covers template).
- [ ] **Step 2: Run red** (data spec + component spec + confirmation spec).
- [ ] **Step 3: Implement** actions + component mode per Interfaces. Reuse existing `requestCode`/`verifyCode`/`setAuthToken` helpers; keep generic anti-enumeration messages (`CODE_SENT_MESSAGE` etc.) unchanged.
- [ ] **Step 4: Layout.** `SubscriptionConfirmation`: drop the standalone `bg-paper-deep p-5` box and section-sized heading; render as a compact block (`border-t border-mist pt-4` inside the summary flow, subheading at `font-serif text-lg`, verify subheading at `font-sans text-sm font-medium`). Guest+enabled renders the explainer + `<SubscriptionSignIn mode="order" orderId={order.id} subscriptionId={subscription?.id} lockedEmail={order.email} ... />` (destination prop no longer drives order mode). Other cases keep the manage link. Template: move `<SubscriptionConfirmation>` inside the Summary `<div>` after `<CartTotals>`; keep the AccountPrompt suppression logic as-is.
- [ ] **Step 5: Run green** (all three specs + full storefront test + typecheck).
- [ ] **Step 6: Commit**

```bash
git add apps/storefront/src/lib/data/subscription-sign-in.ts apps/storefront/src/lib/data/subscription-sign-in.spec.ts apps/storefront/src/modules/account/components/subscription-sign-in/index.tsx apps/storefront/src/modules/account/components/subscription-sign-in/subscription-sign-in.spec.tsx apps/storefront/src/modules/order/components/subscription-confirmation/index.tsx apps/storefront/src/modules/order/components/subscription-confirmation/index.spec.tsx apps/storefront/src/modules/order/templates/order-completed-template.tsx
git commit -m "feat(storefront): bind post-purchase email verification to the order email"
```

(Adjust add list to actual files. No backend changes. Orchestrator visually verifies the confirmation page in Chrome afterwards.)

### Task 9b (e2e discovery): mixed carts must reach the address form

Live Chrome e2e found a dead end: the checkout page turns `mixed_cart` /
`multiple_subscriptions` validation issues into `SubscriptionBlocked` before
rendering the form, so the address-step split can never run; the cart
summary likewise disables its checkout button for any validation issue.

- `checkout/page.tsx`: when `planSubscriptionSplit(cart.items).needsSplit`,
  do not block. If the current step is not `"address"`, `redirect` to
  `?step=address`. At the address step render the checkout form normally
  (skip offer/quote fetch — those run on the split carts after submit).
  Non-mixed validation issues (quantity, cadence, enrollment-off) keep the
  existing blocked notice and precedence.
- `cart/templates/summary.tsx`: checkout button is disabled only when a
  validation issue exists **and** the cart does not need a split; mixed
  carts link to the address step (`getCheckoutStep` already returns
  `"address"` for them) and stay enabled.

Tests: summary component spec (new) — mixed cart renders enabled checkout
link to `step=address`; quantity-issue cart renders disabled button.
Checkout-page redirect is verified by orchestrator e2e in Chrome.
Commit: `fix(storefront): let mixed carts reach the checkout address step`.

### Task 10 (user follow-up): editable quantities on subscription lines — SUPERSEDED

> **Superseded (2026-12-10):** subscription quantity remains fixed at 1 per
> delivery by user decision — do not implement this task. Replacement
> scope shipped instead: editable quantities for **non-subscription**
> items in the cart drawer (`modules/layout/components/cart-dropdown`):
> `CartItemSelect` + `updateLineItem` + CartStatus announce for one-time
> lines; fixed "1" display (no editor) for subscription lines;
> `QuantityBadge` and Remove preserved.

**Files:**
- Modify (via `pnpm patch @reorderjs/reorder`): `validate-subscription-cart.js` (quantity ≥ 1), `process-renewal-cycle.js` (drop quantity-1 condition; pass `quantity` to the renewal-shipping selector) → `patches/@reorderjs__reorder@1.1.1.patch`
- Modify: `apps/backend/src/workflows/retail-subscriptions/enrollment.ts` (remove quantity-1 rejection)
- Modify: `apps/backend/src/utils/retail-renewal-shipping.ts` (`quantity` input, discounted total = discounted unit × quantity)
- Modify: `apps/storefront/src/lib/util/subscriptions.ts` (`canChangeQuantity` → always true; `validateSubscriptionCart` no longer returns `"quantity"`)
- Modify: `apps/storefront/src/lib/data/cart.ts` (`addToCart`: subscription uses the requested quantity instead of forcing 1)
- Modify: `apps/storefront/src/modules/products/components/product-actions/index.tsx` (stepper enabled in subscribe mode; `selectedQuantity` no longer forced to 1)
- Tests: backend enrollment spec (quantity-2 refill resolves), renewal-shipping spec if one exists (quantity scales discounted total), storefront util tests (canChangeQuantity/validate cases), cart item spec (selector renders for subscription line)

- [ ] **Step 1: Failing tests first** (backend enrollment qty-2 case; util canChangeQuantity/validate cases; cart item selector-for-subscription case). Plugin patch has no unit harness — its two hunks are verified by diff review + typecheck + orchestrator e2e.
- [ ] **Step 2: Run red.**
- [ ] **Step 3: Implement** per Files. For the plugin: `export PATH="/opt/homebrew/opt/node@22/bin:$PATH"; pnpm patch @reorderjs/reorder`, edit the two dist files (`workflows/steps/validate-subscription-cart.js` quantity condition → `< 1` invalid with updated message; `workflows/steps/process-renewal-cycle.js` renewal-shipping condition drops `Number(renewalItems[0].quantity) !== 1` and adds `quantity: Number(renewalItems[0].quantity ?? 1)` to the selector call), then `pnpm patch-commit <dir>`. Verify the resulting patch file contains only these hunks plus the pre-existing ones.
- [ ] **Step 4: Run green** (affected specs + backend typecheck + storefront typecheck). Do not run `medusa build`; orchestrator restarts the stack (plugin reload) and e2e-verifies quantity-2 subscription creation in Chrome.
- [ ] **Step 5: Commit** (two commits: `fix(backend): support quantity above 1 on subscription lines` for backend+plugin patch, `feat(storefront): editable quantities on subscription lines` for storefront — adjust add lists to actuals).

### Task 9c (e2e discovery): sanitize addresses copied by the split

Live Chrome e2e: address submit failed with "Invalid request: Unrecognized
fields: 'id'" — `splitMixedSubscriptionCart` copies `cart.shipping_address`
/ `billing_address` objects verbatim into `sdk.store.cart.create`, and
Medusa's strict cart-create validator rejects entity fields (`id`,
timestamps) on address inputs.

Fix in `splitMixedSubscriptionCart`: build each new cart's addresses by
picking only the storefront address fields (`first_name`, `last_name`,
`company`, `address_1`, `address_2`, `city`, `province`, `postal_code`,
`country_code`, `phone`) from the source addresses, omitting them when the
source address is null. Test: split orchestration case with source
addresses carrying `id`/`created_at` asserts create calls receive sanitized
addresses (no `id`). Commit: `fix(storefront): sanitize addresses copied during cart split`.
