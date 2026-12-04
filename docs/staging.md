# Staging environment

Staging is a complete, separate copy of the store: its own database, Redis,
backend, worker, storefront and domains, running beside production on the
same Coolify server. It is built from the `staging` branch and redeployed
automatically after the tests pass on every push to that branch.

## One-time setup (about 15 minutes)

An agent with Cloudflare, Coolify and GitHub CLI access can follow the step-by-step runbook in [runbooks/staging-setup-local-agent.md](runbooks/staging-setup-local-agent.md).

### 1. DNS (Cloudflare)

Proxied A records in the `guiruimatcha.com` zone, like the production ones:

| Type | Name | Target | Proxy | Status |
| --- | --- | --- | --- | --- |
| A | `staging` | `51.81.203.43` | Proxied | Done |
| A | `staging-api` | `51.81.203.43` | Proxied | Done |
| A | `wholesale` | `51.81.203.43` | Proxied | Done |
| A | `staging-wholesale` | `51.81.203.43` | Proxied | Done |

Use single-level names like these (`staging-api`, `staging-wholesale`, not
`api.staging`): Cloudflare's free certificate only covers one level below the
domain. `wholesale` and `staging-wholesale` were created ahead of the wholesale
portal rollout.

### 2. Coolify resource

1. In the same Coolify project, add a new **Docker Compose** resource from this
   GitHub repository, branch **`staging`**, compose file
   `infra/docker-compose.staging.yml`.
2. Paste the variables from `infra/.env.staging.example` into its environment
   and replace every `change_me`:
   - new `POSTGRES_PASSWORD`, `JWT_SECRET` and `COOKIE_SECRET`
     (`openssl rand -hex 32`); never reuse production values;
   - `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`: any new value starting with `pk_`,
     for example `echo "pk_$(openssl rand -hex 32)"`;
   - `WHOLESALE_PUBLISHABLE_KEY`: a second, distinct value starting with `pk_`
     for the Wholesale sales channel (registered by the migrator);
     The wholesale image reads this name and `WHOLESALE_URL` at build time. Don't
     rename them to the `NEXT_PUBLIC_` names: the storefront uses those, Coolify
     passes one shared set of build args, and wholesale would be built as retail;
   - Stripe **test** keys;
   - optional `WHOLESALE_NOTIFY_EMAIL` (defaults to `cafes@guiruimatcha.com`),
     `FAIRE_DIRECT_URL` and `NEXT_PUBLIC_FAIRE_DIRECT_URL` (US shop), plus `NEXT_PUBLIC_FAIRE_DIRECT_URL_CA` for a Canadian one (build-time for the
     wholesale app).
   The staging compose file gives every service, container, network, volume
   and router its own staging name, so nothing collides with production on
   the shared server. S3 is disabled in that file. Email is off by default and staging uses its own recipient restriction and newsletter instance when enabled. See the [email delivery runbook](runbooks/email-delivery.md).
3. Copy the resource's UUID (from its URL or settings page).

You do not need to create an admin user or a publishable key: the first
deploy creates the database, registers the publishable key from the
environment and loads the catalog. To log in to the staging admin
(`https://staging-api.guiruimatcha.com/app`), create a user once from the
resource's terminal: `./node_modules/.bin/medusa user -e you@example.com -p <password>`
in `/app/apps/backend`.

### 3. GitHub

In the repository's **Settings → Secrets and variables → Actions**:

