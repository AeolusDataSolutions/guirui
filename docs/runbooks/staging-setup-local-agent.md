# Runbook: set up the Guirui staging environment

Hand this file to an agent running on Leon's machine with authenticated
`gh` (GitHub), Cloudflare and Coolify CLIs. It covers everything that cannot
be done from the repository alone. Read the whole file before starting.

## Goal

A second, fully isolated copy of the store, deployed automatically:

| | Production (exists) | Staging (create) |
| --- | --- | --- |
| Git branch | `main` | `staging` |
| Compose file | `infra/docker-compose.prod.yml` | `infra/docker-compose.staging.yml` |
| Storefront | https://guiruimatcha.com | https://staging.guiruimatcha.com |
| API / admin | https://backend.guiruimatcha.com | https://staging-api.guiruimatcha.com |
| Coolify resource | `guiruimatcha-production-app` | new, e.g. `guiruimatcha-staging-app` |

When finished, every push to `staging` runs CI, deploys the staging stack via
Coolify and smoke-tests it (`.github/workflows/ci.yml`, job `deploy-staging`).

## Ground rules (do not break production)

1. **Do not modify, redeploy, stop or restart the production Coolify resource**,
   its environment variables, volumes or database. Only read its settings to
   copy them.
2. Do not change the production DNS records (`@`, `www`, `store`, `backend`,
   `media`).
3. Never print secret values in logs or chat. Generate secrets locally and
   pass them straight into the CLI.
4. Do not push to `main`. Repository changes go through a PR.
5. If a step fails in a way this file does not cover, stop and report what
   you saw rather than improvising on production.

## Facts

- Repository: `AeolusDataSolutions/guirui`
- Cloudflare zone: `guiruimatcha.com` (zone ID `28443bd9f7f30893136817ba3214bf30`)
- Server (Coolify host "zhenghe"): public IPv4 `51.81.203.43`, Tailscale `100.108.164.107`
- Coolify dashboard: `http://100.108.164.107:8000` (over Tailscale)
- Coolify **renames containers** to `<service>-<resource-uuid>-<timestamp>`; it
  ignores `container_name`. Find containers by resource UUID, not by
  `dtc-prod-*` / `dtc-staging-*` names.
- Coolify rewrites compose files. On 2026-11-02 a compose file whose container,
  network, volume and router *names* came from `${VAR:-default}` deployed
  "successfully" but Traefik returned 503 for every domain. That is why staging
  has its own compose file with literal names. Do not reintroduce variables in
  names, labels or network definitions.

## Step 1: DNS (Cloudflare)

Create two **proxied** A records, matching how the production records are set
up (inspect `backend` first and copy its settings):

| Type | Name | Content | Proxy | TTL |
| --- | --- | --- | --- | --- |
| A | `staging` | `51.81.203.43` | proxied | auto |
| A | `staging-api` | `51.81.203.43` | proxied | auto |

Use single-level names exactly as written: Cloudflare's universal certificate
does not cover `api.staging.guiruimatcha.com`.

Verify:

```bash
dig +short staging.guiruimatcha.com
dig +short staging-api.guiruimatcha.com
```

Both should return Cloudflare IPs. Until step 2 is deployed they will answer
404 from Traefik; that is expected.

If the zone has Cloudflare WAF, rate-limit or cache rules written against
production hostnames, check whether they should also cover the staging hosts.
Do not edit the production rules themselves.

## Step 2: Coolify staging resource

1. **Inspect the production resource first** (read only) and note:
   project, environment, server, destination/network, Git source (GitHub App
   or deploy key), build pack (Docker Compose), base directory, and settings
   such as "Connect to predefined network" and any custom domain settings.
   The staging resource must use the **same values** except where this file
   says otherwise.

