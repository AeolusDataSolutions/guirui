# Security Remediation Plan — guiruimatcha.com

Status: in progress
Owner: orchestrator (review), implementer subagents (code/config)
Target hosts: `guiruimatcha.com`, `www.guiruimatcha.com`, `store.guiruimatcha.com`, `backend.guiruimatcha.com`, `staging.guiruimatcha.com`, `staging-api.guiruimatcha.com`
Host: `zhenghe` (`root@100.108.164.107` over Tailscale, public `51.81.203.43`)
Cloudflare zone: `28443bd9f7f30893136817ba3214bf30`

## Context

The authorized assessment found:

1. High: origin IP is directly reachable, bypassing Cloudflare for all guirui hostnames.
2. Medium: Cloudflare edge offers TLS 1.0/1.1 and 3DES; production SWEET32 confirmed.
3. Medium: HSTS missing.
4. Medium: security headers/CSP missing.
5. Medium: no auth rate limiting.
6. Medium: staging publicly accessible.
7. Low: admin UI exposed at `/app`.
8. Low: `_medusa_cache_id` cookie missing `Secure`/`HttpOnly`/`SameSite`.
9. Low: HTTP not redirected to HTTPS.
10. Info: version disclosure, missing `security.txt`, CAA/OCSP.

## Global constraints

- Scope every change to the guirui hostnames above. Do not alter other services, other Traefik routers, mail/SSH, Coolify, or the shared proxy beyond adding one guirui-specific dynamic file.
- The existing `coolify-deploy.yaml` router (`Host(backend.guiruimatcha.com) && PathPrefix(/api/v1/deploy)`, priority 2000) must keep working for GitHub Actions. Do not block it.
- Preserve the existing Docker routers as fallback. Add higher-priority file-provider routers only for guirui hostnames so rollback is deleting one file.
- Do not commit secrets, passwords, API tokens, or generated basic-auth hashes. Generate them on the host or in a git-ignored file.
- Do not run production deployments or merge to `main` without orchestrator review and explicit approval.
- Use `set -euo pipefail` in shell scripts. Validate YAML and shell syntax before applying.
- Keep changes minimal and reversible. Record rollback commands.

## Task 1: Storefront security headers, cookie flags, and security.txt

Files:
- `apps/storefront/next.config.js`
- `apps/storefront/src/middleware.ts`
- `apps/storefront/public/.well-known/security.txt`

Requirements:

1. In `next.config.js`:
   - Set `poweredByHeader: false`.
   - Add `async headers()` returning one rule for `source: "/:path*"` with:
     - `Strict-Transport-Security: max-age=31536000; includeSubDomains`
     - `X-Content-Type-Options: nosniff`
     - `X-Frame-Options: DENY`
     - `Referrer-Policy: strict-origin-when-cross-origin`
     - `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(self "https://js.stripe.com")`
     - `Content-Security-Policy` with:
       ```
       default-src 'self'; base-uri 'self'; form-action 'self' https://checkout.stripe.com; frame-ancestors 'none'; object-src 'none'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com https://*.stripe.com https://*.stripe.network https://static.klaviyo.com https://*.klaviyo.com; style-src 'self' 'unsafe-inline' https://*.klaviyo.com; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' <MEDUSA_BACKEND_ORIGIN> https://api.stripe.com https://*.stripe.com https://*.stripe.network https://*.klaviyo.com; frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com https://*.stripe.com https://*.stripe.network https://*.klaviyo.com; worker-src 'self' blob:; manifest-src 'self'; upgrade-insecure-requests
       ```
     - `<MEDUSA_BACKEND_ORIGIN>` must be derived from `process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL` with a fallback of `https://backend.guiruimatcha.com`. Do not hard-code only production, because staging builds use `https://staging-api.guiruimatcha.com`.
   - Keep `output: "standalone"` and existing image config unchanged.

2. In `src/middleware.ts`, when setting `_medusa_cache_id`, set:
   - `path: "/"`
   - `maxAge: 60 * 60 * 24`
   - `httpOnly: true`
   - `sameSite: "lax"`
   - `secure: process.env.NODE_ENV === "production"`
   The cookie is only read server-side in `src/middleware.ts` and `src/lib/data/cookies.ts`, so `HttpOnly` is safe.

