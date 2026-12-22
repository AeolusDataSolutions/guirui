# Infrastructure Architecture & Environment Inspection

## 1. Executive Summary

This document records the empirical environment discovery and infrastructure baseline performed for the DTC e-commerce platform. It details both the local development toolchain and the production VPS (`zhenghe`) hosting Coolify, Docker containers, and network ingress.

---

## 2. Local Development Environment

| Component | Measured Version / Path | Status & Notes |
| :--- | :--- | :--- |
| **Operating System** | macOS (Darwin 24.6.0, Apple Silicon) | Verified |
| **Node.js** | Project pin: 22.x (`.nvmrc`; CI and Docker run Node 22). Machine, last checked 2026-11-25: v26.13.0 (Homebrew default), v24 (Homebrew `node@24`), v22.19.0 (`/usr/local/bin`, below the `>=22.22.0 <23` engines range) | Run the tests on Node 22: `brew install node@22` and put `/opt/homebrew/opt/node@22/bin` first on `PATH`. Node 22 reaches end of life on 2027-04-30; move `.nvmrc`, both Dockerfiles and `engines` to the next LTS together before then |
| **pnpm** | 9.15.2 | Monorepo package manager active |
| **Git** | 2.54.0 (Apple Git-157) | Initialized on `main` branch |
| **Docker** | 29.6.1 (build 8900f1d330) | Running locally |
| **Docker Compose** | 5.2.0 | Functional |
| **Tailscale** | 1.80.3 (`/usr/local/bin/tailscale`) | Connected to Tailnet |
| **Cloudflare CLI** | Wrangler 4.71.0 (`/opt/homebrew/bin/wrangler`) | `cloudflared` not installed; Wrangler present |

### Local Port Management & Conflict Prevention
- **Host Port 5432**: Occupied by a local PostgreSQL service (`PID 5938`).
- **Host Port 6379**: Occupied by a local Redis service (`PID 5927`).
- **Development Isolation**: The DTC local Docker Compose environment (`infra/docker-compose.dev.yml`) binds:
  - PostgreSQL container to host port **5434** (`POSTGRES_PORT=5434`).
  - Redis container to host port **6380** (`REDIS_PORT=6380`).
  - Named volumes `dtc_dev_pg_data` and `dtc_dev_redis_data` prevent collisions with existing system data.

---

## 3. Remote VPS Inspection: `zhenghe`

Connectivity was established read-only via Tailscale (`100.108.164.107` / `zhenghe-prod-vps`) over SSH using pre-configured public key authentication without modifying host configuration.

### 3.1 Host Specification & Resource Headroom

| Metric | Measured Value | Headroom Assessment |
| :--- | :--- | :--- |
| **Hostname** | `vps-2e9fe6b7` (`zhenghe-prod-vps`) | Stable |
| **OS & Kernel** | Ubuntu 24.04.4 LTS (Noble Numbat), Linux 6.8.0-138-generic x86_64 | Supported production LTS |
| **CPU** | 6 vCPUs (Intel Core Haswell 2.0GHz) | Low load (`0.58`, `0.79`, `0.87`). Plenty of capacity. |
| **RAM Total** | 11.0 GiB | Total physical memory |
| **RAM Used** | 6.2 GiB | Active across all existing services |
| **RAM Available** | **5.2 GiB** | **Safe headroom for DTC stack (Medusa API ~300MB, Worker ~250MB, Next.js ~200MB, Postgres ~150MB, Redis ~50MB).** |
| **Swap** | 4.0 GiB total (1.8 GiB free) | Active swap backing |
| **Root Disk** | 96 GB (`/dev/sda1`) | 53 GB used (55%), **44 GB available**. Sufficient for containers and local caches. |
| **Public IP** | `51.81.203.43` (IPv4) / `2604:2dc0:202:300::1e7e` (IPv6) | OVHcloud VPS |
| **Tailscale IP** | `100.108.164.107` | Dedicated administrative access channel |

### 3.2 Coolify Platform Configuration
- **Version**: `ghcr.io/coollabsio/coolify:4.0.0-beta.472`
- **Internal Stack**: Coolify Database (PostgreSQL 15), Coolify Redis (Redis 7), Coolify Realtime (`coollabsio/coolify-realtime:1.0.12`), Coolify Sentinel (`coollabsio/sentinel:1.0.2`).
- **Coolify UI Access**:
  - Bound internally to `100.108.164.107:8000` (Tailscale private channel).
  - Also proxied internally via `coolify.easterlies.consulting`.
