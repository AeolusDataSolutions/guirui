# Medusa 2.23.1 Upgrade Checks

Runbook tracking verification results for the Medusa 2.21.2 to 2.23.1 upgrade (`docs/superpowers/plans/2026-11-26-wholesale-phase-1a-medusa-upgrade.md`).

## Decision Gate (Task 3)

**Result: GO.** All custom admin pages and all `@reorderjs/reorder` (1.1.1) subscriptions-plugin pages render and operate cleanly under Medusa 2.23.1 (React 19.3, Tailwind 4, Vite 8) and BullMQ 6 / Redis. No edits were needed to `apps/backend/src/admin/routes/reviews/page.tsx` or `apps/backend/src/admin/widgets/order-feedback.tsx`, and no plugin fork or patch is needed.

## Local Stack and BullMQ 6 Check (Task 3, Step 1)

- **Environment:** Throwaway PostgreSQL database `guirui_admin_check` on `localhost:5434` and Redis on `localhost:6380` (`pnpm infra:up`), checked on commit `2c7ee22` (2026-11-26).
- **Migrations and Seed:**
  - `medusa db:migrate` completed cleanly across core modules, `productReview`, and all `@reorderjs/reorder` modules (`activityLog`, `subscriptionAnalytics`, `cancellation`, `dunning`, `planOffer`, `renewal`, `subscriptionSettings`, `subscription`).
  - `pnpm run seed` (`seed-guirui-matcha.ts`) completed: 8 products, 14 SKUs, 2 bundle kits, `TRIO` promotion.
  - `medusa user` created local admin `admin@dtc-store.local`.
- **Server Startup and Redis / BullMQ 6:**
  - `pnpm run dev` connected cleanly to `event-bus-redis` and `workflow-engine-redis` (including PubSub) and logged `Server is ready on port: 9000` (1573 ms) with zero BullMQ or ioredis errors.
  - Note on initial startup: 3 transient `Search index "product" has no active version yet` subscriber warnings logged right after startup before `[Search] Making "product" version 1 active` finished; subsequent `product-variant.updated` events synced cleanly (`10 documents`).
- **Scheduled Jobs (`*/5 * * * *`):**
  - At `15:45:00 MST` (`22:45:00Z`), BullMQ 6 executed both `@reorderjs/reorder` scheduled jobs without error:
    - `process-dunning-retries`: `dunning.job` started and completed (`duration_ms: 3`, `scanned_count: 0`, `failure_count: 0`).
    - `process-renewal-cycles`: `renewal.job` started and completed (`duration_ms: 3`, `scanned_count: 0`, `failure_count: 0`).

## Local Admin UI Checks (Task 3, Steps 2-3)

Checked in headless Chromium (Playwright 1.61.0) at `1440x900` against `http://localhost:9000/app`.

### Sample Data Seeded in `guirui_admin_check`

- Retail Order `#1` (`order_01M8D0EWN05DCQA20TSDMQTJ89`, fulfilled and shipped) with a submitted product review (`prev_01M8D0F6QASQS2SQ08SY36R74X`, `pending`).
- Subscription plan offer (`01M8D0EWTHDDE0HRARRNEBBSEY`, "Monthly Ceremonial Matcha Refill", 10% off monthly on `02 Dew`).
- Test subscription `SUB-2` (`01M8D0FDXVEMB0YPBTARH42N83`, initial order `#2` `order_01M8D0FDVM275XQNSKATBB7VG7`, scheduled renewal `01M8D0FDYA1749Z312V6Z6KSYE`) created via `/store/carts/:id/sync-subscription-pricing` and `/store/carts/:id/subscribe` using `pp_system_default`.

### Custom Admin Pages

