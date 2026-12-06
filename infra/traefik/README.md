# Guirui security configuration (Traefik + Cloudflare)

This directory contains the per-host security layer for the eight guirui
hostnames. It is additive: it creates one Traefik dynamic file and does not
edit `coolify-deploy.yaml`, `default_redirect_503.yaml`, any Docker Compose
file, or any other service.

Affected hosts:

- `guiruimatcha.com`
- `www.guiruimatcha.com`
- `store.guiruimatcha.com`
- `wholesale.guiruimatcha.com`
- `backend.guiruimatcha.com`
- `staging.guiruimatcha.com`
- `staging-wholesale.guiruimatcha.com`
- `staging-api.guiruimatcha.com`

All other Coolify services are untouched.

## Files

| File | Purpose |
| --- | --- |
| `guirui-security.yaml` | Traefik v3 file-provider middlewares, routers, and the noop redirect service. |
| `apply-guirui-security.sh` | Generates the basic-auth users file, installs or refreshes the staging Access verifier container, installs the YAML atomically, checks proxy logs, auto-rolls back on a parse error, and implements `--rollback`. |
| `access-verifier/server.mjs` | Small Node server that validates the Cloudflare Access JWT for Traefik's `forwardAuth`. Runs as the `guirui-access-verifier` container. |
| `staging-access.env` | Non-secret verifier settings (`CF_ACCESS_TEAM_DOMAIN`, `CF_ACCESS_AUD`), written by `../cloudflare/staging-access.mjs --apply` and committed. |
| `../cloudflare/staging-access.mjs` | Creates or updates the Cloudflare Access application, policies and service token for staging. |
| `../cloudflare/secure-zone.sh` | Reads and (with `--apply`) updates the zone's minimum TLS version, HSTS, and Always Use HTTPS. Defaults to dry-run. |
| `../verify-security.sh` | Public verification checks for headers, auth, Cloudflare Access on staging, redirects, origin blocking, webhooks, TLS, and an unrelated service. |

## Router layout and priorities

The existing `coolify-deploy` router
(`Host(backend.guiruimatcha.com) && PathPrefix(/api/v1/deploy)`, priority
`2000`) remains the highest-priority match for the deploy endpoint. The new
routers only match the hostnames above.

| Router | Rule | Service | Middlewares | Priority |
| --- | --- | --- | --- | --- |
| `guirui-storefront-https` | apex / www / store | `dtc-storefront@docker` | IP allowlist, common headers | 1000 |
| `guirui-wholesale-https` | wholesale | `dtc-wholesale@docker` | IP allowlist, common headers | 1000 |
| `guirui-backend-api-https` | backend | `dtc-backend@docker` | IP allowlist, common headers | 900 |
| `guirui-backend-webhooks` | backend + `/hooks` | `dtc-backend@docker` | common headers only | 1400 |
| `guirui-backend-admin` | backend + `/app` or `/admin` | `dtc-backend@docker` | IP allowlist, common headers, basic auth, admin CSP | 1100 |
| `guirui-backend-admin-auth` | backend + `/auth/user` or `/admin/auth` | `dtc-backend@docker` | IP allowlist, common headers, basic auth, admin rate limit | 1300 |
| `guirui-backend-customer-auth` | backend + `/auth/customer` | `dtc-backend@docker` | IP allowlist, common headers, auth rate limit | 1300 |
| `guirui-staging-storefront` | staging | `dtc-staging-storefront@docker` | IP allowlist, common headers, staging Access | 1000 |
| `guirui-staging-wholesale` | staging-wholesale | `dtc-staging-wholesale@docker` | IP allowlist, common headers, staging Access | 1000 |
| `guirui-staging-api` | staging-api | `dtc-staging-backend@docker` | IP allowlist, common headers | 900 |
| `guirui-staging-api-webhooks` | staging-api + `/hooks` | `dtc-staging-backend@docker` | common headers only | 1400 |
| `guirui-staging-api-admin` | staging-api + `/app` or `/admin` | `dtc-staging-backend@docker` | IP allowlist, common headers, staging Access, admin CSP | 1100 |
| `guirui-staging-api-admin-auth` | staging-api + `/auth/user` or `/admin/auth` | `dtc-staging-backend@docker` | IP allowlist, common headers, staging Access, admin rate limit | 1300 |
| `guirui-staging-api-customer-auth` | staging-api + `/auth/customer` | `dtc-staging-backend@docker` | IP allowlist, common headers, auth rate limit | 1300 |
| `guirui-http-redirect` | all eight hosts on `http` | `guirui-noop` | HTTPS redirect | 1000 |