- **Active Coolify Projects**:
  - `guiruimatcha-production` (UUID `pvih9cbfahjoloem1yi2aoy4`, App `b11dh9g87394wdi4mgccf52r`)
  - `zhenghe-staging` (ID 2)
  - `zhenghe-production` (ID 3)
  - `gracestowel-staging` (ID 4)
  - `gracestowel-production` (ID 5)
  - `alfred-personal-services` (ID 6)
  - `aviastination-staging` (ID 7)
  - `aviastination-production` (ID 8)
  - `triharder-staging` (ID 9)
  - `triharder-production` (ID 10)

### 3.3 Reverse Proxy & Ingress Layout
1. **Public Edge Proxy (`coolify-proxy`)**:
   - Container running Traefik v3.6.
   - Listens on `0.0.0.0:80` and `0.0.0.0:443` (TCP and UDP/HTTP3).
   - Manages Let's Encrypt certificates automatically via Traefik ACME (`/data/coolify/proxy/acme.json`).
   - Routes incoming public traffic to containers attached to the shared Docker network `coolify` based on Docker labels (`traefik.http.routers.<name>.rule=Host(...)`).
   - Dynamic router `/data/coolify/proxy/dynamic/coolify-deploy.yaml` routes `Host('backend.guiruimatcha.com') && PathPrefix('/api/v1/deploy')` with priority 2000 to internal `http://coolify:8080`, allowing GitHub Actions CI to trigger automated application deployments over public Cloudflare-proxied HTTPS with bearer token authentication without exposing Coolify UI or needing Tailscale on CI runners.
2. **Private Tailnet Proxy (`tailnet-proxy-caddy-1`)**:
   - Running Caddy 2 on `100.108.164.107:9080` (HTTP) and `100.108.164.107:9443` (HTTPS).
   - Serves internal management interfaces (`chat.easterlies.consulting`, `crm.easterlies.consulting`, `home.easterlies.consulting`, `coolify.easterlies.consulting`).
3. **Mail Services (`stalwart`)**:
   - Dedicated email server (`stalwartlabs/stalwart:v0.16`) binding ports `25`, `465`, `587`, `993`, `4190`, and `8081`.

---

## 4. Isolation & Safety Guarantees

In accordance with strict operating rules:
1. **Zero Impact on Existing Services**: No existing containers (`twenty`, `calcom`, `ghost`, `stalwart`, `invoiceninja`, `vaultwarden`, etc.) will be restarted, altered, or stopped.
2. **Private Network Isolation**: The DTC e-commerce stack runs inside its own isolated Docker bridge network (`dtc-network`), only exposing the storefront and backend API HTTP ports to Traefik on the `coolify` network.
3. **Internal Data Protection**: DTC PostgreSQL and Redis services do **not** publish ports to the public host interface or 0.0.0.0. They remain accessible only within internal container networks.
4. **Volume Namespace**: Persistent data uses uniquely scoped named volumes:
   - `dtc_prod_postgres_data`
   - `dtc_prod_redis_data`
   - `dtc_prod_medusa_uploads` (fallback when S3 is not active)

---

## 5. Domain, Edge & External Integrations

### 5.1 Domain & Cloudflare DNS (`guiruimatcha.com`)
- **Zone**: `guiruimatcha.com` (Zone ID `28443bd9f7f30893136817ba3214bf30`, Account ID `61ecdebdf79feeed43b7e74f65bf1ae8`).
- **Nameservers**: `laura.ns.cloudflare.com`, `lloyd.ns.cloudflare.com`.
- **DNS Records Configured**:
  - `A guiruimatcha.com` -> `51.81.203.43` (Proxied: true, TTL: 1)
  - `CNAME www.guiruimatcha.com` -> `guiruimatcha.com` (Proxied: true, TTL: 1)
  - `CNAME store.guiruimatcha.com` -> `guiruimatcha.com` (Proxied: true, TTL: 1)
  - `A backend.guiruimatcha.com` -> `51.81.203.43` (Proxied: true, TTL: 1)
  - `CNAME media.guiruimatcha.com` -> `public.r2.dev` (Proxied: true, Managed R2 Custom Domain)
- **SSL/TLS Mode**: Full (Strict) with Traefik Let's Encrypt certificates.

### 5.2 Cloudflare R2 Object Storage
- **Bucket Name**: `guirui-media`
- **Storage Class**: Standard (Location: `WNAM`)
- **Custom Domain**: `https://media.guiruimatcha.com`
- **S3 API Endpoint**: `https://61ecdebdf79feeed43b7e74f65bf1ae8.r2.cloudflarestorage.com`
- **Medusa v2 Integration**: Uses `@medusajs/file-s3` provider configured via `medusa-config.ts`.

### 5.3 Stripe Payments
- **Stripe Account**: Guirui Matcha sandbox (`acct_1USwtyIU14oOngge`)
- **Mode**: Test Mode
- **Webhook Endpoint**: `https://backend.guiruimatcha.com/hooks/payment/stripe_stripe`
- **Webhook Events**:
  - `payment_intent.succeeded`
  - `payment_intent.amount_capturable_updated`
  - `payment_intent.payment_failed`