| Page / Widget | Route | Status | Notes |
| --- | --- | --- | --- |
| Reviews list and moderation drawer | `/app/reviews` | PASS | Table rendered with `02 Dew` review (`Showing 1-1 of 1`, badges, filter, pagination); clicking the row opened the moderation `Drawer`. Zero console, page, or HTTP errors. |
| Order feedback widget (on Order `#1` and `#2`) | `/app/orders/:id` | PASS | Both `Reviews for this order` and `Help requests` containers rendered cleanly alongside `@reorderjs/reorder`'s `Subscription` widget (`One-time order` on `#1`, `SUB-2` on `#2`). Core Medusa `OrderSummarySection > CostBreakdown > Cost` emitted a non-fatal React 19 `<div>` inside `<p>` warning, and seeded `http://localhost:8000/...` thumbnails returned `ERR_CONNECTION_REFUSED` because the storefront was not running. Neither affects `order-feedback.tsx`. |

### Subscriptions Plugin (`@reorderjs/reorder` 1.1.1) Pages

| Page | Route | Status | Notes |
| --- | --- | --- | --- |
| Subscriptions list | `/app/subscriptions` | PASS | Rendered table with `SUB-2` (`Active`, `Every month`, `10% off`, `Dec 26, 2026`). Zero console, page, or HTTP errors. |
| Subscription detail | `/app/subscriptions/:id` | PASS | Rendered `SUB-2` metadata, shipping address, payment method, customer, product, and initial order `#2` link. Zero console, page, or HTTP errors. |
| Plans & Offers | `/app/subscriptions/plans-offers` | PASS | Rendered table with `Monthly Ceremonial Matcha Refill` (`Enabled`, `Every month`, `Product`). Zero console, page, or HTTP errors. |
| Renewals list | `/app/subscriptions/renewals` | PASS | Default date filter (`Scheduled to: 2026-12-26 12:00 AM`) rendered empty state cleanly (`SUB-2`'s `2:44 PM` renewal fell past midnight); clicking `Clear all` rendered `SUB-2`'s scheduled renewal cycle row (`Scheduled`, `Not required`). Zero console, page, or HTTP errors. |
| Renewal detail | `/app/subscriptions/renewals/:id` | PASS | Checked `01M8D0FDYA1749Z312V6Z6KSYE`; all cards rendered cleanly with zero page or HTTP errors. Non-fatal React 19 `<p>`-contains-`<div>` console warning on `<DetailRow label="Status">` wrapping `<StatusBadge>`. |
| Dunning | `/app/subscriptions/dunning` | PASS (checked empty) | Filters and empty state ("No matching dunning cases") rendered cleanly; no dunning records exist in the throwaway DB. Zero console, page, or HTTP errors. |
| Cancellation & Retention | `/app/subscriptions/cancellations` | PASS (checked empty) | Filters and empty state ("No cancellation cases") rendered cleanly; no cancellation records exist in the throwaway DB. Zero console, page, or HTTP errors. |
| Analytics | `/app/subscriptions/analytics` | PASS | Additional plugin page check; KPI cards (`Active Subscriptions: 1`), filters, and Trend overview rendered cleanly. Zero console, page, or HTTP errors. |
| Activity Log | `/app/subscriptions/activity-log` | PASS | Additional plugin page check; table rendered `SUB-2` `Subscription Created` event. Zero console, page, or HTTP errors. |
| Subscription Settings | `/app/settings/subscription-settings` | PASS | Additional plugin page check; Trial, Dunning, and Renewals default settings rendered cleanly. Zero console, page, or HTTP errors. |

## Staging Rollout (Task 4)

Date: 2026-11-26. Staging diverges from `main`, so the three phase 1a commits were cherry-picked onto `origin/staging` (as `22bafe8`, `2176df6`, `df05eba`) and pushed as a fast-forward (`4591843..df05eba`).

- **Cherry-pick conflict:** `apps/storefront/package.json` and `pnpm-lock.yaml`. Staging has storefront testing-library devDependencies that `main` lacks. Resolved by keeping them, setting `@medusajs/types` to `2.23.1`, and regenerating the lockfile with `pnpm install` (never hand-merged). A frozen install then succeeded and the reorder patch still applied.
- **Pre-push checks on the staging tree:** lint, typecheck, backend unit tests (739 passed), HTTP integration tests (4 passed), storefront tests, deploy and smoke-test script tests, backend and storefront builds: all PASS.
- **CI run 45913715810:** Lint, Typecheck & Build; Migrations, Catalog & Smoke Test; Deploy to Staging: all success.
- **Containers (Task 4, step 2):** staging backend, worker and storefront all run image tag `df05eba`, healthy. No BullMQ, ioredis or error lines in the worker log.
- **Retail regression (Task 4, steps 3 and 4), checked by the owner on `staging.guiruimatcha.com`:** all PASS. This covered single-tin card checkout, the Ritual Starter bundle, subscription signup, search, fr-CA copy, returns, a review submission, a draft order, and a forced subscription renewal producing exactly one order and one charge.

## Production Rollout (Task 4)

Date: 2026-11-27. Verified on the host over Tailscale (`root@100.108.164.107`) at about 15:15 UTC.

- **The merge was the deploy.** Pushing merge commit `02298d2` (PR #36) to `main` ran CI `deploy-production` automatically (run 45918981554). The GitHub `production` environment has no required reviewers, so on this repo merging to `main` is a production deploy. Take backups **before merging**, not before a separate deploy step.
- **Backups.** A production Postgres dump was taken one minute before the merge: `backups/dtc_prod_20261126_174906.sql.gz` (local, gitignored; `gzip -t` OK). No pre-deploy Redis `BGSAVE` is on record, and `dump.rdb` has been rewritten since, so the Redis state from before BullMQ 6 can't be restored. A post-upgrade dump was taken at 15:15 UTC: `backups/dtc_prod_20261127_081529.sql.gz` (173 tables; `gzip -t` OK).
- **CI said "failed", but the deploy succeeded.** Coolify deployment `sb8523o8rvhm4vpmpwibappw` was marked `failed` after about 17 minutes. The host shows that Coolify itself restarted at 01:09:33 UTC on `coollabsio/coolify:4.7.9` while the app containers were coming up (they were created at 01:08:02). That restart most likely broke the deployment record. The CI "recent container logs" step also failed on a jq parse error, so the CI log doesn't show this.
- **Containers.** Backend, worker and storefront all run image `02298d2` (Medusa 2.23.1), healthy for about 14 hours. Postgres 16 and Redis 7 are healthy. The migrator exited `0` at 01:08:57 UTC, ending with "Migration scripts completed" (including 2.23's `backfill-refund-status`, which marked 0 refunds).
- **Logs.** No error, BullMQ, ioredis, unhandled or fatal lines in backend or worker logs over the last 15 hours.
- **Smoke test (`SMOKE_MODE=readonly`).** /health OK, US and Canada regions exist, 10 published products, and storefront `/us` returns 200. All PASS.
- **Checkout and refund (owner's call: on staging instead of production).** On 2026-11-27 at 15:25 UTC, with Stripe in **test mode** (`sk_test_`), one order was placed through the store API on `staging-api.guiruimatcha.com`: one 06 Ember 30g tin ($20) plus Standard Ground Shipping, total $25 USD, `order_01M8ESRCZH06191BTJ1419X3RN` (display #6). The PaymentIntent `pi_3UgR1IIU14oOngge2EL3e4lj` was confirmed with `pm_card_visa` and succeeded. The payment was captured, then refunded in full ($25) through the admin API. The order now shows `payment_status: refunded`, and Stripe shows the charge `refunded: true` (2500 cents). The worker processed `order.placed` (3 subscribers) and `payment.refunded` (2 subscribers), and the US sales tax subscriber logged "reversed tax for 1 refund(s)". A temporary QA admin (`qa-phase1a@guiruimatcha.test`, random password never printed) was used for the refund, then soft-deleted with its login removed. Script: run inside the staging backend container; the secrets never left it.
- **Phase 1a is complete.**
