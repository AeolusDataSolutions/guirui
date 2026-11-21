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

/**
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  output: "standalone",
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
    return getApexRedirects()
  },
  images: {
    unoptimized: true,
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