3. Add `apps/storefront/public/.well-known/security.txt`:
   ```
   Contact: mailto:hello@guiruimatcha.com
   Expires: 2027-11-23T00:00:00.000Z
   Preferred-Languages: en
   Canonical: https://guiruimatcha.com/.well-known/security.txt
   ```

Acceptance:
- `pnpm --filter @dtc/storefront typecheck` passes.
- `pnpm --filter @dtc/storefront build` passes.
- `next.config.js` includes `poweredByHeader: false` and all headers above.
- No `X-Powered-By` remains from Next.js in the built config.
- Cookie flags are set exactly as above.
- `security.txt` is present and contains `Contact` and `Expires`.
- Only storefront files changed.

## Task 2: Backend security middleware, rate limiting, and security.txt

Files:
- `apps/backend/src/api/middlewares.ts`

Requirements:

1. Import `MedusaRequest` and `MedusaResponse` from `@medusajs/framework/http`. Keep the existing `defineMiddlewares` export and existing routes intact.
2. Add a global security middleware applied to all routes:
   - `res.removeHeader("X-Powered-By")`
   - `X-Content-Type-Options: nosniff`
   - `X-Frame-Options: DENY`
   - `Referrer-Policy: strict-origin-when-cross-origin`
   - `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(self "https://js.stripe.com")`
   - `Strict-Transport-Security: max-age=31536000; includeSubDomains`
   - For paths starting with `/app` or `/admin`, also set:
     ```
     Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https:; style-src 'self' 'unsafe-inline' https:; img-src 'self' data: blob: https:; font-src 'self' data: https:; connect-src 'self' https:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'
     ```
3. Add an in-memory fixed-window rate limiter for auth routes:
   - Window: 15 minutes.
   - Normal auth routes (`/auth/*`, `/admin/auth/*`): 20 requests per IP per window.
   - Admin auth routes (`/auth/user/*`, `/admin/auth/*`): 5 requests per IP per window.
   - Key by `CF-Connecting-IP` first (first comma-separated value), then `req.ip`, then `"unknown"`.
   - Skip `OPTIONS`.
   - On limit: `429` JSON `{ "type": "rate_limit", "message": "Too many authentication attempts. Try again later." }` with `Retry-After`.
   - Prune expired buckets when the map grows beyond 10,000 entries. Do not use an unbounded map.
   - Apply the normal limiter to `/auth/*` and `/admin/auth/*`; apply the stricter limiter to `/auth/user/*` and `/admin/auth/*`. Do not apply basic auth here; Traefik handles admin basic auth.
4. Add a `/.well-known/security.txt` response:
   - Content same as the storefront file.
   - `Content-Type: text/plain; charset=utf-8`
   - `Cache-Control: public, max-age=3600`
   - GET only; other methods fall through to the normal 404/method handling.
5. Order the middleware routes so the global security middleware runs first. Keep existing `/store/search`, `/store/newsletter`, and `/store/cafe-inquiry` routes.

Acceptance:
- `pnpm --filter @dtc/backend typecheck` passes.
- `pnpm --filter @dtc/backend build` passes.
- Existing routes remain unchanged.
- The middleware uses only existing dependencies; do not add packages.
- No secrets or credentials in code.
- Only `apps/backend/src/api/middlewares.ts` changed.

## Task 3: Traefik per-host security config and scripted apply

Files:
- `infra/traefik/guirui-security.yaml`
- `infra/traefik/apply-guirui-security.sh`
- `infra/traefik/README.md`
- `infra/cloudflare/secure-zone.sh`
- `infra/verify-security.sh`
- `.gitignore` (add generated secrets/backups)

Requirements for `guirui-security.yaml`:

- File-provider HTTP config. Do not edit `coolify-deploy.yaml`, `default_redirect_503.yaml`, or other dynamic files.
- Middlewares:
  - `guirui-cloudflare-ipallow`: `ipAllowList` with the current Cloudflare IPv4/IPv6 ranges, plus `100.64.0.0/10` (Tailscale), `fd7a:115c:a1e0::/48` (Tailscale IPv6), `127.0.0.1/32`, `::1/128`.
  - `guirui-common-headers`: `headers` with `stsSeconds: 31536000`, `stsIncludeSubdomains: true`, `stsPreload: false`, `contentTypeNosniff: true`, `frameDeny: true`, `referrerPolicy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(self "https://js.stripe.com")`, and `X-Powered-By: ""` as custom response headers. The empty `X-Powered-By` removes the Express header on `/app`, which Medusa serves before API middleware.
  - `guirui-admin-csp`: `headers` adding the admin CSP from Task 2.
  - `guirui-auth-ratelimit`: `rateLimit` average 20, burst 40, period 1m, `sourceCriterion.requestHeaderName: CF-Connecting-IP` (Traefik v3.7 schema).
  - `guirui-admin-ratelimit`: `rateLimit` average 5, burst 10, period 1m, same source criterion.
  - `guirui-admin-auth`: `basicAuth` with `usersFile: /traefik/dynamic/guirui-admin-users`.
  - `guirui-https-redirect`: `redirectScheme` to https, permanent.
- Routers (file provider, priorities below the existing deploy router 2000):
  - `guirui-storefront-https`: `Host(guiruimatcha.com) || Host(www...) || Host(store...)`, service `dtc-storefront@docker`, middlewares ipallow + common headers, TLS letsencrypt, priority 1000.
  - `guirui-backend-api-https`: `Host(backend...)`, service `dtc-backend@docker`, ipallow + common headers, priority 900.
  - `guirui-backend-webhooks`: `Host(backend...) && PathPrefix('/hooks')`, service `dtc-backend@docker`, common headers only (NO ipallow, NO basic auth), priority 1400. This is required so Stripe/Faire webhooks, which do not come from Cloudflare, keep working; they are authenticated by provider signatures. Add a README note not to add basic auth here.
  - `guirui-backend-admin`: `Host(backend...) && (PathPrefix('/app') || PathPrefix('/admin'))`, service `dtc-backend@docker`, ipallow + common + admin-auth + admin-csp, priority 1100.
  - `guirui-backend-admin-auth`: `Host(backend...) && (PathPrefix('/auth/user') || PathPrefix('/admin/auth'))`, service `dtc-backend@docker`, ipallow + common + admin-auth + admin-ratelimit, priority 1300.
  - `guirui-backend-customer-auth`: `Host(backend...) && PathPrefix('/auth/customer')`, service `dtc-backend@docker`, ipallow + common + auth-ratelimit, priority 1300.
  - `guirui-staging-storefront`: `Host(staging...)`, service `dtc-staging-storefront@docker`, ipallow + common + admin-auth, priority 1000.
  - `guirui-staging-api`: `Host(staging-api...)`, service `dtc-staging-backend@docker`, ipallow + common, priority 900.
  - `guirui-staging-api-webhooks`: `Host(staging-api...) && PathPrefix('/hooks')`, service `dtc-staging-backend@docker`, common headers only (NO ipallow, NO basic auth), priority 1400. Keeps Stripe test webhooks working.
  - `guirui-staging-api-admin`: `Host(staging-api...) && (PathPrefix('/app') || PathPrefix('/admin'))`, service `dtc-staging-backend@docker`, ipallow + common + admin-auth + admin-csp, priority 1100.
  - `guirui-staging-api-admin-auth`: `Host(staging-api...) && (PathPrefix('/auth/user') || PathPrefix('/admin/auth'))`, service `dtc-staging-backend@docker`, ipallow + common + admin-auth + admin-ratelimit, priority 1300.
  - `guirui-staging-api-customer-auth`: `Host(staging-api...) && PathPrefix('/auth/customer')`, service `dtc-staging-backend@docker`, ipallow + common + auth-ratelimit, priority 1300.
  - `guirui-http-redirect`: HTTP entrypoint, all six guirui hosts, service `guirui-noop`, `guirui-https-redirect`, priority 1000.
- Define `guirui-noop` load balancer with empty servers for the redirect router.
- The rules must not match non-guirui hosts. The existing deploy router at priority 2000 must still win for `/api/v1/deploy`.