| Kind | Name | Value |
| --- | --- | --- |
| Secret | `STAGING_COOLIFY_APP_UUID` | UUID from step 2.3 |
| Variable | `STAGING_PUBLISHABLE_KEY` | the same `pk_...` as `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` |
| Variable | `STAGING_WHOLESALE_PUBLISHABLE_KEY` | the same `pk_...` as `WHOLESALE_PUBLISHABLE_KEY` |
| Secret | `STAGING_CF_ACCESS_CLIENT_ID` | Cloudflare Access service token ID (see [Access control](#access-control)) |
| Secret | `STAGING_CF_ACCESS_CLIENT_SECRET` | Cloudflare Access service token secret |

`COOLIFY_URL` and `COOLIFY_TOKEN` are shared with production. If staging uses
other domains, also set the variables `STAGING_BACKEND_URL`,
`STAGING_STOREFRONT_URL` and `STAGING_WHOLESALE_URL`.

Then push (or merge a PR) to `staging`. The **Deploy to Staging** job deploys
and smoke-tests it.

## What makes staging different

- The storefront is built with `DEPLOY_ENV=staging`: it shows a "Staging · test
  payments only" banner and tells search engines not to index it.
- Payments use Stripe test mode. S3 is off and email sending is opt-in on staging.
- The smoke test after each staging deploy creates a test cart (never an
  order) to check the catalog, the third-tin promotion and free shipping.
  Production only gets read-only checks.

## Access control

Staging is private behind Cloudflare Access. The storefront
(`staging.guiruimatcha.com`), the wholesale portal
(`staging-wholesale.guiruimatcha.com`) and the staging admin
(`staging-api.guiruimatcha.com/app`, `/admin` and `/auth/user`) are one Access
application, so one sign-in covers all of them.

To sign in, open any of those URLs. Cloudflare shows a login page: enter your
email and it sends a one-time PIN. Only emails on the allow list get one. The
session lasts 30 days, then you sign in again.

The rest of `staging-api` stays open, as it is today: `/hooks` (Stripe
webhooks), `/health`, `/store`, `/auth/customer` and the other non-admin API
paths. Stripe cannot sign in, and the storefront and wholesale sites call the
store API from the browser, so putting Access in front of it would break both.
The backend still protects these paths with publishable keys, customer auth and
webhook signatures. The admin UI and admin API are the part that needs the
sign-in.

Because Cloudflare is only a proxy, someone who found the server's IP could skip
it. Traefik therefore checks the Access token itself on every protected
router. See [infra/traefik/README.md](../infra/traefik/README.md) for the
Traefik middleware and the verifier container.

### CI smoke test

The staging smoke test cannot type a PIN, so it uses an Access service token.
The token ID and secret are in the GitHub secrets
`STAGING_CF_ACCESS_CLIENT_ID` and `STAGING_CF_ACCESS_CLIENT_SECRET`. The smoke
test sends them as `CF-Access-Client-Id` and `CF-Access-Client-Secret` on the
storefront and wholesale page requests only, never to the backend API. The
token's secret is written to `~/.guirui-staging-access-token` when the Access
setup runs. The repository owner adds the secrets from that file:

```bash
set -a; . ~/.guirui-staging-access-token; set +a
gh secret set STAGING_CF_ACCESS_CLIENT_ID --repo AeolusDataSolutions/guirui --body "$CF_ACCESS_CLIENT_ID"
gh secret set STAGING_CF_ACCESS_CLIENT_SECRET --repo AeolusDataSolutions/guirui --body "$CF_ACCESS_CLIENT_SECRET"
```

The old `STAGING_BASIC_AUTH_USER` and `STAGING_BASIC_AUTH_PASSWORD` secrets are
no longer used and can be deleted once the new ones are set.

### Add or remove a person

Re-run `infra/cloudflare/staging-access.mjs --apply` with the full list of
allowed emails in `STAGING_ACCESS_EMAILS`, for example
`STAGING_ACCESS_EMAILS=a@example.com,b@example.com`. The list replaces the old
one, so someone left out loses access, though an existing session lasts until it
expires or is revoked in the Cloudflare Zero Trust dashboard.

## Stripe Tax in staging

US sales tax from Stripe Tax is off by default. To try it on staging:

1. In the Stripe Dashboard, switch to **test mode** and activate Stripe Tax.
2. Set the head office address to the shipping origin (the LA warehouse).
3. Add a California registration, still in test mode.
4. In the Coolify resource, set `STRIPE_TAX_ENABLED=true` and redeploy. It needs
   the Stripe test key that is already there.
5. Once, in the backend container terminal, point the US tax region at Stripe:
   `cd /app/apps/backend && ./node_modules/.bin/medusa exec ./src/scripts/enable-us-sales-tax.ts`
6. Add something to a staging cart with a California address and check the tax line.

Steps 1 to 3 were done for the staging test account on 2026-11-25 with a
placeholder head office (123 Test St, Los Angeles, CA 90012), tax behaviour
"exclusive" and a California state sales tax registration. Replace the
placeholder with the real warehouse address once it exists. The production
Stripe account needs its own head office and registrations.

Do steps 4 and 5 back to back. Between them, a US order placed on staging is
recorded in Stripe with tax that Medusa did not collect (only a mismatch
warning is logged).

To roll back, run the revert **first**, then remove the flag:

1. In the terminal, run the same command with `US_SALES_TAX_REVERT=true` in
   front. It works whether the flag is on or off, and it restores the built-in
   provider on the US tax region.
2. Remove `STRIPE_TAX_ENABLED` and redeploy.

Do not remove the flag first. Without it the Stripe provider is no longer
registered, and a US region still pointing at it fails every cart update.
Once the flag is gone, refunds of orders already recorded in Stripe are no
longer reversed automatically: reverse them in the Stripe Dashboard, or keep
the flag on until refunds stop.

Paid orders are recorded in Stripe as tax transactions, and refunds reverse
them, including the refunds a cancel of a paid order creates. How it works and
what it does not cover yet is in `apps/backend/src/modules/us-sales-tax/README.md`.

## Resource use

Staging roughly doubles the stack's memory reservations (about 3.3 GB of
limits). The server has about 5 GB of headroom, so both fit; if memory gets
tight, stop the staging resource in Coolify when it is not in use.

### Host disk guard

Production, staging and other apps share one 96 GB disk, and every staging
deploy leaves a few GB of old image tags and about 10 GB of BuildKit cache.
`infra/host/docker-disk-guard.sh` cleans up after staging. A systemd timer runs
it every 30 minutes, and it does nothing while disk usage is below 80%.

Above that it prunes unused BuildKit cache, removes old tags of the four staging
image repositories (`pt16wtgonercv2xsocq4hbz0_staging-*`) except the newest 2
per repository and any tag a container uses, and prunes dangling (untagged,
unused) images, which is host-wide. It never touches volumes, networks,
containers, or the tagged images of production or other apps, and it refuses to
start if its prefix list could match production.
Override the defaults with `THRESHOLD_PCT`, `KEEP_TAGS` and `IMAGE_PREFIXES`.

Install it once on the host (deploys do not do this), as root:

```bash
install -m 755 infra/host/docker-disk-guard.sh /usr/local/sbin/docker-disk-guard.sh
cp infra/host/docker-disk-guard.service infra/host/docker-disk-guard.timer /etc/systemd/system/
systemctl daemon-reload && systemctl enable --now docker-disk-guard.timer
```

By default the script is a dry run that prints what it would do. Run
`docker-disk-guard.sh` to preview and `docker-disk-guard.sh --apply --force` to
clean up now, whatever the usage. The timer runs it with `--apply`. Read its log
with `journalctl -u docker-disk-guard.service`.

## Wholesale portal rollout

Manual rollout checklist for phase 1b (staging first, then production). Phase 1a
must already be live in the target environment, and nothing is pushed, merged,
or deployed without the owner's go-ahead.

### Pre-flight

- [ ] Run local checks and confirm all pass: `pnpm lint && pnpm typecheck`,
  `cd apps/backend && pnpm run test:unit && pnpm run test:integration:http`,
  `pnpm --filter @dtc/wholesale test`, `pnpm --filter @dtc/storefront test`,
  and `node --test scripts/tests/smoke-test.test.mjs`.
- [ ] Open the PR to `main` and wait for CI (`validate` and `e2e`, including
  the "Migrate again (must be a no-op)" step) to pass.

### Owner prerequisites

- [x] Cloudflare DNS: proxied, single-level A records `wholesale` and
  `staging-wholesale` -> `51.81.203.43` (done 2026-11-27).
- [ ] Generate two new publishable key values (`echo "pk_$(openssl rand -hex 32)"`),
  one for staging and one for production.
- [ ] Coolify, staging resource: set `WHOLESALE_PUBLISHABLE_KEY`,
  `FAIRE_DIRECT_URL` and `NEXT_PUBLIC_FAIRE_DIRECT_URL`,
  `WHOLESALE_NOTIFY_EMAIL` (leave unset to use `cafes@guiruimatcha.com`), and
  Stripe test keys (including `NEXT_PUBLIC_STRIPE_KEY`). If `STORE_CORS` or
  `AUTH_CORS` is set explicitly, add `https://staging-wholesale.guiruimatcha.com`.
- [ ] Coolify, production resource: set the production `WHOLESALE_PUBLISHABLE_KEY`,
  `FAIRE_DIRECT_URL` and `NEXT_PUBLIC_FAIRE_DIRECT_URL`,
  `WHOLESALE_NOTIFY_EMAIL` (leave unset to use `cafes@guiruimatcha.com`), and
  live Stripe keys (including `NEXT_PUBLIC_STRIPE_KEY`). If `STORE_CORS` or
  `AUTH_CORS` is set explicitly, add `https://wholesale.guiruimatcha.com`. Keep
  ACH and PAD disabled in the Stripe Dashboard until phase 2.
- [ ] GitHub: set variables `STAGING_WHOLESALE_PUBLISHABLE_KEY` and (optionally)
  `STAGING_WHOLESALE_URL`, and secret `WHOLESALE_PUBLISHABLE_KEY`.
- [ ] Traefik: re-run `infra/traefik/apply-guirui-security.sh` on the Coolify
  host so the new routers and redirect rule are installed.

### Staging deploy

- [ ] Land the phase 1b integration on `staging` without force-pushing, and let
  **Deploy to Staging** run.
- [ ] Confirm the staging migrator logs `release-2026-12-01-wholesale-setup` and
  the staging smoke test passes, including the wholesale checks.

### Staging checks

- [ ] Confirm unauthenticated requests to `https://staging-wholesale.guiruimatcha.com/`
  redirect to the Cloudflare Access login, and HTTP requests redirect to HTTPS.
  Confirm a request with the Access service token headers to `/us` returns
  `200` with the security headers and CSP. Run the full
  `infra/verify-security.sh` check after the production wholesale host is live
  because the script checks both environments.
- [ ] Create a hand-made test product in the Wholesale channel in the staging
  admin (MSRP 100, a price on the "Wholesale prices" list, shipping profile
  set), and make sure the wholesale region has a shipping option.
- [ ] Apply on `https://staging-wholesale.guiruimatcha.com` as a new applicant,
  confirm the "application received" state, and check the backend log for the
  email events and captured messages when the staging sender is enabled.
- [ ] Confirm the approval and checkout flow: the pending account sees
  "Application under review" and cannot add to cart. Approve in the staging
  admin, confirm the buyer sees only the wholesale price and can check
  out with `4242 4242 4242 4242`, confirm the order shows paid and fulfilling
  is allowed, then sign out and back in to confirm no stale prices remain.
- [ ] Apply using an existing retail account email and confirm no second
  customer is created and the retail site still shows retail prices for that
  customer.
- [ ] Suspend the company, confirm the catalog is closed and cart completion is
  blocked, then reinstate it.
- [ ] Retail regression: verify a card checkout on staging retail still works
  and emits its normal events, and searching staging retail for the test
  wholesale product returns nothing.
- [ ] Confirm `/cafes`, the Cafés menu link and the three mega-menu links open
  `staging-wholesale`, and `/us/cafes/samples` shows the sample form (staging builds set `NEXT_PUBLIC_WHOLESALE_URL`).
- [ ] Reject a second application and confirm the Faire link appears in the
  rejection event.

### Production deploy

Merging to `main` automatically deploys production in this repository (there is no
reviewer gate on the GitHub `production` environment).

- [ ] Wait for the owner's go-ahead before touching `main`.
- [ ] Take a production Postgres backup (`scripts/backup-db.sh prod-remote`) and
  a Redis `BGSAVE` immediately BEFORE merging, because the merge itself is the
  deploy.
- [ ] Merge the PR to `main` and wait for **Deploy to Production** and its
  read-only smoke test to pass.
- [ ] Confirm the production migrator runs `release-2026-12-01-wholesale-setup`
  once (creating the "Wholesale" channel, publishable key matching
  `WHOLESALE_PUBLISHABLE_KEY`, "Wholesale – approved" group, and "Wholesale
  prices" list).

### Production checks

- [ ] Run `infra/verify-security.sh` against production and confirm all pass.
- [ ] Open `https://wholesale.guiruimatcha.com` and `/us/apply` and confirm both
  render.
- [ ] In the production admin, confirm the "Wholesale" channel, the "Wholesale –
  approved" group, an empty "Wholesale prices" list, and that the Companies page
  lists applications.
- [ ] Submit one real application with the owner's email, approve it, confirm the
  approval message in the staging inbox, then suspend and
  reinstate it (or delete it if it was a test).
- [ ] Verify no product is orderable yet (catalog is phase 2) and the store page
  says "Catalog coming soon".

### Owner follow-ups

Non-blocking items after phase 1b is live:

- [ ] Verify the wholesale receipt, staff notice, decision, and order emails with the configured staging sender.
- [ ] Phase 2 seed pricing and terms: 1 kg bag prices in USD are decided
  (01 Mist $115, 02 Dew $149, 03 Grove $195, 04 Ridge $239, 05 Summit $299,
  07 Ember $115; 06 out of stock), with no minimum order and free shipping on
  all wholesale orders. Confirm CAD prices and case sizes for the phase 2 seed.
- [ ] Check Faire's pricing rules before publishing wholesale prices.

## Standing orders rollout

Manual checklist for the standing orders feature (spec:
`docs/superpowers/specs/2026-12-01-standing-orders-design.md`). Run it on staging
only, with Stripe test keys. Nothing here has been run yet: it needs a push to
staging and the owner typing the test cards. Production stays off until the
runbook's pre-launch checklist in `docs/operations.md` is done.

All "today" dates below are in `America/Los_Angeles`. A run is reminded when its
`ship_on` is 2 to 4 days away, charged on `ship_on` minus 1 day, and the job runs
every 15 minutes in the worker container.

### Switch on

- [ ] Deploy the feature to staging (cherry-pick onto `origin/staging`, as above).
- [ ] Coolify, staging resource: set `STANDING_ORDERS_ENABLED=true` on the backend
  and the worker (the `STANDING_ORDERS_PERCENT_OFF` default of 0 stays), and
  `NEXT_PUBLIC_STANDING_ORDERS_ENABLED=true` as a build argument of the wholesale
  app. Redeploy backend, worker and wholesale. Confirm in each backend container:
  `printenv STANDING_ORDERS_ENABLED` prints `true`.
- [ ] Confirm the staging smoke test passes, including
  `/store/standing-orders refuses anonymous wholesale visitors`.

### First order (the owner types the card)

- [ ] As an approved staging buyer, add a wholesale product to the cart, tick
  "Repeat this order", pick a cadence and a ship day, and accept the terms.
- [ ] Pay with Stripe's `4242 4242 4242 4242` (any future expiry, any CVC). The
  owner types it.
- [ ] Confirm the order is placed, the standing order appears under
  Account, Standing orders, and the admin Standing orders page lists it with a
  scheduled run. Verify the `Standing Order Started` message in the capture inbox when staging email is enabled.

### Bring one run forward

Find the run, then pull it close. Replace `<standing_order_id>` with the id from
the admin page (`sord_...`). Use the staging database (`psql` in the postgres
container).

```sql
-- 1. Look at it.
select r.id, r.ship_on, r.status, s.next_ship_on
from standing_order_run r
join standing_order s on s.id = r.standing_order_id
where s.id = '<standing_order_id>' and r.deleted_at is null
order by r.ship_on;

-- 2. Put the shipment 4 days out, so the reminder is due on the next tick.
update standing_order_run
set ship_on = ((now() at time zone 'America/Los_Angeles')::date + 4)::text
where standing_order_id = '<standing_order_id>' and status = 'scheduled';
update standing_order
set next_ship_on = ((now() at time zone 'America/Los_Angeles')::date + 4)::text
where id = '<standing_order_id>';
```

- [ ] Wait for the next quarter-hour tick. The worker log shows
  `[Standing order] Run sorun_...: reminded`, and the run's status is `reminded`
  with a `told_amount`. A run is never charged without this.
- [ ] Move the charge day to today (ship tomorrow):

```sql
update standing_order_run
set ship_on = ((now() at time zone 'America/Los_Angeles')::date + 1)::text
where standing_order_id = '<standing_order_id>' and status = 'reminded';
update standing_order
set next_ship_on = ((now() at time zone 'America/Los_Angeles')::date + 1)::text
where id = '<standing_order_id>';
```

- [ ] Wait for the next tick (up to 15 minutes). The worker log shows the run
  processed, the run is `succeeded` with an `order_id`, and a second order exists
  in the admin, paid, with the buyer's address and free shipping. A following run
  is scheduled one cadence later.
- [ ] Stripe dashboard (test mode), Payments: exactly one charge for the run. Search
  `metadata['standing_order_run_id']:'sorun_...'`; there is one PaymentIntent,
  `Succeeded`, for the told amount.

### Decline

- [ ] In the portal, change the standing order's card to Stripe's
  always-declines card `4000 0000 0000 0341` (saving it succeeds; charging it
  fails). The owner types it.
- [ ] Bring the next run forward with both steps above.
- [ ] After the charge tick: the run's `attempt` goes from 1 to 2, `retry_on` is
  2 days ahead and `last_error` is set, and the log shows the
  `Standing Order Payment Failed` event (buyer and owner copy). No order was placed.
- [ ] Pull the retry forward and wait one tick:

```sql
update standing_order_run
set retry_on = ((now() at time zone 'America/Los_Angeles')::date)::text
where id = '<run_id>';
```

- [ ] The retry also declines: the standing order is `paused`, the buyer and owner
  events are logged, and Stripe shows one declined PaymentIntent per attempt, none
  succeeded.

### Suspension

- [ ] With a fresh active standing order whose run is `reminded` and due, suspend
  the company in the admin before the charge tick. After the tick nothing is
  charged, the standing order is `paused`, and Stripe shows no new payment.
- [ ] Reinstate the company and confirm the standing order stays paused (reinstating
  does not resume). Resume it in the portal and confirm the next run is at least
  5 days away.

### Worker restart mid-run

- [ ] With another run reminded and due, watch the worker log. As soon as it shows
  the run being processed, restart only the worker container in Coolify.
- [ ] After the worker is back, wait up to two ticks. The run finishes: one order,
  `succeeded`. Stripe shows exactly one charge for the run, not two. If the
  restart landed after the order, nothing changes and that is fine.

### Final check

- [ ] Stripe dashboard (test mode): one charge per run that succeeded, none for
  the declined, suspended or skipped runs.
- [ ] Set `STANDING_ORDERS_ENABLED` back to unset (or `false`) when finished, unless
  testing continues, and confirm no run is `processing`, `held` or
  `needs_attention` (the query in `docs/operations.md`).

### Canadian Stripe checkout

The Canadian provider uses the Canadian Stripe sandbox in staging. Set
`STRIPE_CA_API_KEY`, `STRIPE_CA_WEBHOOK_SECRET`, and the matching
`NEXT_PUBLIC_STRIPE_CA_KEY` in the staging Coolify resource. Point a sandbox
event destination at
`https://staging-api.guiruimatcha.com/hooks/payment/stripe_stripe-ca`.
Use the payment intent events listed in the
[Medusa Stripe provider guide](https://docs.medusajs.com/resources/commerce-modules/payment/payment-provider/stripe).
Deploy the backend and rebuild both checkout apps with these settings.

Once all three services have rolled out, run this from the backend app in
the staging stack:

```sh
pnpm exec medusa exec ./src/scripts/enable-canada-stripe.ts
```

Check that the Canada region offers `pp_stripe_stripe-ca` and the US region
offers `pp_stripe_stripe`. Place one CAD sandbox order in retail and one in
wholesale. Confirm both Stripe events arrive and refund one test payment.
Where standing orders are enabled, verify saving and replacing a Canadian
card and charging one scheduled test shipment. Keep the test and live
credentials and webhook destinations separate for production.
