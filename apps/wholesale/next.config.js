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

const { getContentSecurityPolicy } = require("./page-policy")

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