Requirements for `apply-guirui-security.sh`:
- `set -euo pipefail`.
- Defaults: `REMOTE=root@100.108.164.107`, `DYNAMIC_DIR=/data/coolify/proxy/dynamic`, `AUTH_FILE=guirui-admin-users`.
- Generate a basic-auth user file if absent:
  - `GUIRUI_ADMIN_USER` default `guirui-admin`.
  - Generate a random 24-char password with `openssl rand -base64 32 | tr -dc 'A-Za-z0-9' | head -c 24`.
  - Hash with `openssl passwd -apr1`.
  - Write credentials to `$HOME/.guirui-security-credentials` mode 600, and print only the path.
  - Install the user file on the server mode 644 at `$DYNAMIC_DIR/guirui-admin-users`.
- Copy `guirui-security.yaml` to a temporary path on the server with `scp`, back up any existing file with a timestamp, then atomically `mv` the temp file into `$DYNAMIC_DIR` so Traefik never reads a partial file.
- Do not restart Coolify or the proxy; rely on the file watcher. Wait 2 seconds, then check `docker logs --since 15s coolify-proxy` for parse errors. If a parse error references `guirui-security.yaml`, automatically remove the new file, restore the backup if present, and exit non-zero. The existing Docker routers remain the fallback, so the site stays up if the file is rejected.
- Rollback command documented and implemented as `--rollback`: remove the YAML, keep the users file, and verify public routes recover.
- Idempotent: re-running updates the YAML but does not regenerate the password if the credentials file exists.

Requirements for `infra/cloudflare/secure-zone.sh`:
- `set -euo pipefail`.
- Zone ID fixed to `28443bd9f7f30893136817ba3214bf30` (allow override).
- Auth: `CF_API_TOKEN` Bearer, or `CLOUDFLARE_API_KEY` + `CLOUDFLARE_EMAIL` global-key headers. Never print the values.
- Default dry-run; require `--apply` to change anything.
- GET and save current `min_tls_version`, `security_header`, `always_use_https` to `infra/cloudflare/backups/guirui-zone-<timestamp>.json` (git-ignored).
- With `--apply`:
  - `PATCH /zones/$ZONE_ID/settings/min_tls_version` value `"1.2"`.
  - `PATCH /zones/$ZONE_ID/settings/security_header` value `{"strict_transport_security":{"enabled":true,"max_age":31536000,"include_subdomains":true,"preload":false,"nosniff":true}}`.
  - `PATCH /zones/$ZONE_ID/settings/always_use_https` value `"on"`.
- Verify by GET after patch and print the resulting values.
- If auth is missing or the API returns 403, print a clear message that a token with `Zone Settings:Edit` is required. Do not attempt to bypass permissions.
- As of this assessment, the local `cf` OAuth token and the server `CF_DNS_API_TOKEN` both lack `Zone Settings:Read/Edit`. The script must fail closed with a clear message, and the README must list the exact Cloudflare dashboard steps as the fallback.

Requirements for `infra/verify-security.sh`:
- `set -euo pipefail`.
- Checks (each PASS/FAIL, exit non-zero on any FAIL):
  - `https://guiruimatcha.com/us` is 200 and has HSTS, CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`.
  - `https://backend.guiruimatcha.com/health` is 200 and has HSTS/nosniff/frame/referrer/permissions, and no `X-Powered-By`.
  - `https://backend.guiruimatcha.com/app` returns 401 with `WWW-Authenticate: Basic`.
  - With basic-auth credentials, `https://backend.guiruimatcha.com/app` returns 200 and carries CSP, `X-Frame-Options: DENY`, HSTS, and no `X-Powered-By`. This proves the edge covers `/app`, which the backend middleware cannot reach.
  - `https://staging.guiruimatcha.com/` returns 401 with `WWW-Authenticate: Basic`.
  - `https://guiruimatcha.com/.well-known/security.txt` is 200 text/plain.
  - `http://guiruimatcha.com/` returns a 301/308 to `https://`.
  - Direct origin `curl --resolve guiruimatcha.com:443:51.81.203.43 https://guiruimatcha.com/us` returns 403 (or connection blocked).
  - `POST https://backend.guiruimatcha.com/hooks/payment/stripe_stripe` is not blocked by the Traefik IP allowlist: the response must not be a Traefik 403. A provider-signature error (400/401/500) is acceptable and expected. This protects the Stripe/Faire webhook exception.
  - `testssl.sh --fast https://guiruimatcha.com` reports TLS 1.0/1.1 and 3DES/SWEET32 as not offered/not vulnerable. This requires the Cloudflare zone setting; if it has not been applied, mark it as a known blocker rather than a pass. Fallback if testssl.sh is unavailable: `openssl s_client -connect guiruimatcha.com:443 -servername guiruimatcha.com -tls1_1` and inspect the negotiated `Protocol:` line; do not treat an ignored flag as a pass.
  - A non-guirui service (default `https://coolify.easterlies.consulting`) returns any status below 500.
