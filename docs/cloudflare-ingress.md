# Cloudflare Ingress, DNS & Edge Protection Guide

## 1. Overview & Ingress Verification

Empirical inspection of host `zhenghe` confirmed that the server relies on direct public edge ingress rather than Cloudflare Tunnel:
- **Public IPv4**: `51.81.203.43`
- **Public IPv6**: `2604:2dc0:202:300::1e7e`
- **Edge Reverse Proxy**: Traefik v3.6 (`coolify-proxy`) listening on `0.0.0.0:80` and `0.0.0.0:443`.
- **Tunnel Status**: `cloudflared` is inactive and not installed as a container on the host.

Therefore, the established architecture utilizes **Cloudflare DNS Proxy (Orange Cloud)** routing traffic through Cloudflare's global edge network to Traefik on Zhenghe.

---

## 2. DNS Record Setup (`guiruimatcha.com`)

The zone `guiruimatcha.com` (Zone ID `28443bd9f7f30893136817ba3214bf30`) is configured with the following active DNS records:

| Type | Name | Content / Target | Proxy Status | TTL | Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A** | `guiruimatcha.com` (`@`) | `51.81.203.43` | Proxied (Orange Cloud) | Auto | Apex storefront domain |
| **CNAME**| `www` | `guiruimatcha.com` | Proxied (Orange Cloud) | Auto | WWW storefront alias |
| **CNAME**| `store` | `guiruimatcha.com` | Proxied (Orange Cloud) | Auto | Store subdomain alias |
| **A** | `backend` | `51.81.203.43` | Proxied (Orange Cloud) | Auto | Medusa API server & Admin |
| **CNAME**| `media` | `public.r2.dev` | Proxied (Orange Cloud) | Auto | Cloudflare R2 bucket (`guirui-media`) |

> [!NOTE]
> All records are active and proxied through Cloudflare edge. Traefik on Zhenghe VPS handles TLS certificates automatically via Let's Encrypt, with Cloudflare set to **Full (Strict)** SSL.

---

## 3. SSL/TLS Settings

1. **Encryption Mode**: **Full (Strict)**
   - Traefik automatically issues valid Let's Encrypt certificates via ACME challenge.
   - Cloudflare connects to Traefik over HTTPS on port 443 with strict certificate validation.
2. **Always Use HTTPS**: Enabled
3. **Minimum TLS Version**: `TLS 1.2` (TLS 1.3 Recommended).

---

## 4. Edge Caching Rules & Page Rules

Commerce websites require strict cache boundaries to avoid leaking customer cart sessions, order details, or customer PII.

### Rule 1: Static Asset Caching (Cache Everything)
- **Expression**: `(http.request.uri.path starts_with "/_next/static/") or (http.request.uri.path starts_with "/public/")`
- **Cache Level**: Cache Everything
- **Edge Cache TTL**: 1 month (`max-age=2592000`)
- **Browser Cache TTL**: 1 year (`max-age=31536000, immutable`)

### Rule 2: Bypass Cache for Dynamic & Authenticated Endpoints
- **Expression**:
  ```
  (http.request.uri.path starts_with "/store/carts") or
  (http.request.uri.path starts_with "/store/orders") or
  (http.request.uri.path starts_with "/store/customer") or
  (http.request.uri.path starts_with "/auth") or
  (http.request.uri.path starts_with "/app") or
  (http.request.uri.path starts_with "/admin") or
  (http.cookie contains "_medusa_cart_id") or
  (http.cookie contains "connect.sid")
  ```
- **Action**: Bypass Cache (Never cache)

---

## 5. Security & WAF Protection

1. **Card Testing Mitigation (Rate Limiting)**:
   - Route: `POST /store/carts/*/payment-sessions` and `POST /store/carts/*/complete`
   - Threshold: Limit to 10 requests per minute per IP.
2. **Bot Fight Mode**:
   - Enable Cloudflare Bot Management / Bot Fight Mode to filter out scrapers and credential-stuffing attacks.
3. **Medusa Admin Isolation**:
   - Restrict `/app` and `/admin` routes using Cloudflare Zero Trust (Access) or require Tailscale VPN connection.