- **Webhook ID**: `we_1USxsQIU14oOnggejCT8TZUV`

### 5.4 Service emails and newsletters

- Medusa renders service emails in the worker and submits them to Stalwart over authenticated TLS SMTP.
- listmonk runs separately and manages confirmed newsletter subscribers, unsubscribe, and campaigns. The storefront newsletter form still submits to Medusa.
- Staff access, staging capture, sender settings, and delivery troubleshooting are in the [email delivery runbook](runbooks/email-delivery.md).

### 5.5 Business Mail (`guiruimatcha.com`, self-hosted Stalwart)
- **Server**: the shared `stalwart` container on `zhenghe-prod-vps` (compose project in `/opt/stalwart`). `guiruimatcha.com` is a Stalwart domain alongside `easterlies.consulting`, `aeolusdata.solutions`, `zhenghe.space` and `triharder.fit`; it follows the `triharder.fit` pattern (manual DNS, automatic DKIM).
- **Mailboxes**:
  - `leon@guiruimatcha.com` (aliases: `postmaster@`, `abuse@`, `cafes@`) - owner and operations mailbox.
  - `support@guiruimatcha.com` (aliases: `hello@`, `info@`) - customer support. `hello@` and `cafes@` are the addresses shown on the storefront (`apps/storefront/src/lib/brand.ts`).
  - Catch-all: any other `@guiruimatcha.com` address is delivered to `leon@guiruimatcha.com` (Stalwart domain `catchAllAddress`).
  - Passwords live only on the VPS in `/opt/stalwart/guiruimatcha-<name>-password` (root, mode 600); never commit or paste them.
- **Cloudflare DNS (unproxied, TTL 300)**: `MX guiruimatcha.com -> mail.easterlies.consulting` (10), `TXT v=spf1 mx -all`, `TXT _dmarc` (`p=reject`, `rua=mailto:postmaster@guiruimatcha.com`), and two DKIM records `v1-ed25519-20261121._domainkey` and `v1-rsa-20261121._domainkey`. Proxied web records (`A`/`CNAME`) are untouched.
- **Client settings**: IMAPS `mail.easterlies.consulting:993`, SMTP submission `:465` (TLS) or `:587`; username is the full address.
- **Agent access**: the `mailbox` MCP on `mbp-2021` has accounts `leon_guirui` and `support_guirui` (JMAP over the tailnet, own credentials). When sending through it, always pass `from` explicitly: without it the provider creates a draft but never submits it.
- **Sender authentication**: SPF is `mx -all` and DMARC is `reject`, so verify SPF and DKIM alignment before using any external relay to send as this domain.

### 5.6 Search & SEO (storefront)
- **Canonical host**: the apex `https://guiruimatcha.com` (from `NEXT_PUBLIC_BASE_URL`). `www.` and `store.` are CNAMEs and 301-redirect to it via `redirects()` in `apps/storefront/next.config.js` (skipped on staging and non-https base URLs).
- **Canonical URLs**: every public page declares one canonical in the default-country form (`/us/...`, from `NEXT_PUBLIC_DEFAULT_REGION`), built by `apps/storefront/src/lib/util/seo.ts`.
- **robots.txt / sitemap.xml**: generated by `src/app/robots.ts` and `src/app/sitemap.ts` (sitemap revalidates hourly; products, collections and categories come from Medusa, and if Medusa is unreachable only the static pages are listed). Staging serves `Disallow: /` and an empty sitemap.
- **Private pages** (cart, checkout, account, order, verify-account) are `noindex` and disallowed in robots.txt.
- **Structured data**: Organization and WebSite JSON-LD in the root layout; Product + Offer JSON-LD on product pages.
- **Search Console**: either add the domain-level DNS TXT record Google gives you in Cloudflare, or set `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` to the HTML-tag token. Then submit `https://guiruimatcha.com/sitemap.xml`.

### 5.7 Retail refill subscriptions