The IP allowlist contains all current Cloudflare IPv4/IPv6 ranges from
`https://www.cloudflare.com/ips-v4` and `https://www.cloudflare.com/ips-v6`,
plus Tailscale (`100.64.0.0/10`, `fd7a:115c:a1e0::/48`) and localhost
(`127.0.0.1/32`, `::1/128`) for on-host and Tailscale administration.
Refresh the Cloudflare ranges when Cloudflare publishes changes.

### Webhook exception: do not add auth here

`guirui-backend-webhooks` and `guirui-staging-api-webhooks` intentionally have
**no IP allowlist, no basic auth and no staging Access**. Stripe and Faire
deliver webhooks to `backend.guiruimatcha.com/hooks/*` and
`staging-api.guiruimatcha.com/hooks/*`. All eight hosts are proxied by
Cloudflare (orange cloud), so these requests arrive from Cloudflare edge IPs.
Provider signature verification authenticates them. There is no allowlist so a
stale Cloudflare range list can never silently drop payments.

Do not add `guirui-admin-auth`, `guirui-staging-access` or
`guirui-cloudflare-ipallow` to either webhook router. Doing so breaks payments
and order sync. The tradeoff: `/hooks` is reachable by anyone who can send a
request to the origin, by design.

### `/app` headers are applied at the edge

Medusa mounts the `/app` admin SPA router before the API middleware stack, so
`apps/backend/src/api/middlewares.ts` cannot set security headers on the
`/app` HTML response and Express still adds `X-Powered-By: Express` there. The
`guirui-backend-admin` and `guirui-staging-api-admin` routers therefore apply
`guirui-common-headers` and `guirui-admin-csp` at the Traefik edge.
`guirui-common-headers` also sets `X-Powered-By: ""`, which removes the header
from every response that uses the middleware. Do not remove either middleware
on the assumption that the backend covers `/app`. The backend middleware
remains authoritative for `/admin` API responses and the other API routes.

## Staging: Cloudflare Access

Staging is gated by Cloudflare Access, not basic auth. Production keeps basic
auth on the backend admin.

What Access protects (one self-hosted application, "Guirui staging"):

- `staging.guiruimatcha.com`
- `staging-wholesale.guiruimatcha.com`
- `staging-api.guiruimatcha.com/app`, `/admin` and `/auth/user`

People sign in with a one-time PIN sent to an allowed email address (session 720
hours). CI uses the service token `guirui-staging-smoke-test`, whose secret is
stored only in `~/.guirui-staging-access-token` (mode 600) and in GitHub
secrets.

What stays open, and why: every other `staging-api` path is not covered by an
Access destination. That includes `/hooks` (Stripe signs its requests and
cannot sign in), `/health` (uptime checks), `/store` (the storefront's browser
and server calls, protected by the publishable key), and `/auth/customer`,
`/auth/session` and `/auth/token`. Putting Access in front of these would break
payments and the storefront.

### Why the origin checks the JWT

Access runs at the Cloudflare edge. Traefik's IP allowlist admits every
Cloudflare edge range, so someone who points their own Cloudflare zone at this
origin passes the allowlist and never meets Access. The routers therefore use
the `guirui-staging-access` middleware: `forwardAuth` to
`http://guirui-access-verifier:8080/verify`. Traefik sends only the
`Cf-Access-Jwt-Assertion` header (no cookies, no other headers) and
`trustForwardHeader` is false.

The verifier validates the JWT: RS256 signature against
`https://<team>.cloudflareaccess.com/cdn-cgi/access/certs`, issuer, audience
(`CF_ACCESS_AUD`), and `exp`/`nbf` with 60 seconds of skew. It answers 200 for
a valid token and 403 otherwise. If the verifier is down, Traefik returns an
error and the request is not forwarded, so the check fails closed.

Authenticated Origin Pulls (mTLS) was considered and not used:

- Global AOP uses one Cloudflare certificate shared by all Cloudflare zones, so
  it does not stop another Cloudflare account from reaching the origin.
- Per-hostname AOP with our own client certificate needs a Traefik TLS option
  on every router for the host. The Coolify Docker routers for the same hosts
  would conflict with the file routers, and on a conflict Traefik silently
  falls back to the default TLS options, which disables the client-certificate
  check without any error.
- The JWT check is per application, needs no TLS changes, and fails closed.

### Order of operations

1. **Cloudflare apply.** `node infra/cloudflare/staging-access.mjs --apply`
   creates the Access application, policies and service token, and writes
   `infra/traefik/staging-access.env`. Commit that file.
2. **Traefik apply.** `./infra/traefik/apply-guirui-security.sh`. It starts or
   refreshes the verifier first and only installs the YAML once the verifier
   reports healthy. Then run `./infra/verify-security.sh`.
3. **GitHub secrets and merge.** Add the service token as the repository
   secrets `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET`, then merge the
   branch so CI's staging smoke test sends the token.

Do not apply the YAML without step 1: the apply script refuses to run with an
empty `staging-access.env`.

### The verifier container

`apply-guirui-security.sh` copies `access-verifier/server.mjs` and
`staging-access.env` to `/data/guirui/access-verifier/` on the host (override
with `VERIFIER_DIR` or `--verifier-dir`) and runs:

```text
docker run -d --name guirui-access-verifier --restart unless-stopped \
  --network coolify --read-only --cap-drop ALL \
  --security-opt no-new-privileges --memory 64m --user node \
  --label guirui.verifier.sha=<sha256 of server.mjs + env> \
  --env-file /data/guirui/access-verifier/staging-access.env \
  -v /data/guirui/access-verifier/server.mjs:/app/server.mjs:ro \
  node:22-alpine node /app/server.mjs
```

On re-runs the container is left alone if it is running and its checksum label
matches. Otherwise it is removed and recreated, which leaves a few seconds in
which staging requests fail closed. It is not published on a host port.

Troubleshooting:

- Logs: `ssh root@100.108.164.107 docker logs --tail 50 guirui-access-verifier`
- Health: `ssh root@100.108.164.107 docker exec guirui-access-verifier wget -qO- http://127.0.0.1:8080/healthz`
  returns `ok` once the signing keys are loaded and 503 before that. A 503 that
  persists usually means the team domain is wrong or the host cannot reach
  `https://<team>.cloudflareaccess.com`.
- Staging returns 403 for a signed-in browser: the AUD in `staging-access.env`
  does not match the Access application. Re-run `staging-access.mjs --apply`,
  commit the env file and re-run the apply script.
- Staging returns 500 or 502 on every request: the verifier is not running or
  not on the `coolify` network. Check `docker ps` for the container.

## Apply

Prerequisites:

- Tailscale connected to the `zhenghe` host, with SSH access as `root`.
- Local `ssh`, `scp`, `openssl`, `curl`, and `sha256sum` or `shasum`.
- `infra/traefik/staging-access.env` filled in by `infra/cloudflare/staging-access.mjs --apply`.
- Docker on the host, with the `coolify` network.
- Run from a checkout of this repository.

```bash
cd /path/to/guirui-security
./infra/traefik/apply-guirui-security.sh
```

Defaults:

- Remote: `root@100.108.164.107`
- Dynamic directory: `/data/coolify/proxy/dynamic`
- Auth file: `guirui-admin-users`

- Verifier directory: `/data/guirui/access-verifier`

Overrides: `REMOTE`, `DYNAMIC_DIR`, `AUTH_FILE`, `VERIFIER_DIR` environment
variables, or `--remote`, `--dynamic-dir`, `--auth-file`, `--verifier-dir`.

The script:

1. Verifies SSH and that the dynamic directory exists.
2. Creates `guirui-admin-users` on the host only if it is absent, mode `644`.
   Existing credentials are never rotated by a re-run.
3. Validates `staging-access.env` locally (non-empty, team domain ends in
   `.cloudflareaccess.com`, AUD tags alphanumeric), copies the verifier files to
   the host, starts or refreshes `guirui-access-verifier`, and waits up to 30
   seconds for `/healthz`. If it is not healthy, it prints the container logs
   and exits without installing the YAML.
