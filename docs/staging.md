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
   - Stripe **test** keys;
   - optional `WHOLESALE_NOTIFY_EMAIL` (defaults to `cafes@guiruimatcha.com`),
     `FAIRE_DIRECT_URL` and `NEXT_PUBLIC_FAIRE_DIRECT_URL` (build-time for the
     wholesale app).
   The staging compose file gives every service, container, network, volume
   and router its own staging name, so nothing collides with production on
   the shared server. Klaviyo and S3 are switched off in that file, so staging
   never writes to the production bucket or emails real lists.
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

`COOLIFY_URL` and `COOLIFY_TOKEN` are shared with production. If staging uses
other domains, also set the variables `STAGING_BACKEND_URL`,
`STAGING_STOREFRONT_URL` and `STAGING_WHOLESALE_URL`.

Then push (or merge a PR) to `staging`. The **Deploy to Staging** job deploys
and smoke-tests it.

## What makes staging different

- The storefront is built with `DEPLOY_ENV=staging`: it shows a "Staging · test
  payments only" banner and tells search engines not to index it.
- Payments use Stripe test mode; Klaviyo and S3 are off.
- The smoke test after each staging deploy creates a test cart (never an
  order) to check the catalog, the third-tin promotion and free shipping.
  Production only gets read-only checks.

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
