# Passwordless refill subscriptions implementation plan

> Use fresh DeepSeek Harness subagents for implementation and independent review. Track rollout evidence in LEON-490.

**Goal** — Let a new subscriber verify their email during checkout without a registration form or password. Use the same sign-in when the subscriber returns to manage deliveries.

**Architecture** — A retail Store API code request sends a short-lived code through the transactional email transport. A verified code resolves one Medusa customer, then starts a normal customer session. Checkout transfers the cart to that identity and continues through the existing Reorder offer, consent, and regional payment checks.

**Stack** — Medusa 2.23.1, Redis-backed coordination, Next.js, Reorder, Stripe and the existing service email transport.

## Backend identity and challenge

- [x] Add `POST /store/subscription-sign-in/request` with `{ email }` and a generic success response. Add `POST /store/subscription-sign-in/verify` with `{ email, code }` and `{ token }` on success. Use Medusa validators and generic failures.
- [x] Store a keyed code digest with a 10-minute expiry. Limit sends and guesses per address across processes and resends. Verify under a shared lock and replace the digest before issuing a session. Keep codes and tokens out of persisted email jobs and logs.
- [x] Reuse the registered customer linked to the verified identity, including when a separate guest record shares its email. Promote a sole guest record when eligible. Fail safely if several registered accounts match. Keep existing orders attached to their original customer records. Preserve MFA, staff and wholesale sign-in requirements.
- [x] Keep the flow disabled unless the server flag `SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED=true` is set and its shared state, JWT secret and email dependencies are available. Preserve normal email/password sign-in paths and existing guardrails.

## Storefront entry points

- [x] In `apps/storefront/src/modules/checkout/components/subscription-gate/index.tsx`, show the email and code form when enabled. Reuse the current SDK, HttpOnly authentication cookie and cart transfer.
- [x] Present the same passwordless form to signed-out visitors opening the existing localized `/account/subscriptions` link, including a specific subscription deep link. Keep the localized destination and use the existing authorized subscription portal after sign-in.
- [x] Use the runtime storefront flag `SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED=true` and preserve ordinary checkout and conventional account login. Support resend, invalid or expired code, and cart-transfer retry without changing a customer password.

## Verification and rollout

- [ ] Run Node 22 typechecks, focused tests, and builds. Exercise expiry, attempt limits, replay, existing customer resolution, cart transfer and cross-customer access rejection using an isolated environment.
- [x] Have fresh DeepSeek Harness subagents review auth, checkout and test evidence. Preserve existing guest order ownership alongside duplicate-account checks. Apply and test the findings on cart retries, guess budgets, and failed verification writes.
- [ ] Verify staging CI and the live rollout before production. With authorized staging sandbox fixtures, run email delivery and US/CAD checkout, reopen the subscription link signed out and manage the correct subscription. Keep the feature off by default.
