# Medusa, Stalwart, and listmonk Integration Plan

> **For implementation:** Use the `superpowers:executing-plans` workflow and the checkboxes below. [LEON-475](https://linear.app/leon-personal/issue/LEON-475/email-set-up-medusa-stalwart-and-listmonk-for-launch) tracks the shared work.

**Goal**

Launch Guirui’s first retail and wholesale email setup using the existing storefront forms and Medusa Admin review workflow.

**Architecture**

Medusa owns order and application state and sends service emails through a configurable SMTP provider. listmonk owns newsletter membership, double opt-in, unsubscribe, and campaigns. Both use Guirui’s existing Stalwart server for delivery. PostgreSQL and Redis remain the application infrastructure; listmonk gets its own database and owner.

```text
Order or wholesale event → Medusa worker → Stalwart → recipient
Storefront signup → Medusa newsletter route → listmonk → Stalwart → subscriber
```

**Launch scope**

- First delivery milestone covers wholesale application receipt, internal notice, approval and rejection. Retail service emails follow in the same launch rollout. The newsletter has its own independent acceptance checks.
- Use listmonk’s built-in confirmation, preferences, and unsubscribe pages. Keep Guirui’s existing page layouts, forms, and review screens. The newsletter confirmation copy is the only planned storefront UI change.
- Treat this as a fresh start. Guirui has no Klaviyo customer lists, suppressions, or flows to import.
- Welcome sequences, review reminders, replenishment, and win-back are follow-up work. Launch includes one verified newsletter campaign path. Browse and cart abandonment are outside this plan.

### 1. Set up the staging sender and listmonk

Plan files under `infra/` and `docs/`. Add `infra/docker-compose.listmonk.yml` for a small standalone Coolify service, `infra/listmonk.env.template` for non-secret examples, and document routing and operations in `docs/staging.md` and `docs/operations.md`.

- [ ] Pin a stable listmonk image. `v6.2.0` is the stable baseline reviewed for this plan. Confirm the stable patch and pin the digest during implementation. Run separate staging and production databases, network access, SMTP credentials, and list IDs. Give listmonk its own database owner, private database access, and a restorable backup. Validate the Compose file with `docker compose --env-file infra/listmonk.env.template -f infra/docker-compose.listmonk.yml config --quiet`.
- [ ] Use a staff-only route for listmonk administration. Expose its built-in confirmation, subscription preferences, unsubscribe, and required static assets on the public mail hostname. Keep `/api/public/subscription` reachable only from the internal Medusa path, despite its upstream name. Keep admin and other API paths private, and verify paths against the pinned version. Avoid logging or caching requests containing subscriber URL tokens.
- [ ] Use two sender identities, for example `orders@guiruimatcha.com` for service mail and `updates@guiruimatcha.com` for campaigns, with Reply-To pointed at the existing support or cafés inbox as appropriate. Give Medusa and listmonk independent SMTP credentials and enforce TLS. Separate credentials and sender addresses make troubleshooting easier; direct delivery still shares the server’s sending IP reputation.
- [ ] Use a capture-only SMTP sink for automated checks. For staging inbox tests, use a separate Stalwart credential or delivery policy restricted to named test addresses, including the configured staging wholesale staff recipient. Verify SPF, DKIM, DMARC alignment, outbound connectivity, and reverse DNS before promoting either sender. Verify that the existing Stalwart mailbox and inbound routing still work.
- [ ] Create one double-opt-in newsletter list per environment. Use listmonk’s stock public pages and disable open, click, and opt-in IP tracking. Enable one-click unsubscribe where supported by the pinned version and verify the headers and link on an actual test campaign. Set up a dedicated campaign bounce mailbox over POP3 with TLS. Verify the SMTP envelope returns bounces to it, and that hard bounces suppress further campaign sends. Keep that mailbox separate from support.

References for this step include [listmonk installation](https://listmonk.app/docs/installation/), [listmonk routes and SMTP settings](https://listmonk.app/docs/configuration/), [bounce handling](https://listmonk.app/docs/bounces/), and [Stalwart SMTP](https://www.stalw.art/docs/mta/).

### 2. Deliver wholesale application emails first

Change `apps/backend/medusa-config.ts`, `apps/backend/.env.template`, `infra/docker-compose.staging.yml`, `infra/docker-compose.prod.yml`, and `apps/backend/src/subscribers/wholesale-{application-submitted,company-approved,company-rejected}.ts`. Add the transport and provider in `apps/backend/src/modules/notification-smtp/`, with first-party templates under `apps/backend/src/email/`. Cover subscriber behavior in `apps/backend/src/subscribers/__tests__/service-email.unit.spec.ts` and the delivery path in `apps/backend/integration-tests/http/service-email.spec.ts`.

- [ ] Register one Medusa `email` provider using configurable TLS SMTP. Preserve the existing `feed` provider. Load the SMTP settings from Coolify and `.env.template`; reject incomplete enabled configurations. Verify staging can exercise the same provider against the capture sink and the allowlisted Stalwart sender.
- [ ] Replace the wholesale application subscribers’ delivery calls. Keep the event names, company and applicant lookup, application state, and review actions. Use `loadCompanyWithApplicant` and the existing regional account and admin link conventions. Create distinct message identifiers for the applicant receipt and staff notice. Key approval and rejection on a stable decision occurrence so re-delivery deduplicates and a genuinely new decision can still notify. Include only operational details required for each recipient.
- [ ] Have application subscribers enqueue a dedicated email event on the existing Medusa Redis event bus with bounded retry, such as four attempts with exponential backoff starting at 30 seconds. Queue resource references instead of rendered email bodies. In the delivery subscriber, use the same per-message key for the distributed lock and `createNotifications.idempotency_key`. The installed Notification Module retries recorded failures and skips existing pending or successful keys; document how staff reconcile a stale pending record against Stalwart logs before replay.
- [ ] Treat a known transient failure before SMTP accepts a message as retryable. Stop on permanent recipient errors. For an ambiguous disconnect after submission, correlate the stable message ID with the Stalwart queue before replaying. SMTP acceptance is a handoff, so track later bounces separately. Use per-template and resource IDs in logs. Send exhaustion or stale-pending alerts to the existing operational logging path. Preserve the actual application result when a downstream email fails.
- [ ] Verify a new pending application produces one buyer receipt and one staff notice, repeat delivery of the event produces no extra messages in the normal retry case, and approval and rejection each send the appropriate email to separate test applicants. Inject SMTP failure, then verify a retry succeeds without changing application state. Confirm the applicant account link and staff review link resolve in staging.

The installed `@medusajs/notification` package’s `AGENTS.md` documents the idempotency behavior and concurrent-call caveat. [Medusa Notification Module](https://docs.medusajs.com/resources/architectural-modules/notification)

### 3. Move retail and wholesale service mail onto the same provider

Reuse `apps/backend/src/utils/lifecycle-payloads.ts` and the existing subscriber lookups under `apps/backend/src/subscribers/`. Update the service-message portions of `klaviyo-order-placed.ts`, `klaviyo-order-canceled.ts`, `klaviyo-shipment-created.ts`, `klaviyo-return-requested.ts`, `klaviyo-return-received.ts`, `klaviyo-payment-refunded.ts`, `klaviyo-exchange-created.ts`, `klaviyo-claim-created.ts`, `klaviyo-order-help.ts`, `klaviyo-password-reset.ts`, and `klaviyo-wholesale-order-placed.ts`. Audit `standing-order-notices.ts`, `flight-credit.ts`, `klaviyo-review-events.ts`, and `klaviyo-delivery-created.ts` in the same pass before the cleanup in step 5.

- [ ] Implement retail receipts, shipment and tracking, cancellation, returns and refunds, exchanges and reships, help-request acknowledgment, and retail and wholesale customer password resets. Cover orders and standing-order notices on the wholesale channel where enabled. Audit Stripe and Reorder’s renewal, cancellation, and failed-payment notices and name one sender for each notification to avoid duplicate service mail. Preserve existing wholesale and retail channel filters, including the restriction on Flight credits.
- [ ] Reuse order, fulfillment, refund, return, and claim identifiers for dedupe. Use fulfillment ID for split shipments and refund ID for partial refunds. Keep locale, tracking, guest checkout, and signed review/help link semantics where the template uses those links. Preserve the earned Flight credit in the receipt when it applies. Read sensitive details from Medusa at render time and keep them out of provider logs, queued job payloads, and stored notification template data.
- [ ] Keep password-reset links on the correct retail or wholesale host. Use the shared SMTP transport on the existing reset subscriber for this short-lived message, where the token is already present in the auth event. Keep a short-lived hashed dedupe marker and bounded retry within the token’s lifetime; keep raw tokens and reset links out of notification records, secondary queue payloads, and logs. A subsequent fresh reset request remains available if the first send fails.
- [ ] Run the existing payload, channel-guard, and standing-order unit tests plus the new service-email regression suite. In staging, verify one email per intended recipient for a guest retail order, a split shipment or partial refund fixture, separate retail and wholesale reset requests, and a wholesale order. Verify the order and review workflows complete when SMTP is transiently unavailable.

Use [Guirui’s lifecycle plan](../../post-purchase-lifecycle.md) as copy and behavior reference. Move service emails first. Product-reporting metrics and unlaunched promotional recipes have no replacement event at launch. Review solicitation, replenishment, and win-back can be scheduled later in Medusa, using listmonk’s confirmed membership and bounce status immediately before any marketing send.

### 4. Connect the existing newsletter and inquiry forms

Change `apps/backend/src/api/store/newsletter/{route,validators}.ts`, `apps/backend/src/api/middlewares.ts`, `apps/storefront/src/lib/data/marketing.ts`, and `apps/storefront/src/modules/marketing/components/newsletter-form.tsx`. Add `apps/backend/src/workflows/subscribe-to-newsletter.ts` and `apps/backend/src/utils/listmonk.ts`. Add `apps/backend/integration-tests/http/newsletter.spec.ts`.

- [ ] Configure only the internal listmonk URL and the single server-selected newsletter list UUID in Medusa. Use the pinned release’s native subscription endpoint so listmonk owns confirmation and resubscribe semantics. The backend forwards the validated email and configured list UUID. Keep arbitrary `prop_*` fields, quiz responses, order history, and inquiry contents out of listmonk. Retain confirmed list status and confirmation timestamp where available, and retain versioned opt-in copy in source control.

```http
POST /api/public/subscription
Content-Type: application/json

{"email":"newsletter-test@example.com","list_uuids":["<environment-newsletter-list-uuid>"]}
```

- [ ] Add signup rate limiting and per-address cooldown. On listmonk success, respond with `202 { "accepted": true }` and use neutral confirmation copy such as “If confirmation is needed, check your inbox for a link.” Return a retryable error when the service is unavailable; avoid echoing its upstream errors or a subscriber’s suppression status. Keep confirmed subscribers confirmed on repeat submission. A new consent attempt after unsubscribe must go through double opt-in again; hard-bounce and complaint blocklists continue to apply.
- [ ] Verify footer and journal signup, mobile keyboard submission, duplicate form submits, explicit confirmation, unsubscribe and reconfirmation, bounces, and an upstream timeout or misconfiguration. A pending signup must be absent from campaign recipients. Network retries must preserve the existing membership state. Check that the same email remains suppressed after a hard bounce and that the public hostname cannot reach the admin, private APIs, or subscription API.
- [ ] Resolve the café and partnerships inquiry dependencies before deleting the Klaviyo signup workflow. If the partnerships branch lands first, switch its server-side delivery as part of this rollout. If this integration lands first, point the partnerships branch at the shared inquiry delivery and newsletter signup functions. Trace live storefront call sites and redirect any retained `/store/cafe-inquiry` usage to a Medusa/Stalwart staff notice. Coordinate the in-progress `/store/partnership-inquiry` changes with [LEON-474](https://linear.app/leon-personal/issue/LEON-474/marketing-partnerships-page-with-inquiry-form-on-guiruimatchacom). Inquiry receipt and staff notification remain independent of the optional newsletter checkbox. An explicit opt-in uses the same newsletter flow; inquiry details stay in Guirui’s systems. Verify the staff email arrives even if listmonk is down.

API behavior was checked against [listmonk v6.2.0 subscription source](https://github.com/knadh/listmonk/blob/v6.2.0/cmd/public.go) and [subscriber API docs](https://listmonk.app/docs/apis/subscribers/). Keep campaign composition in listmonk. The existing listmonk API can create drafts if API-based operation becomes preferable.

### 5. Remove unused Klaviyo paths and roll out

Review `apps/backend/src/utils/klaviyo.ts`, `apps/backend/src/workflows/klaviyo-signup.ts`, `apps/storefront/src/lib/klaviyo.ts`, `apps/storefront/src/app/layout.tsx`, its tracking call sites, `apps/backend/.env.template`, `infra/docker-compose.{staging,prod}.yml`, `.github/workflows/ci.yml`, `docs/staging.md`, and `docs/operations.md`. Search for any additional references rather than clearing only the original wholesale callers.

- [ ] Remove dormant Klaviyo event dispatch, the browser script and wrappers, and unused build/runtime settings once each live call site is mapped. Adjust email and privacy copy only where provider-specific wording or consent language is inaccurate. Retain order, review, and support behavior that does not depend on Klaviyo.
- [ ] Run `pnpm --dir apps/backend run lint`, `pnpm --dir apps/backend run typecheck`, `pnpm --dir apps/backend run test:unit`, and `pnpm --dir apps/backend run test:integration:http -- service-email newsletter`, plus both storefront typechecks. Use the existing CI staging deployment and smoke checks. Verify staging using actual inboxes at Gmail, Outlook, and iCloud, check replies and mail headers, and record message IDs without message bodies or tokens.
- [ ] Promote the verified build from staging through the existing release flow. Run controlled production smoke checks for receipt and approval/rejection, newsletter signup through confirmation and unsubscribe, and retail password-reset and order-mail paths using authorized test data. Verify that disabling campaign sends or pausing the email worker leaves existing records and unsubscribe preferences intact. Preserve those records and the mail queues on rollback; reconcile ambiguous sends before replaying.
- [ ] Link CI and staging evidence in LEON-475 and close LEON-472 after the wholesale delivery checks pass. Keep any follow-up automation work separate. Implementation, DNS/routing, and inbox validation are pending until this plan is executed.
