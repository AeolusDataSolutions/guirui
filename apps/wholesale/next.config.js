const path = require("path")

const createNextIntlPlugin = require("next-intl/plugin")
const checkEnvVariables = require("./check-env-variables")

checkEnvVariables()

function getAllowedDevOrigins() {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL
  if (!baseUrl) return undefined
  try {
    const { hostname } = new URL(baseUrl)
    return hostname && hostname !== "localhost" && hostname !== "127.0.0.1"
      ? [hostname]
      : undefined
  } catch {
    return undefined
  }
}

function getContentSecurityPolicy() {
  const backendOrigin = new URL(process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL)
    .origin

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self' https://checkout.stripe.com",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://js.stripe.com https://*.stripe.com https://*.stripe.network https://static.cloudflareinsights.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' ${backendOrigin} https://api.stripe.com https://*.stripe.com https://*.stripe.network https://cloudflareinsights.com`,
    "frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com https://*.stripe.com https://*.stripe.network https://www.google.com https://maps.google.com",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "upgrade-insecure-requests",
  ].join("; ")
}

// This repo's root. Without it, a git worktree inside another checkout makes Next
// pick the outer folder and track every checkout in it.
const REPO_ROOT = path.join(__dirname, "../..")

const allowedDevOrigins = getAllowedDevOrigins()

/** @type {import("next").NextConfig} */
const nextConfig = {
  ...(allowedDevOrigins ? { allowedDevOrigins } : {}),
  output: "standalone",
  outputFileTracingRoot: REPO_ROOT,
  turbopack: { root: REPO_ROOT },
  htmlLimitedBots: /.*/,
  skipTrailingSlashRedirect: true,
  poweredByHeader: false,
  reactStrictMode: true,
  experimental: {
    serverActions: {
      bodySizeLimit: "5mb",
    },
  },
  async rewrites() {
    return [
      {
        source: "/ingest/static/:path*",
        destination: "https://us-assets.i.posthog.com/static/:path*",
      },
      {
        source: "/ingest/decide",
        destination: "https://us.i.posthog.com/decide",
      },
      {
        source: "/ingest/:path*",
        destination: "https://us.i.posthog.com/:path*",
      },
    ]
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value:
              'camera=(), microphone=(), geolocation=(), payment=(self "https://js.stripe.com")',
          },
          {
            key: "Content-Security-Policy",
            value: getContentSecurityPolicy(),
          },
        ],
      },
    ]
  },
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: "http", hostname: "localhost" },
      { protocol: "https", hostname: "media.guiruimatcha.com" },
      { protocol: "https", hostname: "*.s3.*.amazonaws.com" },
      { protocol: "https", hostname: "*.s3.amazonaws.com" },
    ],
  },
}

module.exports = createNextIntlPlugin("./src/i18n/request.ts")(nextConfig)
