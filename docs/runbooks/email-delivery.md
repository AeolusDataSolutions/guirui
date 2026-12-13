# Email delivery

Medusa sends service mail through Stalwart. Listmonk sends newsletter opt-in and
campaign email through its own Stalwart credential. Medusa forwards signup
requests to Listmonk over the environment's Docker network.

## Listmonk resource

Use [the standalone Compose file](../../infra/docker-compose.listmonk.yml) and
[environment template](../../infra/listmonk.env.template) for separate staging and
production resources. The corresponding shop stack creates the application
network. The Coolify proxy provides the existing `coolify` network.

| Setting | Staging | Production |
| --- | --- | --- |
| `LISTMONK_PROJECT_NAME` | `guirui-listmonk-staging` | `guirui-listmonk-prod` |
| `LISTMONK_GUIRUI_NETWORK` | `dtc-staging-net` | `dtc-prod-net` |
| `LISTMONK_PUBLIC_HOST` | `newsletter-staging.guiruimatcha.com` | `newsletter.guiruimatcha.com` |
| `LISTMONK_ADMIN_PORT` | `19000` | `19001` |
| `LISTMONK_PROXY_NETWORK` | `coolify` | `coolify` |

1. Confirm the application network and `coolify` exist on the target host.
   Use a different generated `LISTMONK_DB_PASSWORD` for each instance. Keep
   secrets in the deployment environment. `LISTMONK_ADMIN_USER` and
   `LISTMONK_ADMIN_PASSWORD` are optional first-install settings. With them
   empty, complete the setup form through the tunnel immediately after startup.
2. Create the separate Compose resource in Coolify and let its Docker labels
   configure the proxy. Leave Coolify domain automation off for the Listmonk
   service so there is no host-wide router. Follow the existing
   [Cloudflare ingress setup](../cloudflare-ingress.md) for the new public
   hostname. Bypass cache for that hostname and exclude subscriber URLs from
   CDN access logging and analytics that retain paths or query strings.
3. Tunnel to the stage-specific port and visit `http://127.0.0.1:19000/admin/login`
   for staging, or use `19001` for production.

   ```sh
   ssh -N -L 19000:127.0.0.1:19000 <ssh-user>@<coolify-host>
   ```

4. Set **Settings → General → Root URL** to the environment's public HTTPS
   URL. Enable **Public subscription page**, **Send opt-in confirmation** and
   **Ask for double opt-in confirmation**. The first control also enables the
   internal signup API in v6.2.0, so the proxy filters out the hosted form
   independently. Turn off the public campaign archive. Keep the stock public
   appearance and use externally hosted images in campaigns.
5. In **Settings → Privacy**, enable **Disable tracking**, **Allow preference
   changes** and **Include List-Unsubscribe header**.
   Turn off individual tracking and recording opt-in IPs. Turn off the
   self-service export and deletion controls, whose endpoints are outside the
   public route allowlist. Staff can handle those requests through the admin.
   Leave the public-form CAPTCHA integrations off because the server-side
   Medusa request uses its own rate limit.
6. Create one **public**, **double opt-in** newsletter list per environment.
   Copy its UUID into the matching Medusa Coolify resource as
   `LISTMONK_NEWSLETTER_LIST_UUID`. The default `LISTMONK_URL` resolves to
   `http://guirui-listmonk:9000` on each application's own network. Set both
   settings explicitly when running Medusa outside Docker.

