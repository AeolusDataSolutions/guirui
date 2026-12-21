/**
 * Origin of the Medusa backend, used by the CSP connect-src directive.
 * Staging builds point NEXT_PUBLIC_MEDUSA_BACKEND_URL at the staging API, so the
 * origin is derived from the environment instead of being hard-coded.
 */
function getBackendOrigin() {
  try {
    return new URL(process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "").origin
  } catch {
    return "https://backend.guiruimatcha.com"
  }
}

// Next reads the request policy to nonce its bootstrap and streaming scripts.
// Static assets and redirects use the config fallback without a page nonce.
function getContentSecurityPolicy(nonce = "") {
  const inline = nonce ? `'nonce-${nonce}'` : "'unsafe-inline'"
  const debug = process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self' https://checkout.stripe.com",
    "frame-ancestors 'none'",
    "object-src 'none'",
    `script-src 'self' ${inline}${debug} https://js.stripe.com https://*.stripe.com https://*.stripe.network https://static.cloudflareinsights.com`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' ${getBackendOrigin()} https://api.stripe.com https://*.stripe.com https://*.stripe.network https://cloudflareinsights.com`,
    "frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com https://*.stripe.com https://*.stripe.network https://www.google.com https://maps.google.com",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "upgrade-insecure-requests",
  ].join("; ")
}

function preparePagePolicy(headers) {
  const nonce = btoa(crypto.randomUUID())
  const policy = getContentSecurityPolicy(nonce)
  headers.set("Content-Security-Policy", policy)
  return policy
}

module.exports = { getContentSecurityPolicy, preparePagePolicy }