4. Copies the YAML to a hidden temporary path on the host, backs up any
   existing file to `guirui-security.yaml.bak.<UTC timestamp>.<pid>`, then
   atomically `mv`s the new file into place. Traefik never reads a partial
   file.
5. Captures the remote install start epoch immediately before the atomic move,
   then waits 2 seconds for the file watcher and reads
   `docker logs --since <start_epoch> coolify-proxy`. Using the install epoch
   prevents stale errors from an earlier run from triggering a false rollback.
6. If a log line mentions `guirui-security.yaml` together with an error, it
   removes the new file, restores the backup if one exists, and exits non-zero.
   The existing Docker routers remain registered, so the site stays up during
   a rejected update.

Apply exit codes:

- `0`: YAML applied and the proxy-log check ran with no guirui parse error.
- `1`: apply failed or a parse error triggered an automatic rollback.
- `2`: YAML applied, but the proxy-log check could not run. Treat the change as
  unverified and inspect `coolify-proxy` manually before relying on it.

Backups use a non-`.yaml` suffix on purpose: Traefik only loads `.yaml`,
`.yml`, and `.toml` files from the dynamic directory, so backups are not
parsed as live configuration.

### Credentials

On first apply, the script writes a shell-sourceable file:

```text
$HOME/.guirui-security-credentials   # mode 600
```

containing `GUIRUI_ADMIN_USER` and `GUIRUI_ADMIN_PASSWORD`. The default user is
`guirui-admin`. The password is 24 characters generated with
`openssl rand -hex 12`; this avoids the SIGPIPE failure of the
`openssl rand -base64 | tr | head` pipeline under `set -o pipefail`. The script
prints only the credentials path, never the password.

`GUIRUI_ADMIN_USER` and `GUIRUI_ADMIN_PASSWORD` may be set for the first run to
choose your own values. On later runs the existing credentials file wins. The
hashed user file is installed at
`/data/coolify/proxy/dynamic/guirui-admin-users` (mode 644) and is read by
Traefik at `/traefik/dynamic/guirui-admin-users`.

Do not commit the credentials file or the users file.

To rotate the password: remove the remote users file and the local credentials
file, then re-run the apply script. To keep a chosen password, set
`GUIRUI_ADMIN_PASSWORD` before the re-run.

## Rollback

```bash
./infra/traefik/apply-guirui-security.sh --rollback
```

This removes `/data/coolify/proxy/dynamic/guirui-security.yaml`, keeps the
basic-auth users file and leaves the `guirui-access-verifier` container running
(it is harmless without the YAML; remove it with
`ssh root@100.108.164.107 docker rm -f guirui-access-verifier`), waits 2 seconds, and checks that
`https://guiruimatcha.com/us` and `https://backend.guiruimatcha.com/health`
return 200 again. The existing Docker routers take over immediately.

Manual equivalent:

```bash
ssh root@100.108.164.107 'rm -f /data/coolify/proxy/dynamic/guirui-security.yaml'
```

After rollback, the IP allowlist, Traefik basic auth, the origin-side Access
JWT check (staging is then protected only by Cloudflare Access at the edge, and
only if the Docker routers still serve it), edge rate limiting, and
Traefik response headers are gone. Application-level headers from a deployed
storefront/backend remain. Remove the users file separately only if you also
intend to disable basic auth permanently.

## Verify

```bash
./infra/verify-security.sh
./infra/verify-security.sh --rate-limit
```

The default run checks storefront/backend headers, backend admin 401,
authenticated `/app` headers (200, CSP, `X-Frame-Options: DENY`, HSTS, no
`X-Powered-By`), staging Cloudflare Access redirects (storefront, wholesale,
`staging-api` `/app` and `/auth/user`), staging bypass paths (`/health`,
`/hooks`, `/store/regions`), `security.txt`, HTTP-to-HTTPS redirect,
direct-origin 403/blocked, the Stripe webhook path both publicly and with a
direct `--resolve` request to the origin, edge TLS, and one unrelated service.
The authenticated `/app` check needs the basic-auth credentials, so a default
run without them reports that one check as failed.