| Setting | Where | Effect |
| --- | --- | --- |
| `NEXT_PUBLIC_SUBSCRIPTIONS_ENABLED` | Retail storefront build | Enables subscription management in the customer account. |
| `NEXT_PUBLIC_SUBSCRIPTION_ENROLLMENT_ENABLED` | Retail storefront build | Shows Subscribe & Save for eligible 30 g refills when management is enabled and Reorder has a variant offer. |
| `SUBSCRIPTION_ENROLLMENT_ENABLED` | Backend runtime | Allows new enrollments through Medusa. |
| `SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED` | Backend and retail storefront runtime | Enables sign-in by email code at subscription checkout and in subscription management. Requires Redis and transactional SMTP on the backend. |
| `SUBSCRIPTION_ENROLLMENT_COUNTRIES` | Backend and retail storefront runtime | Comma-separated shipping country codes for new enrollment. An empty list allows no countries. |
| `RETAIL_SUBSCRIPTION_EMAIL_ENABLED` | Worker runtime | Enables retail subscription lifecycle email with an active SMTP configuration. |
| `RETAIL_SUBSCRIPTION_EMAIL_START_AT` | Worker runtime | UTC timestamp for starting lifecycle notices, such as `2026-12-05T00:00:00Z`. Set it to the actual activation time to avoid sending historical notices. |
| `RETAIL_SUBSCRIPTION_NOTIFY_EMAIL` | Worker runtime | Staff inbox for failed-renewal alerts. Defaults to `hello@guiruimatcha.com`. Needs only `SMTP_ENABLED=true`. |

The switches require the exact value `true`. They default to off. In Medusa Admin, create variant-scoped offers for the approved 30 g refill SKUs and verify their cadence and discount. Subscribe & Save uses the selected variant on the cart, and Stripe saves the customer's card for off-session renewals.

A renewal that fails before payment, such as when the refill is out of stock, is tried 6 times: again after 1 hour, 6 hours, 1 day, 2 days and 3 days. Staff are emailed on the first failure and when the tries stop. After that, fix the cause and force the renewal in Medusa Admin under Subscriptions > Renewals. Failed payments follow the separate dunning schedule: the card is tried again up to 3 times, after 1, 3 and 7 days. When those tries end without success the case is `unrecovered`. The `pause-unpaid-subscriptions` job, which runs every 15 minutes whether or not email is enabled, then cancels that renewal's unpaid order, which frees its reserved stock, and pauses the subscription with the reason `payment_failed`. If the order has a paid or unsettled payment, the job logs an error naming the subscription and order and changes nothing, so a person can review it. When email is enabled, the customer gets one "Your Guirui refill subscription is paused" email for each pause, and no separate order-canceled email. On the account page they see a notice, add a new card or choose a saved one, and resume. Resuming a pause for a failed payment moves the next renewal forward by the subscription's cadence to the first date after today, so the missed refill is never charged and a new renewal is scheduled. This applies to resumes by the customer and by staff in Medusa Admin. Other pauses resume with the date they had.

To pause new enrollment, turn off the backend enrollment switch and rebuild the storefront with its enrollment switch off. Keep subscription management enabled so existing customers can use their accounts. Existing renewal schedules are managed separately in Medusa.

Set `SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED=true` on both the backend and the retail storefront in the same rollout. On staging, use the transactional SMTP recipient allowlist for test addresses. Verify that the emailed code works at checkout and from a signed-out subscription link. Keep email sign-in available for subscribers who enrolled without a password when pausing new enrollment.

Verify the staging build and rollout before enabling enrollment in production. In each approved shipping country, verify checkout, the off-session renewal in that country's Stripe sandbox, payment failure and recovery, and customer cancellation. See the [retail refill subscription plan](superpowers/plans/2026-12-04-retail-refill-subscriptions.md).

### 5.8 PostHog analytics and first-party landing attribution

- **First-party attribution (always active):** Storefront middleware and wholesale proxy record first-touch and last-touch UTM parameters, click IDs (`gclid`, `fbclid`, `ttclid`, `msclkid`), external `referrer_host`, `landing_path`, and ambassador `ref` in the session-only `_guirui_attr` cookie, then attach them to `cart.metadata.attribution` (copied onto placed orders and shown in Admin under **Acquisition**) and to wholesale, ambassador, and partnership submissions.
- **PostHog US Cloud (opt-in via env vars):** Set `NEXT_PUBLIC_POSTHOG_KEY` (retail + wholesale) and `POSTHOG_API_KEY` (backend + worker, with `POSTHOG_HOST=https://us.i.posthog.com`) in Coolify to enable cookieless client tracking (direct anonymous events via `/ingest/i/v0/e`, in-memory visit IDs, no session replay or autocapture, disabled on staging and on Do Not Track or Global Privacy Control) and server-side conversion events (`order_placed`, `wholesale_application_submitted`, `ambassador_application_submitted`, `partnership_inquiry_submitted`). Signed capability tokens in magic links are redacted before sending. Public page loads report rounded LCP and INP in milliseconds and CLS to three decimal places as `web_vital` with market, section and viewport class. Each metric uses its own random event identity. Server events run in subscribers with a per-conversion deduplication ID and no customer identifiers, attribution or promotion codes. Delivery is best effort. Use Medusa records for authoritative conversion counts. Staging disables server analytics and clears the keys. The browser’s `application_received` counts confirmation views, including reloads.