- Optional `--rate-limit`: send 6 requests with basic auth to `https://backend.guiruimatcha.com/auth/user/emailpass` and expect at least one 429. Use random emails. Do not run by default.
- Read basic-auth credentials from `GUIRUI_ADMIN_USER` / `GUIRUI_ADMIN_PASSWORD` if set, otherwise source `$HOME/.guirui-security-credentials` (mode 600). Never print the password.

Acceptance:
- `bash -n` passes for all scripts.
- YAML parses with Python or Ruby.
- No secrets or generated credentials are committed.
- `.gitignore` covers `infra/cloudflare/backups/`, `*.local`, `guirui-admin-users`, and local credential files.
- README documents apply/rollback, required credentials, and the fact that only guirui routers are affected.

## Task 4: Final review and verification package

- Review the combined diff for scope, security, and unintended effects.
- Confirm every change is limited to the guirui hostnames and the files listed above.
- Confirm no other Traefik dynamic files or services are modified.
- Confirm the existing `coolify-deploy` router at priority 2000 is not shadowed.
- Confirm no secrets are committed.
- Run `pnpm lint`, `pnpm typecheck`, `pnpm --filter @dtc/storefront build`, and `pnpm --filter @dtc/backend build` in the worktree.
- Produce a short report with: files changed, tests run, residual risks, deployment order, rollback steps.

## Task 5: Apply Traefik config and Cloudflare settings (orchestrator)

- Baseline: capture public and other-service status, direct-origin status, and current headers.
- Apply `infra/traefik/apply-guirui-security.sh`.
- Verify public routes, direct-origin 403, staging/admin 401, headers, HTTP redirect, and one unrelated service.
- If any check fails, run `--rollback` and restore the baseline.
- Run `infra/cloudflare/secure-zone.sh --apply` only if a credential with `Zone Settings:Edit` is available; otherwise report the exact blocked actions. The local `cf` OAuth token has `zone:read`, `dns_records:edit`, and `access:write`, but not `Zone Settings:Read/Edit`; the server `CF_DNS_API_TOKEN` is also DNS-only. Manual dashboard fallback: SSL/TLS → Edge Certificates → Minimum TLS Version = TLS 1.2; HSTS = enabled, 12 months, include subdomains, preload off unless approved; SSL/TLS → Overview → Always Use HTTPS = On.
- Verify CAA with `dig @laura.ns.cloudflare.com CAA guiruimatcha.com`. Cloudflare-managed CAA records already cover `letsencrypt.org`, `pki.goog`, `digicert.com`, `ssl.com`, and `comodoca.com`; do not add duplicate user-managed records. The earlier testssl “CAA not offered” was a false negative. Temporary records created during verification were removed.
- Re-run `infra/verify-security.sh` and `testssl.sh --fast` for `guiruimatcha.com` and `staging.guiruimatcha.com`.

## Task 6: Deploy code changes and verify (orchestrator)

- Push the feature branch and open a PR to `staging`; let CI run.
- Deploy staging; verify headers, cookie flags, security.txt, rate limiting, and basic auth on staging.
- After review and approval, merge to `main` for production; verify production.
- If anything regresses, revert the commit or redeploy the previous Coolify release, and remove the Traefik dynamic file if the proxy is the cause.