Staging checks need no credentials. The authenticated staging check sends the
Access service token (`CF_ACCESS_CLIENT_ID`/`CF_ACCESS_CLIENT_SECRET`, or
`$HOME/.guirui-staging-access-token`) and expects `/us` to return 200 with
security headers; without a token it reports `BLOCKED`. The origin check sends
requests straight to the origin over Tailscale (`TAILSCALE_ORIGIN_IP`, default
`100.108.164.107`) with no JWT and with a bogus `Cf-Access-Jwt-Assertion`, and
expects 403 from the verifier. Off Tailscale it reports `BLOCKED`.

`--rate-limit` sends six authenticated requests to
`/auth/user/emailpass` and expects at least one 429. This intentionally consumes
the auth rate-limit budget for the source IP.

Credentials come from `GUIRUI_ADMIN_USER`/`GUIRUI_ADMIN_PASSWORD` or
`$HOME/.guirui-security-credentials`. The password is never printed.

Exit codes: `0` all pass, `1` at least one failed check, `2` no failures but
known blockers remain. The edge TLS checks report `BLOCKED` rather than `PASS`
until the Cloudflare zone settings are applied.

## Cloudflare zone hardening

```bash
export CF_API_TOKEN=...          # or CLOUDFLARE_API_KEY + CLOUDFLARE_EMAIL
./infra/cloudflare/secure-zone.sh          # dry run
./infra/cloudflare/secure-zone.sh --apply
```

The script changes:

- Minimum TLS version: `1.2`
- HSTS: enabled, `max_age=31536000`, include subdomains, preload `false`,
  nosniff `true`
- Always Use HTTPS: `on`

It saves the previous settings to
`infra/cloudflare/backups/guirui-zone-<UTC timestamp>.json` (git-ignored, mode
600) before any change, verifies by reading the settings back, and prints the
resulting values. The zone ID is
`28443bd9f7f30893136817ba3214bf30`; override with `CF_ZONE_ID` or `--zone`.

Exit codes: `0` applied and read-back comparison passed, `1` a patch or
comparison failed, `2` applied but comparison was skipped because neither
`jq` nor `python3` is available. Exit 2 does not claim verification.

Required token permission: **Zone -> Zone Settings -> Read and Edit** for the
`guiruimatcha.com` zone. The current local `cf` OAuth token and the server
`CF_DNS_API_TOKEN` are DNS-scoped and lack this permission. The API returns
403, and the script fails closed with this message. It does not attempt to
bypass permissions.

### Manual dashboard fallback

If no token with Zone Settings permission is available:

1. Log in to the Cloudflare dashboard and select the `guiruimatcha.com` zone.
2. **SSL/TLS -> Edge Certificates**.
3. Set **Minimum TLS Version** to **TLS 1.2** and save.
4. Set **HTTP Strict Transport Security (HSTS)** to **On** with:
   - Max Age: **12 months**
   - Include subdomains: **On**
   - Preload: **Off** (unless preload submission is explicitly approved)
   - Nosniff: **On**
5. **SSL/TLS -> Overview**, set **Always Use HTTPS** to **On**.
6. Re-run `./infra/cloudflare/secure-zone.sh` in dry-run mode to confirm the
   API now reports the expected values, then run
   `./infra/verify-security.sh`.

## Troubleshooting

- **Traefik parse error**: the apply script auto-restores the previous file.
  Check with
  `ssh root@100.108.164.107 'docker logs --since 2m coolify-proxy 2>&1 | grep -i guirui-security'`.
- **Admin or staging returns 403**: the source is not in the allowlist, or (on
  staging) the Access JWT was missing or invalid. Confirm the request is going
  through Cloudflare or Tailscale, then see the verifier troubleshooting above. A stale Cloudflare range
  list will block new Cloudflare edges; update the ranges in
  `guirui-security.yaml` and re-apply.
- **Admin basic auth fails**: confirm the credentials file exists and matches
  the server users file. The users file is intentionally retained on rollback.
- **Staging verifier problems**: see "The verifier container" above.
- **Webhook failures**: confirm the webhook routers still have only
  `guirui-common-headers`. The provider signature, not Traefik auth, is the
  authentication mechanism there.
- **429 during rate-limit testing**: expected. The window resets after one
  minute at the Traefik layer and after 15 minutes at the backend layer.
