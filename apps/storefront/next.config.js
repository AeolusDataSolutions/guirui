const path = require("path")

const checkEnvVariables = require("./check-env-variables")

checkEnvVariables()

/**
 * Medusa Cloud-related environment variables
 */
const S3_HOSTNAME = process.env.MEDUSA_CLOUD_S3_HOSTNAME
const S3_PATHNAME = process.env.MEDUSA_CLOUD_S3_PATHNAME

/**
 * Host canonicalisation. In production, www.<apex> and store.<apex> are
 * CNAMEs to the apex, so they permanently redirect to it (301; path and query are
 * preserved by Next). Skipped on staging, for non-https or localhost base URLs,
 * and when the configured base URL host is itself a www. host.
 */
const APEX_ALIAS_SUBDOMAINS = ["www", "store"]

function getApexRedirects() {
  if (process.env.NEXT_PUBLIC_DEPLOY_ENV === "staging") {
    return []
  }

  let baseUrl
  try {
    baseUrl = new URL(process.env.NEXT_PUBLIC_BASE_URL || "")
  } catch {
    return []
  }

  const apexHost = baseUrl.hostname
  if (
    baseUrl.protocol !== "https:" ||
    apexHost === "localhost" ||
    apexHost.startsWith("www.")
  ) {
    return []
  }

  const escapedApex = apexHost.replace(/\./g, "\\.")

  return APEX_ALIAS_SUBDOMAINS.map((subdomain) => ({
    source: "/:path*",
    has: [{ type: "host", value: `${subdomain}\\.${escapedApex}` }],
    destination: `https://${baseUrl.host}/:path*`,
    statusCode: 301,
  }))
}

const legacyRetailPaths = {
  "/products/01-mist-matcha": "/products/ceremonial-matcha",
  "/products/02-dew-matcha": "/products/ceremonial-matcha",
  "/products/03-grove-matcha": "/products/ceremonial-matcha",
  "/products/04-ridge-matcha": "/products/ceremonial-matcha",
  "/products/05-summit-matcha": "/products/ceremonial-matcha",
  "/products/tin-and-refill": "/products/ceremonial-matcha",
  "/products/06-ember-hojicha": "/products/roasted-hojicha",
  "/products/whisk-and-bowl-set": "/products/ritual-preparation-set",
  "/products/ritual-starter": "/products/ritual-preparation-set",
  "/products/bamboo-whisk": "/products/ritual-preparation-set",
  "/products/fanjingshan-flight": "/#lineup",
  "/find-your-matcha": "/#lineup",
  "/collections/the-ladder": "/#lineup",
  "/collections/sets": "/#lineup",
  "/quality": "/origin",
  "/store": "/#lineup",
}

/**
 * Printed QR codes on the café samples. Their URLs have no country prefix, unlike
 * every link on the site, so they can lead to the matching 1 kg wholesale page
 * while /us/products/... stays retail. Temporary, so print can be repointed later.
 */
const sampleQrPaths = {
  "/products/01-mist-matcha": "/products/mist-matcha-1kg",
  "/products/02-dew-matcha": "/products/dew-matcha-1kg",
  "/products/03-grove-matcha": "/products/grove-matcha-1kg",
  "/products/04-ridge-matcha": "/products/ridge-matcha-1kg",
  "/products/05-summit-matcha": "/products/summit-matcha-1kg",
  // The sample is printed 06; the wholesale label is 07 Ember.
  "/products/06-ember-hojicha": "/products/ember-hojicha-1kg",
}

// Same default as src/lib/wholesale-url.ts, which this file can't import.
const wholesaleOrigin = () =>
  (process.env.NEXT_PUBLIC_WHOLESALE_URL?.trim() ||
    "https://wholesale.guiruimatcha.com").replace(/\/+$/, "")

/** The Cafés page moved to the wholesale site. Temporary, so it can come back. */
const getCafeRedirects = () => [
  { source: "/cafes", destination: `${wholesaleOrigin()}/`, permanent: true },
  {
    source: "/:countryCode(\\w{2})/cafes",
    destination: `${wholesaleOrigin()}/:countryCode`,
    permanent: true,
  },
  {
    source: "/cafes/samples",
    destination: `${wholesaleOrigin()}/apply`,
    permanent: true,
  },
  {
    source: "/:countryCode(\\w{2})/cafes/samples",
    destination: `${wholesaleOrigin()}/:countryCode/apply`,
    permanent: true,
  },
]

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

function getContentSecurityPolicy() {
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
    `connect-src 'self' ${getBackendOrigin()} https://api.stripe.com https://*.stripe.com https://*.stripe.network https://cloudflareinsights.com`,
    "frame-src 'self' https://js.stripe.com https://hooks.stripe.com https://checkout.stripe.com https://*.stripe.com https://*.stripe.network https://www.google.com https://maps.google.com",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "upgrade-insecure-requests",
  ].join("; ")
}

// This repo's root. Without it, a git worktree inside another checkout makes Next
// pick the outer folder and track every checkout in it.
const REPO_ROOT = path.join(__dirname, "../..")

/**
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  output: "standalone",
  outputFileTracingRoot: REPO_ROOT,
  turbopack: { root: REPO_ROOT },
  htmlLimitedBots: /.*/,
  skipTrailingSlashRedirect: true,
  poweredByHeader: false,
  reactStrictMode: true,
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  async redirects() {
    return [
      ...getApexRedirects(),
      ...getCafeRedirects(),
      ...Object.entries(sampleQrPaths).map(([source, destination]) => ({
        source,
        destination: `${wholesaleOrigin()}${destination}`,
        permanent: false,
      })),
      ...Object.entries(legacyRetailPaths).map(([source, destination]) => ({
        source: `/:countryCode${source}`,
        destination: `/:countryCode${destination}`,
        permanent: true,
      })),
    ]
  },
  async rewrites() {
    const posthogRewrites = [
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

    const baseUrl = new URL(
      process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:8000"
    )
    if (!["localhost", "127.0.0.1"].includes(baseUrl.hostname)) {
      return posthogRewrites
    }

    // Local previews can use a backend whose browser CORS allowlist excludes localhost.
    const backend = new URL(
      process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000"
    )
    return [
      ...posthogRewrites,
      {
        source: "/api/local-catalog-search",
        destination: `${backend.origin}${backend.pathname.replace(/\/$/, "")}/store/search`,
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
      {
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
          },
        ],
      },
    ]
  },
  images: {
    loader: "custom",
    loaderFile: "./src/lib/cloudflare-image-loader.ts",
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
      },
      {
        protocol: "https",
        hostname: "*.s3.*.amazonaws.com",
      },
      {
        protocol: "https",
        hostname: "*.s3.amazonaws.com",
      },
      ...(S3_HOSTNAME && S3_PATHNAME
        ? [
            {
              protocol: "https",
              hostname: S3_HOSTNAME,
              pathname: S3_PATHNAME,
            },
          ]
        : []),
    ],
  },
}

module.exports = nextConfig
