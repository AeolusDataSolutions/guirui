# Platform Operations, Maintenance & Disaster Recovery

## 1. Local Development Operations

### 1.1 First-Time Setup
```bash
# 1. Run the automated bootstrap script
./scripts/setup-local.sh

# 2. Start the development environment (backend + storefront)
pnpm dev
```

### 1.2 Accessing Local Services
- **Storefront**: [http://localhost:8000](http://localhost:8000)
- **Backend API**: [http://localhost:9000](http://localhost:9000)
- **Medusa Admin**: [http://localhost:9000/app](http://localhost:9000/app)
  - Default User: `admin@dtc-store.local`
  - Default Password: `supersecret123`
- **PostgreSQL**: `127.0.0.1:5434` (User: `postgres`, Password: `postgres`, DB: `dtc_store_dev`)
- **Redis**: `127.0.0.1:6380`

### 1.3 Stopping & Cleaning Development Stack
```bash
# Stop backend and storefront: Ctrl+C in terminal
# Stop PostgreSQL and Redis containers:
pnpm infra:down

# Reset development database completely:
docker volume rm dtc_dev_pg_data dtc_dev_redis_data
pnpm infra:up
pnpm backend:migrate
pnpm backend:create-admin
```

---

## 2. Production Deployment via Coolify

### 2.1 Deployment Model
- The application stack is deployed as a Docker Compose application managed by the existing Coolify instance on VPS `zhenghe`.
- **Target Host**: `100.108.164.107` (Tailscale) / `51.81.203.43` (Public).
- **Deployment Definition**: `infra/docker-compose.prod.yml`.

### 2.2 Prerequisites for Deployment
1. **Git Remote**: Push this repository to the remote Git hosting provider (e.g. GitHub/GitLab).
2. **Coolify Project**: Create an isolated project (e.g., `dtc-store-production`) inside Coolify at `http://100.108.164.107:8000`.
3. **Environment Secrets**: Configure the required production environment variables in Coolify's Environment settings.

### 2.3 Required Production Environment Variables
| Variable | Description | Example / Production Standard |
| :--- | :--- | :--- |
| `POSTGRES_PASSWORD` | Strong random password for PostgreSQL | `openssl rand -hex 24` |
| `JWT_SECRET` | Secret key for signing admin & customer JWTs | `openssl rand -hex 32` |
| `COOKIE_SECRET` | Secret key for HTTP cookie sessions | `openssl rand -hex 32` |
| `STOREFRONT_HOST` | Production storefront FQDN | `store.yourbrand.com` |
| `MEDUSA_BACKEND_HOST` | Production API FQDN | `api.yourbrand.com` |
| `NEXT_PUBLIC_MEDUSA_BACKEND_URL` | Storefront API endpoint | `https://api.yourbrand.com` |
| `NEXT_PUBLIC_BASE_URL` | Storefront canonical URL | `https://store.yourbrand.com` |
| `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY`| Store publishable key | `pk_...` |
| `STORE_CORS` | Allowed browser origins for Store API | `https://store.yourbrand.com` |
| `ADMIN_CORS` | Allowed browser origins for Admin Dashboard | `https://api.yourbrand.com,http://100.108.164.107:9000` |
| `AUTH_CORS` | Allowed browser origins for Authentication | `https://store.yourbrand.com,https://api.yourbrand.com` |
| `ORDER_LINK_SECRET` | Signs review and order-help links in post-purchase emails. Set separately for staging and production. Rotating it invalidates every link already emailed | `openssl rand -hex 32` (at least 32 characters) |
| `SHIPPING_CARRIER` | Optional. Builds tracking links when a shipping label has no tracking URL. One of `usps`, `ups`, `canada_post` | `usps` |

`ORDER_LINK_SECRET` must be set in each environment with its own value. If it
is missing, the review and help links are left out of emails and a warning is
logged. Links expire after 180 days.

### 2.4 Private photo storage (order help)

Customer photos from help requests are private. Where they are stored depends on
the `S3_*` variables:

- **With R2 (the `S3_*` variables set):** photos go to the bucket. Set
  `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_FILE_URL`,
  `S3_ENDPOINT` and `S3_REGION` in staging and production.
- **Without R2:** photos are written to `apps/backend/private-uploads/` on the
  backend container's disk. They are lost on redeploy unless a volume is mounted
  at `apps/backend/private-uploads`. Set the R2 variables instead of relying on
  a volume.

Staff view photos only through the admin order widget.

### 2.5 Medusa config file

The CLI used to load `medusa-config.js` instead of `medusa-config.ts`. The stale
`medusa-config.js` has been removed, so the CLI now loads `medusa-config.ts`.
As a result Stripe capture and automatic payment methods now take effect. If
you see an old `medusa-config.js` in a container image or a local checkout,
delete it.

### 2.6 Shared locks in Redis (production and staging)

The server and the worker are separate containers. Medusa's Locking module used
to keep its locks in memory, so neither container saw the other's locks. A
Stripe webhook completing a cart in the worker and a checkout completing the
same cart in the server could both run and create two orders for one cart. The
same went for two workers overlapping during a deploy.

`apps/backend/medusa-config.ts` now registers the Redis locking provider
(`@medusajs/medusa/locking-redis`, shipped with Medusa) whenever `REDIS_URL` is
set. Both compose files set `REDIS_URL`, so production and staging use it. Local
development and the integration tests run without `REDIS_URL` and keep the
in-memory locks.

Lock keys start with `medusa_lock:<database name>:`, for example
`medusa_lock:dtc_store_prod:` and `medusa_lock:dtc_store_staging:`, so the two
environments cannot block each other if they ever share a Redis. Set
`LOCKING_REDIS_NAMESPACE` to choose another prefix. Note that the event bus and
workflow engine do not separate their keys this way, so staging and production
should still keep their own Redis.

**Check it on staging after a deploy:**

1. In the logs of both `dtc-staging-backend` and `dtc-staging-worker`, look for
   `Connection to Redis in "locking-redis" provider established`.
2. While a checkout runs, list the lock keys. You should see keys under the
   staging prefix, and they go away when the checkout ends:

   ```bash
   docker exec dtc-staging-redis redis-cli --scan --pattern 'medusa_lock:dtc_store_staging:*'
   ```

3. Two completions of one cart give one order. Make a test cart on staging with
   a Stripe test card, up to the payment step, then send both completions at the
   same moment (`<cart_id>` and the publishable key from the staging storefront):

   ```bash
   for i in 1 2; do
     curl -s -X POST "https://staging-api.guiruimatcha.com/store/carts/<cart_id>/complete" \
       -H "x-publishable-api-key: <pk_...>" -o "complete-$i.json" -w "%{http_code}\n" &
   done; wait
   ```

   Both responses name the same order id (or one is an error saying the cart is
   being completed), and Medusa Admin shows exactly one order for that cart.

---

## 3. Database Backup & Disaster Recovery

### 3.1 Creating a Backup
Automated scripts are located in `scripts/`:

```bash
# Create local development database backup
./scripts/backup-db.sh dev

# Create remote production database backup over Tailscale
./scripts/backup-db.sh prod-remote
```
Backups are saved to `backups/dtc_[env]_[timestamp].sql.gz`.

### 3.2 Restoring from a Backup
The restore script requires explicit user confirmation before touching the database:

```bash
# Restore local development database
./scripts/restore-db.sh backups/dtc_dev_20261021_164946.sql.gz dev

# Restore remote production database on Zhenghe
./scripts/restore-db.sh backups/dtc_prod_20261021_120000.sql.gz prod-remote
```

---

## 4. Rollback Runbook

If a faulty release is deployed to production:

1. **Identify the previous working commit/image**:
   ```bash
   git log --oneline -n 5
   ```
2. **Revert in Coolify**:
   - In Coolify Dashboard (`http://100.108.164.107:8000`), navigate to the application deployment history.
   - Click **Redeploy** on the last known good deployment.
   - Alternatively, check out the target Git commit on the release branch and push to trigger Coolify's build.
3. **Database Schema Rollbacks**:
   - If migrations were destructive or incompatible with the previous code version, restore the pre-deployment database snapshot:
   ```bash
   ./scripts/restore-db.sh backups/dtc_prod_pre_deploy.sql.gz prod-remote
   ```
4. **Flush Cache**:
   - Clear Redis cache if stale workflow state persists:
   ```bash
   ssh root@100.108.164.107 "docker exec \$(docker ps --format '{{.Names}}' | grep -m1 '^redis-b11dh9g87394wdi4mgccf52r-') redis-cli FLUSHDB"
   ```

---

## 5. Health Monitoring & Verification

### 5.1 Service Health Endpoints
- **Storefront Health**: `GET /` (HTTP 200)
- **Backend API Health**: `GET /health` (HTTP 200)
- **Database Status**: `docker exec $(docker ps --format '{{.Names}}' | grep -m1 '^postgres-b11dh9g87394wdi4mgccf52r-') pg_isready -U postgres`
- **Redis Status**: `docker exec $(docker ps --format '{{.Names}}' | grep -m1 '^redis-b11dh9g87394wdi4mgccf52r-') redis-cli ping`

### 5.2 Container Resource Monitoring
To inspect real-time CPU and memory usage on Zhenghe without third-party agent overhead:
```bash
ssh root@100.108.164.107 "docker stats --no-stream --format 'table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.NetIO}}'"
```

---

## 6. Wholesale standing orders

Spec: `docs/superpowers/specs/2026-12-01-standing-orders-design.md`. A standing
order repeats a wholesale order on a cadence. A scheduled job in the **worker**
container (every 15 minutes) reminds the buyer, then charges the saved card and
places the order. Dates are calendar dates in `America/Los_Angeles`: a run ships
on `ship_on`, is charged on `ship_on` minus 1 day, and is reminded 3 days before
that. The staging walk-through is in `docs/staging.md`, "Standing orders rollout".

### 6.1 Environment variables

| Variable | Where | Meaning |
| :--- | :--- | :--- |
| `STANDING_ORDERS_ENABLED` | backend **and** worker | Feature switch. On only when exactly `true`; anything else, or unset, is off. Off means nothing is created and nothing is reminded or charged. |
| `STANDING_ORDERS_PERCENT_OFF` | backend and worker | Whole number 0 to 10, default 0. Anything else counts as 0. The best of this, the buyer's ladder price and a held price wins; prices never stack. Faire's answer is needed before it is above 0. |
| `NEXT_PUBLIC_STANDING_ORDERS_ENABLED` | wholesale app, **build time** | Shows the "Repeat this order" choice and the Standing orders pages in the portal. It is baked into the build: changing it needs a rebuild and redeploy of the wholesale app. |
| `WHOLESALE_NOTIFY_EMAIL` | backend and worker | The owner's inbox for the internal copies of standing order events (default `cafes@guiruimatcha.com`). |

The backend and the worker read the switch separately. Set it on both, then
restart both.

### 6.2 Turning it off

1. Backend and worker: unset `STANDING_ORDERS_ENABLED` (or set it to `false`) and
   redeploy both. From the next job tick nothing is reminded or charged, and no
   new standing order is created from an order. A run that is already half way
   (cart made, payment confirmed) is not charged again either way; check it
   with the query in 6.3 after turning it back on.
2. Wholesale app: set `NEXT_PUBLIC_STANDING_ORDERS_ENABLED=false` and rebuild, to
   hide the tick box on the cart. Without this the portal still offers it but
   no standing order is made, and each order placed with the box ticked sends
   the owner a `Standing Order Not Started` (reason `switch_off`).

What keeps working while it is off: buyers can still read their standing
orders and cancel them in the portal, and staff can read them and pause or
cancel them in the admin Standing orders page. Editing items, skipping a run,
resuming and retrying a held run are refused until it is back on. Turn it back
on within 3 days of a missed charge date if you can: a run more than 3 days late
is held instead of charged, and the following date is still scheduled.

### 6.3 Finding a stuck or held run

Admin: **Standing orders** in the sidebar. Filter by status and open a standing
order to see its runs, each with its status and last error. Statuses:
`scheduled`, `reminded`, `processing`, `succeeded`, `held` (nothing charged,
buyer and owner emailed), `failed`, `skipped`, `needs_attention` (money may have
moved; see 6.5).

The same from the database (run `psql` in the postgres container):

```sql
select r.id as run_id, r.status, r.ship_on, r.attempt, r.retry_on,
       r.payment_intent_id, r.order_id, r.refunded_at, r.last_error,
       r.updated_at, s.id as standing_order_id, s.company_id,
       s.status as standing_order_status, s.paused_reason
from standing_order_run r
join standing_order s on s.id = r.standing_order_id
where r.deleted_at is null
  and r.status in ('processing', 'held', 'needs_attention')
order by r.ship_on;
```

A `processing` run is normal for a few minutes around its charge day. One that
stays `processing` after a day, with a recent `last_error`, is failing each
tick: read `last_error` and the worker log (`[Standing order] Run sorun_...`).
The job keeps trying until the run is 3 days late, then moves it to `held`, or to
`needs_attention` if a cart or payment already exists.

A run that was already started (it has a cart or a payment) when its standing
order was paused or canceled is ended as `skipped` by the next tick, and a
payment Stripe holds for it that was not taken is canceled. A payment that is
processing or taken is settled as usual. Until such a run has ended, resuming
the order is refused ("Your last shipment is still being closed"), so a resume
never charges the old run beside the new one.

### 6.4 Retrying a held run

On the standing order's page, the held run has a **Retry** button (API:
`POST /admin/standing-orders/runs/:runId/retry`). Fix the cause first (restock,
publish the variant, approve the company, resume the order). Retry only resets
the run; the worker's next tick charges it and places the order. It is refused
unless all of these hold:

- the run is `held` and has no payment of its own;
- the standing order is `active` and the company is approved;
- standing orders are switched on;
- the items still ship, at today's prices, for no more than the amount the
  reminder told the buyer;
- the next shipment is not already reminded or about to be (the two would be
  charged side by side; skip or move one first);
- Stripe holds no payment for the run that was taken or is on its way. Payments
  it holds that were never taken are canceled first.

If a retry is refused, the message says which one. A run whose total went above
the reminder cannot be retried; the buyer can edit the order (they are told the
new total) or skip the run, and the next date stays scheduled.

A run held before its buyer was reminded (no amount told, for example held at
reminder time because an item was out of stock) is retried differently, since a
run is never charged without a reminder: Retry prices the order's items now,
stores that total and those lines as told, sends the buyer a `Standing Order
Reminder` and makes the run due **two days later** (Los Angeles), so the buyer
can skip or edit first. The reminder gives that day as `ChargeDate` and the day
after as `ShipDate`. The same guards apply, except the told-amount ones. If the
reminder cannot be sent, the run is left held as it was and the retry is
refused.

### 6.5 Refunding a run that charged but placed no order

The system does this by itself. If a run's cart cannot be completed, it tries
again at least 10 minutes later, and after the **second** failed completion, if
neither Medusa nor Stripe's webhook has settled the cart, it refunds the charge
once, sets `refunded_at`, marks the run `needs_attention` and emails the owner
(`Standing Order Needs Attention`).

When that email arrives, or the 6.3 query shows a `needs_attention` run:

1. Check that no order was placed: the run's `order_id` is empty, and the admin
   Orders list has none for that company on that date. If an order exists, do
   not refund; the charge is correct.
2. If `refunded_at` is set, the system already refunded it. In Stripe, confirm
   the payment shows **Refunded** and stop.
3. If `refunded_at` is empty and `payment_intent_id` is set (for example the
   refund itself was refused): Stripe Dashboard, Payments, search the
   `payment_intent_id` (or `metadata['standing_order_run_id']:'sorun_...'`).
   Confirm status **Succeeded** and no existing refund. Open it, choose
   **Refund payment**, **Full refund**, reason "Other", and add the run id in the
   note.
4. Tell the buyer. The standing order itself keeps its next date. If the buyer
   still wants the shipment, place it by hand as an ordinary order.

A refunded payment never completes a cart afterwards, so a late webhook cannot
create an order for money already returned.

### 6.6 Klaviyo events the owner builds flows from

Events are sent through the backend's Klaviyo client; with Klaviyo off (staging)
they are only logged. Every event is a metric the owner builds a flow on. Where an
event is also copied to the owner, the **same metric name** is sent twice, once
to the buyer and once to `WHOLESALE_NOTIFY_EMAIL`. Filter the owner's flow on
the property `Audience` equals `internal`, and the buyer's flow on `Audience`
not set.

| Metric | Sent to | When |
| :--- | :--- | :--- |
| `Standing Order Started` | buyer | the first order of a standing order is placed |
| `Standing Order Reminder` | buyer | 3 days before the charge day: the items, the total, the card |
| `Standing Order Payment Failed` | buyer and owner copy | the card was declined; the retry date is given |
| `Standing Order Held` | buyer and owner copy | a run was held and nothing charged |
| `Standing Order Paused` | buyer and owner copy | the order was paused (second decline, company suspended) |
| `Standing Order Canceled` | buyer | the order was canceled |
| `Standing Order Needs Attention` | owner only | charged but no order, or a run that keeps failing; see 6.5 |
| `Standing Order Not Started` | owner only | an order was placed with "Repeat this order" ticked, and no standing order was started |

Orders placed by a run also send the existing `Wholesale Order Placed`.

Properties on every event unless noted: `StandingOrderId`, `ShipDate`,
`ChargeDate`, `Currency`, `CadenceWeeks`, `AccountURL` (the order's page in the
portal), and `Items`, a list of `ProductTitle`, `VariantTitle`, `Quantity`.
Also:

- `RunId`, `Total` (tax included, what the buyer was told), `RetryDate` (Payment
  Failed only): all events but Started and Canceled.
- `UnitPrice` inside each `Items` entry: Reminder only.
- `CardBrand`, `CardLast4`: Reminder, Payment Failed and Needs Attention only.
- `ReasonCode` and `Reason`, when there is a cause: a fixed code and its plain
  words, the same for the buyer and the owner. Codes: `late`, `not_reminded`,
  `total_rose`, `card_declined` (every Payment Failed), `payment_failed`,
  `card_unusable`, `spending_limit`, `business_not_approved`, `paused_by_you`,
  `paused_by_guirui`, `item_unavailable`, `out_of_stock`, `shipping_cost`, and
  `other` for anything else (an error, an address problem).
- Owner copies add `Audience` = `internal`, `BuyerEmail`, `CompanyName` and
  `ReasonDetail`, the stored reason as written (a Stripe message or an error
  included). The buyer never gets `ReasonDetail`.

`Standing Order Not Started` has its own properties, for the owner only:
`OrderId` (the placed order), `Reason` (`switch_off`, `no_saved_card`,
`not_a_card`, `company_not_approved`, `order_not_eligible`,
`nothing_repeatable`) and `Audience` = `internal`. The worker log has the same
as a warning, with ids only.

`uniqueId` is what stops Klaviyo creating a duplicate when Medusa redelivers an
event. The key is the Medusa event name and the run id (the standing order id for
Started and Canceled), with these additions:

- Payment Failed adds the attempt, so a second decline of the same run is sent.
- Reminder adds the run's ship date and the time it was reminded, so a run moved
  to a new date is reminded again.
- Held, Paused and Needs Attention add the time they happened, so a later hold of
  the same run is sent but one delivered twice is dropped.
- The owner's copy adds `:internal`, so neither copy hides the other. Needs
  Attention goes only to the owner and has no suffix.
- Not Started is keyed `not_started:<order id>`, so it is sent once per order.

A reminder that cannot be handed to the event bus is taken back: the run goes
back to `scheduled` with nothing told, so the next tick reminds it again (or,
past its charge day, it is held, never charged).

### 6.7 Before turning it on in production

Production stays off until every item is done.

- [ ] Live Stripe keys are set, and the staging run in `docs/staging.md` passed
  with test keys (a charge per run, a decline, a suspension, a worker restart).
- [ ] Stripe test mode accepts the payment a run creates: a PaymentIntent with
  `payment_method_types` set to `card` and `automatic_payment_methods` disabled
  is created and confirms off-session. For example, with the Stripe CLI against
  the test sandbox and a test customer holding a saved test card:

  ```bash
  stripe payment_intents create --amount=1000 --currency=usd \
    --customer=<cus_test> --payment_method=<pm_test> \
    -d "payment_method_types[]=card" -d "automatic_payment_methods[enabled]=false"
  stripe payment_intents confirm <pi_test> --off-session=true
  ```

  The second command must return status `succeeded`.
- [ ] Real stock counts are in for every wholesale variant. A run holds when a
  variant is out of stock, so wrong counts hold real orders.
- [ ] The Klaviyo flows in 6.6 are built and tested, including the owner's
  `Audience = internal` flows (above all `Standing Order Needs Attention`).
- [ ] The lawyer has checked the terms shown next to the "Repeat this order"
  box, including whether California's renewal law applies to business buyers.
- [ ] Faire's answer is in if `STANDING_ORDERS_PERCENT_OFF` is above 0.
- [ ] Shared locks are live. `apps/backend/medusa-config.ts` registers the Redis
  locking provider when `REDIS_URL` is set (see 2.6), so the server, the worker
  and a second worker during a deploy see each other's locks. Tick this once
  that change is deployed and the staging check in 2.6 passed. A Postgres
  advisory lock backs this up for a run, but it is not a reason to run two
  workers.
- [x] The compose files (`infra/docker-compose.prod.yml`, `.staging.yml`) pass
  `STANDING_ORDERS_ENABLED` (default `false`) and `STANDING_ORDERS_PERCENT_OFF`
  (default `0`) to both `backend` and `worker`, and
  `NEXT_PUBLIC_STANDING_ORDERS_ENABLED` to the wholesale build. Set the values
  in Coolify; confirm with `printenv` inside the running containers.
- [ ] A production database backup is taken (`scripts/backup-db.sh prod-remote`)
  just before the switch is turned on.
