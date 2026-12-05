# Passwordless refill subscriptions implementation plan

> Use fresh DeepSeek Harness subagents for implementation and independent review. Track rollout evidence in LEON-490.

**Goal** — Let a new subscriber verify their email during checkout without a registration form or password. Use the same sign-in when the subscriber returns to manage deliveries.

**Architecture** — A retail Store API code request sends a short-lived code through the transactional email transport. A verified code resolves one Medusa customer, then starts a normal customer session. Checkout transfers the cart to that identity and continues through the existing Reorder offer, consent, and regional payment checks.

**Stack** — Medusa 2.23.1, Redis-backed coordination, Next.js, Reorder, Stripe and the existing service email transport.

## Backend identity and challenge

- [ ] Add `POST /store/subscription-sign-in/request` with `{ email }` and a generic success response. Add `POST /store/subscription-sign-in/verify` with `{ email, code }` and `{ token }` on success. Use Medusa validators and generic failures.
- [ ] Store a keyed code digest with a 10-minute expiry. Limit sends per address and guesses per challenge across processes. Issuing a new code invalidates the prior code and consumes the same send budget. Verify atomically and consume before issuing a session. Keep codes and tokens out of persisted email jobs and logs.
- [ ] Resolve existing customer ownership without creating a duplicate, and preserve the identity of password-based customers. Respect existing MFA and privileged accounts. Create a Medusa customer and linked authentication identity only for a verified new address. Fail safely if an address matches more than one account. Do not use a submitted customer ID.
- [ ] Keep the flow disabled unless the server flag `SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED=true` is set and its shared state and email dependencies are available. Preserve normal email/password sign-in paths and existing guardrails.

## Storefront entry points

- [ ] In `apps/storefront/src/modules/checkout/components/subscription-gate/index.tsx`, show the email and code form when enabled. Reuse the current SDK, HttpOnly authentication cookie and cart transfer.
- [ ] Present the same passwordless form to signed-out visitors opening the existing localized `/account/subscriptions` link, including a specific subscription deep link. Keep the destination and use the existing authorized subscription portal after sign-in.
- [ ] Use the runtime storefront flag `SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED=true` and preserve ordinary checkout and conventional account login. Support resend, invalid or expired code, and cart-transfer retry without changing a customer password.

## Verification and rollout

- [ ] Run Node 22 typechecks, focused tests, and builds. Exercise expiry, attempt limits, replay, existing customer resolution, cart transfer and cross-customer access rejection using an isolated environment.
- [ ] Have a fresh DeepSeek Harness subagent review auth, checkout and test evidence, then address findings and rerun.
- [ ] Verify staging CI and the live rollout before production. With authorized staging sandbox fixtures, run email delivery and US/CAD checkout, reopen the subscription link signed out and manage the correct subscription. Keep the feature off by default.