The HTTPS router publishes `GET` and `POST` for
`/subscription/optin/<subscriber-uuid>` and
`/subscription/<campaign-uuid>/<subscriber-uuid>`. The latter handles
preferences, manual unsubscribe, and one-click unsubscribe. Only the stock
page assets are additionally published. The router disables access logs and
sets `Cache-Control: no-store, private` and `Referrer-Policy: no-referrer`.
Traefik rejects every other path or method at the public hostname without
forwarding to Listmonk or recording it in access logs. This covers admin,
APIs (including `/api/public/subscription`), the hosted signup form,
tracking, archives, and uploads.
See [the pinned route definitions](https://github.com/knadh/listmonk/blob/v6.2.0/cmd/handlers.go).

Keep each resource's project name stable so redeploys reuse its private
PostgreSQL and uploads volumes. Before upgrading, back up the database with
`pg_dump` and back up the uploads volume through the host backup process.
Restrict access to both backups. The database contains SMTP settings and
subscriber records. Test restoring a backup into a separate instance with
capture-only SMTP before using it for recovery.

## SMTP and bounce handling

### Medusa service mail

In the shop's Coolify environment set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
`SMTP_PASSWORD`, and `SMTP_FROM`. Use the Stalwart submission hostname covered
by its TLS certificate and an authenticated service identity such as
`orders@guiruimatcha.com`. Set `SMTP_REPLY_TO` to the monitored support
mailbox. Port 465 uses implicit TLS. Other ports require STARTTLS, such as
587 where that listener is configured. Use the same settings for the server
and worker. Set `SMTP_ENABLED=true` after configuring the sender.

Set `SMTP_WHOLESALE_FROM`, such as `wholesale@guiruimatcha.com`, to send
wholesale applications, inquiries, orders, standing orders and company
members' password resets from their own address. All other mail uses
`SMTP_FROM`, and so does wholesale mail when the setting is empty. Both
addresses use the one `SMTP_USER` login, so Stalwart must allow that account
to send as each of them. Make the second address an alias of the account.

For staging, set `WHOLESALE_NOTIFY_EMAIL` to a controlled staff test inbox.
Partnership inquiries and ambassador applications are stored in Medusa (Admin →
Partnerships and Admin → Ambassadors) and also send a staff notice to
`PARTNERSHIP_NOTIFY_EMAIL` and `AMBASSADOR_NOTIFY_EMAIL`, both defaulting to
`hello@guiruimatcha.com`; set them to the same test inbox on staging.
Set `SMTP_ALLOWED_RECIPIENTS` to comma-separated complete test addresses,
including the staff inbox and buyer test accounts. Staging defaults to
`blocked@example.invalid` when the setting is empty or missing. Use separate
Stalwart credentials with an enforced recipient restriction for direct
staging delivery.

### Listmonk campaign mail

In **Settings → General**, set the default From address to the campaign
identity, such as `updates@guiruimatcha.com` in production.

Listmonk does not use Medusa's email layout. Before launch, add the company
address to its campaign template and its opt-in confirmation email, matching
`companyAddress` in `apps/backend/src/email/service-email-layout.tsx`.

In **Settings → SMTP**, enable one sender with the appropriate staging or
production Listmonk credential. Set the submission host, port 465, TLS mode
**TLS**, and **Login** authentication. Use **STARTTLS** for a 587 listener.
Keep **Skip TLS verification** off. If restricting SMTP routing by From
address, include every configured campaign From address and the default
sender used for opt-in messages. Set the SMTP server's **Custom headers**
to forward replies to support and request a dedicated bounce envelope.
Replace both placeholder addresses.

```json
[
  {"Reply-To": "support@example.invalid"},
  {"Return-Path": "newsletter-bounces@example.invalid"}
]
```

Set **Settings → Bounces** to enable bounce processing and add the dedicated
Stalwart POP3 bounce mailbox. Use its hostname, port 995, TLS with certificate
verification, mailbox credentials, and the same Return-Path address.
Keep the bounce webhook disabled. Listmonk removes processed messages
from this mailbox. Blocklist on the first hard bounce or complaint and verify
the account can submit mail with the configured bounce envelope sender.
Confirm delivery of a controlled test DSN and verify the subscriber is
excluded from subsequent sends. [Listmonk bounce handling](https://listmonk.app/docs/bounces/)

## Staging acceptance and production promotion

1. **Capture with Mailpit.** Run the sink on the staging application network
   with a DNS alias such as `guirui-mailpit`, a TLS certificate valid for
   that alias, SMTP authentication, and no relay or forwarding. Keep the web
   inbox on a localhost port and open it through SSH when needed. Use
   STARTTLS at Mailpit's SMTP port 1025 using `--smtp-require-starttls`,
   `--smtp-tls-cert` and `--smtp-tls-key`. Provide `--smtp-auth-file` so
   Mailpit advertises AUTH after STARTTLS and accepts the test credentials
   configured in each client. Trust the SMTP certificate chain in both
   clients. If using a private CA, install its root in the Listmonk container
   trust store and set `STAGING_SMTP_CA_FILE` in the staging shop to the
   absolute host path of the readable CA certificate and
   `STAGING_SMTP_CA_TARGET` to `/run/guirui/smtp-ca.pem`. The staging backend
   and worker mount that certificate read-only and add it to Node's trust.
   Mailpit capture verifies app transport, message content,
   and the subscriber flow.
   [Mailpit SMTP configuration](https://mailpit.axllent.org/docs/configuration/smtp/)
2. **Exercise the storefront and admin.** Use controlled fixtures for new
   wholesale applications, their staff notices and approval or rejection,
   partnership inquiries and ambassador applications with their staff notices,
   retail order and fulfillment or refund notices, and retail and wholesale
   password resets. Verify recipients and links in the sink, then repeat a
   delivery event and check for duplicates. Confirm a temporary SMTP failure
   leaves order or application state intact and an eligible retry delivers.
3. **Exercise newsletter consent.** Sign up through the actual storefront.
   Verify an unconfirmed subscriber is absent from regular campaign
   recipients. Open the opt-in link from Mailpit and verify GET shows the
   confirmation form and POST confirms the list membership. Send a staging
   campaign to the confirmed test inbox. Check both List-Unsubscribe
   headers, open the preferences page, and POST the actual one-click URL
   with `Content-Type: application/x-www-form-urlencoded` and
   `List-Unsubscribe=One-Click`. Check that delivery stops and a later
   storefront signup returns to pending until separately confirmed.
4. **Check public access.** Verify the stock CSS and the actual test subscriber
   pages load and carry the cache and referrer headers. Check that
   `/admin/login`, `/api/settings`, `/subscription/form` and POST
   `/api/public/subscription` are rejected by Traefik over public HTTPS. Confirm that the
   SSH tunnel still serves the admin and Medusa can post to the internal signup
   endpoint. Keep link tokens and recipient data out of copied test logs.
5. **Verify Stalwart delivery separately.** Configure the isolated staging
   Medusa SMTP identity in Stalwart with a per-recipient rule before switching.
   Set `SMTP_ALLOWED_RECIPIENT_DOMAINS` in staging from the approved Cloudflare
   zones and use the same exact domains in the Stalwart rule. Domains here do
   not include subdomains. The separate `SMTP_ALLOWED_RECIPIENTS` setting
   continues to authorize individual test addresses. Verify Stalwart rejects a
   recipient outside the allowlist after authenticating as staging Medusa.
   For a dedicated Listmonk delivery test, use its separate Stalwart
   credential with an exact-address recipient rule. Send only to the test list and
   run the bounce check using a controlled test address. Verify external inbox
   receipt, SMTP TLS, From and Reply-To, actual Return-Path, SPF/DKIM/DMARC
   alignment, PTR, and continued inbound delivery to Guirui mailboxes.
6. Verify the staging CI checks and live staging rollout before promoting.
   In production, use its independent sender credentials and subscriber
   database. Check the live storefront and public route restrictions before
   enabling real sends. For a delivery incident, set `SMTP_ENABLED=false` in
   Medusa or pause Listmonk campaigns as applicable. Reconcile ambiguous
   SMTP submissions by message ID against the Stalwart queue and logs
   before replaying.

Each environment starts with a fresh newsletter list and independent
credentials. [Release plan](../superpowers/plans/2026-12-03-email-integration.md)