2. **Create the staging resource** in the same project (a separate
   environment named `staging` is fine) with:
   - Build pack: Docker Compose
   - Repository: `AeolusDataSolutions/guirui`, same Git source as production
   - Branch: **`staging`**
   - Base directory: same as production (repository root, `/`)
   - Docker Compose location: **`/infra/docker-compose.staging.yml`**
   - Name: `guiruimatcha-staging-app`
   - **Turn off automatic deploys on push** if production has them off.
     GitHub Actions triggers deploys through the API after tests pass.
   - Do not assign Coolify-managed domains. The compose file already carries
     the Traefik labels for `staging.guiruimatcha.com` and
     `staging-api.guiruimatcha.com`, the same way production's file does. Mirror
     whatever production does here.

3. **Environment variables** for the staging resource. Start from
   `infra/.env.staging.example` in the repository:

   | Variable | Value |
   | --- | --- |
   | `POSTGRES_USER` | `postgres` |
   | `POSTGRES_PASSWORD` | new random value (`openssl rand -hex 24`) |
   | `POSTGRES_DB` | `dtc_store_staging` |
   | `JWT_SECRET` | new random value (`openssl rand -hex 32`) |
   | `COOKIE_SECRET` | new random value (`openssl rand -hex 32`) |
   | `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` | `pk_` + `openssl rand -hex 32`. **Save this value; it is needed again in step 3.** |
   | `NEXT_PUBLIC_ORGANIC_CERTIFIED` | `false` |
   | `STRIPE_API_KEY` | Stripe **test** secret key (`sk_test_...`), if available |
   | `STRIPE_WEBHOOK_SECRET` | from step 4, or leave empty for now |
   | `NEXT_PUBLIC_STRIPE_KEY` | Stripe **test** publishable key (`pk_test_...`), if available |

   - Never copy production's secrets. If Coolify marks variables as "build
     variables" / "available at buildtime", match how production marks the
     `NEXT_PUBLIC_*` ones: the storefront needs them at build time.
   - Domains, CORS, Klaviyo (off) and S3 (off) are already fixed in the staging
     compose file. Do not add them.
   - If Stripe test keys are not available, leave the three Stripe values empty.
     Checkout then offers only the manual test payment method, which is enough
     for the smoke test.

4. **Do not deploy from Coolify yet.** Step 3 deploys it through CI. Record the
   new resource's **UUID**; it is the ID in the resource URL and in
   `coolify app list`.

5. Check memory headroom on the server before the first deploy. Staging adds
   about 3.3 GB of container memory limits, and the server has roughly 5 GB
   free. If free memory is well below 4 GB, stop and report instead of
   deploying.

## Step 3: GitHub settings

Production already has the repository secrets `COOLIFY_URL`, `COOLIFY_TOKEN`
and `COOLIFY_APP_UUID`. Do not change them. Add:

```bash
gh secret set STAGING_COOLIFY_APP_UUID --repo AeolusDataSolutions/guirui --body "<staging resource uuid>"
gh variable set STAGING_PUBLISHABLE_KEY --repo AeolusDataSolutions/guirui --body "<the pk_ value from step 2.3>"
```

`STAGING_PUBLISHABLE_KEY` must equal the staging resource's
`NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` exactly. The first migration on the
empty staging database registers that key, so the storefront and the smoke
test can use it.

Make sure the `COOLIFY_TOKEN` API token can deploy the new resource. If tokens
are scoped per team or project, the new resource must be inside that scope.

## Step 4 (optional): Stripe test webhook

If Stripe test keys were set, create a **test-mode** webhook endpoint
`https://staging-api.guiruimatcha.com/hooks/payment/stripe_stripe` with the
same events as production's live endpoint
(`https://backend.guiruimatcha.com/hooks/payment/stripe_stripe`). Put its
signing secret in the staging resource's `STRIPE_WEBHOOK_SECRET`. Never use a
live-mode key or endpoint for staging.

## Step 5: first deploy (via GitHub)

The `staging` branch is behind `main`. Bring it up to date with a PR, which
also triggers the first staging deploy:

```bash
gh pr create --repo AeolusDataSolutions/guirui --base staging --head main \
  --title "Sync staging with main" \
  --body "Brings staging up to date with main so the staging stack can deploy."
gh pr checks <number> --repo AeolusDataSolutions/guirui --watch   # wait for green
gh pr merge <number> --repo AeolusDataSolutions/guirui --merge
```

Merging pushes to `staging`, which runs:
1. lint, typecheck, build;
2. migrations against a throwaway database, and a smoke test;
3. **Deploy to Staging**, which calls Coolify, waits for the rollout, then runs
   the full smoke test against the staging URLs.

Watch it:

```bash
gh run list --repo AeolusDataSolutions/guirui --branch staging --limit 1
gh run watch <run-id> --repo AeolusDataSolutions/guirui --exit-status
```

On the first deploy the migrator creates the staging database schema, the
store, regions, shipping and publishable key, then loads the catalog. No
manual seeding is needed.

## Step 6: verify

```bash
curl -s -o /dev/null -w "%{http_code}\n" https://staging-api.guiruimatcha.com/health   # 200
curl -sL https://staging.guiruimatcha.com/us | grep -o "Staging · test payments only" | head -1
curl -sI https://staging.guiruimatcha.com/us | grep -i x-robots-tag   # may be absent; the page sets <meta name="robots" content="noindex, nofollow">
```

Run the same smoke test CI uses, from a checkout of the repository:

```bash
BACKEND_URL=https://staging-api.guiruimatcha.com \
STOREFRONT_URL=https://staging.guiruimatcha.com \
PUBLISHABLE_KEY="<staging pk_ value>" \
SMOKE_MODE=full node scripts/smoke-test.mjs
```

Also confirm production is untouched:

```bash
BACKEND_URL=https://backend.guiruimatcha.com \
STOREFRONT_URL=https://guiruimatcha.com \
PUBLISHABLE_KEY=pk_c862e348dcd623c2b73fc08dd7e9f75df7f1f0f07b744c1c63862b6a05fcaaa2 \
SMOKE_MODE=readonly node scripts/smoke-test.mjs
```

## Step 7: staging admin user

Create one admin login for the staging dashboard
(`https://staging-api.guiruimatcha.com/app`). Use Coolify's terminal on the
staging resource's `staging-backend` service, or SSH to the server and find
the container by the staging resource UUID:

```bash
docker ps --format '{{.Names}}' | grep '^staging-backend-<staging-uuid>'
docker exec -w /app/apps/backend <that container> ./node_modules/.bin/medusa user -e <email> -p '<password>'
```

## Step 8: fix the production backup scripts (found during this work)

`scripts/backup-db.sh prod-remote` and `scripts/restore-db.sh` run
`docker exec dtc-prod-postgres ...`. Because Coolify renames containers, that
name probably no longer exists. Read-only checks first:

```bash
ssh root@100.108.164.107 "docker ps --format '{{.Names}}' | grep -E '^(dtc-prod-postgres|postgres-)'"
```

If the production database container is `postgres-<production-uuid>-<timestamp>`,
change both scripts to resolve the container by the production resource UUID
(for example
`docker ps --format '{{.Names}}' | grep -m1 '^postgres-<uuid>-'`), and do the
same for any `dtc-prod-*` names in `docs/operations.md`. Then:
1. run one backup with `scripts/backup-db.sh prod-remote` to prove it works;
2. open a PR **into `staging`** with the script changes.

Do not run the restore script against production.

## Report back

When done, report:
- the staging resource UUID;
- the URL of the green `Deploy to Staging` run;
- the staging smoke-test output;
- the backup-script finding and PR link;
- anything you had to do differently from this runbook, and why.

From then on, the workflow is: feature branch → PR into `staging` (tests run)
→ merge (staging deploys and is smoke-tested) → PR `staging` → `main`
(production deploys).
