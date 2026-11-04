# Staging environment

Staging is a complete, separate copy of the store: its own database, Redis,
backend, worker, storefront and domains, running beside production on the
same Coolify server. It is built from the `staging` branch and redeployed
automatically after the tests pass on every push to that branch.

## One-time setup (about 15 minutes)

An agent with Cloudflare, Coolify and GitHub CLI access can follow the step-by-step runbook in [runbooks/staging-setup-local-agent.md](runbooks/staging-setup-local-agent.md).

### 1. DNS (Cloudflare)

Add two proxied records in the `guiruimatcha.com` zone, like the production ones:

| Type | Name | Target | Proxy |
| --- | --- | --- | --- |
| A | `staging` | `51.81.203.43` | Proxied |
| A | `staging-api` | `51.81.203.43` | Proxied |

Use single-level names like these (`staging-api`, not `api.staging`):
Cloudflare's free certificate only covers one level below the domain.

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
   - Stripe **test** keys.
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

`COOLIFY_URL` and `COOLIFY_TOKEN` are shared with production. If staging uses
other domains, also set the variables `STAGING_BACKEND_URL` and
`STAGING_STOREFRONT_URL`.

Then push (or merge a PR) to `staging`. The **Deploy to Staging** job deploys
and smoke-tests it.

## What makes staging different

- The storefront is built with `DEPLOY_ENV=staging`: it shows a "Staging · test
  payments only" banner and tells search engines not to index it.
- Payments use Stripe test mode; Klaviyo and S3 are off.
- The smoke test after each staging deploy creates a test cart (never an
  order) to check the catalog, the third-tin promotion and free shipping.
  Production only gets read-only checks.

## Resource use

Staging roughly doubles the stack's memory reservations (about 3.3 GB of
limits). The server has about 5 GB of headroom, so both fit; if memory gets
tight, stop the staging resource in Coolify when it is not in use.
