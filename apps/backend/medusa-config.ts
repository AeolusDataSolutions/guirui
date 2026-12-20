import { loadEnv, defineConfig, MedusaError, Modules, defineFileConfig } from '@medusajs/framework/utils'
import { createRequire } from 'module'
import path from 'path'
import { readSmtpConfig } from "./src/email/smtp"
import { assertSubscriptionEmailSignInConfig } from "./src/utils/subscription-email-sign-in/config"
import { lockingNamespace } from './src/utils/locking-namespace'
import { stripePaymentModuleProviders } from "./src/utils/stripe-providers"

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

// A mixed order starts several subscriptions, so the subscription -> order
// link must allow one order to hold many subscriptions. The add-on defines it
// one-dimensionally; disable that file and load ./src/links/subscription-order.ts
// instead. The table columns are unchanged, so existing links keep working.
const requireFromConfig = createRequire(__filename)
const reorderDirectory = path.dirname(requireFromConfig.resolve('@reorderjs/reorder/package.json'))
const reorderFile = (relative: string) => path.join(reorderDirectory, '.medusa/server/src', relative)
defineFileConfig({
  path: reorderFile('links/subscription-order.js'),
  isDisabled: () => true,
})

const modules: any[] = [
  { resolve: "./src/modules/product-review" },
  { resolve: "./src/modules/ambassador" },
  { resolve: "./src/modules/partnership" },
  { resolve: "./src/modules/company" },
  { resolve: "./src/modules/quote" },
  { resolve: "./src/modules/approval" },
  { resolve: "./src/modules/standing-order" },
  { resolve: "./src/modules/order-code" },
  { resolve: "./src/modules/cafe-offer" },
]

if (process.env.REDIS_URL) {
  modules.push({
    resolve: "@medusajs/medusa/event-bus-redis",
    key: Modules.EVENT_BUS,
    options: {
      redisUrl: process.env.REDIS_URL,
    },
  })
  modules.push({
    resolve: "@medusajs/medusa/workflow-engine-redis",
    key: Modules.WORKFLOW_ENGINE,
    options: {
      redis: {
        redisUrl: process.env.REDIS_URL,
      },
    },
  })
  // Shared locks. Without this, Medusa 2.x keeps locks in memory (defineConfig
  // only picks Redis on Medusa Cloud), so the separate server and worker
  // containers cannot see each other's locks: a Stripe webhook in the worker
  // and a checkout in the server could both complete the same cart.
  modules.push({
    resolve: "@medusajs/medusa/locking",
    key: Modules.LOCKING,
    options: {
      providers: [
        {
          resolve: "@medusajs/medusa/locking-redis",
          id: "locking-redis",
          is_default: true,
          options: {
            redisUrl: process.env.REDIS_URL,
            namespace: lockingNamespace(process.env),
          },
        },
      ],
    },
  })
}

// Passwordless subscription sign-in stores short-lived challenges and shared
// send/guess budgets in Redis. It is off by default; turning it on requires
// both Redis and a valid SMTP configuration, otherwise the app fails at boot.
// The existing event bus, workflow engine and locking providers above are not
// changed.
if (process.env.SUBSCRIPTION_EMAIL_SIGN_IN_ENABLED === "true") {
  assertSubscriptionEmailSignInConfig(process.env)
  modules.push({
    resolve: "@medusajs/medusa/cache-redis",
    key: Modules.CACHE,
    options: {
      redisUrl: process.env.REDIS_URL,
      namespace: `${lockingNamespace(process.env)}subscription-cache`,
    },
  })
}

// File module. Private uploads (order help photos) must never land in the
// public static directory. With S3 configured they go to the bucket. Without
// it, the local provider writes private files to a gitignored folder outside
// /static, which Medusa serves publicly.
if (process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY) {
  modules.push({
    resolve: "@medusajs/medusa/file",
    key: Modules.FILE,
    options: {
      providers: [
        {
          resolve: "@medusajs/file-s3",
          id: "s3",
          // Option names are snake_case, as read by @medusajs/file-s3.
          options: {
            file_url: process.env.S3_FILE_URL,
            access_key_id: process.env.S3_ACCESS_KEY_ID,
            secret_access_key: process.env.S3_SECRET_ACCESS_KEY,
            region: process.env.S3_REGION || "auto",
            bucket: process.env.S3_BUCKET,
            endpoint: process.env.S3_ENDPOINT,
          },
        },
      ],
    },
  })
} else {
  modules.push({
    resolve: "@medusajs/medusa/file",
    key: Modules.FILE,
    options: {
      providers: [
        {
          resolve: "@medusajs/medusa/file-local",
          id: "local",
          options: {
            private_upload_dir: path.join(process.cwd(), "private-uploads"),
          },
        },
      ],
    },
  })
}

// Fulfillment providers. The stock manual provider stays (id "manual", so
// existing shipping options keep provider manual_manual) next to Chit Chats
// (id chit-chats_chit-chats), which staff use to buy labels from the order
// page. It is always registered so the release script can create its shipping
// options anywhere; without CHIT_CHATS_CLIENT_ID and CHIT_CHATS_API_TOKEN every
// action fails with a "not configured" message.
modules.push({
  resolve: "@medusajs/medusa/fulfillment",
  key: Modules.FULFILLMENT,
  options: {
    providers: [
      { resolve: "@medusajs/medusa/fulfillment-manual", id: "manual" },
      { resolve: "./src/modules/chit-chats", id: "chit-chats" },
    ],
  },
})

const stripeProviders = stripePaymentModuleProviders(process.env)

if (stripeProviders.length) {
  modules.push({
    resolve: "@medusajs/medusa/payment",
    key: Modules.PAYMENT,
    options: {
      providers: stripeProviders,
    },
  })
}

// US sales tax from Stripe Tax. Opt-in: Stripe Tax must be activated in the
// Stripe Dashboard first. The built-in "system" provider stays registered, so
// regions keep working until the US region is switched over (see
// src/modules/us-sales-tax/README.md).
if (process.env.STRIPE_TAX_ENABLED === "true") {
  if (!process.env.STRIPE_API_KEY) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "STRIPE_TAX_ENABLED=true requires STRIPE_API_KEY (a secret key, or a restricted key with Tax read and write access)."
    )
  }
  modules.push({
    resolve: "@medusajs/medusa/tax",
    key: Modules.TAX,
    options: {
      providers: [
        {
          resolve: "./src/modules/us-sales-tax",
          id: "main",
          options: {
            apiKey: process.env.STRIPE_API_KEY,
          },
        },
      ],
    },
  })
}

if (readSmtpConfig()) {
  modules.push({
    resolve: "@medusajs/medusa/notification",
    key: Modules.NOTIFICATION,
    options: {
      providers: [
        {
          resolve: "@medusajs/medusa/notification-local",
          id: "local",
          options: { name: "Local Notification Provider", channels: ["feed"] },
        },
        {
          resolve: "./src/modules/notification-smtp",
          id: "smtp",
          options: { channels: ["email"] },
        },
      ],
    },
  })
}

// Hostnames the admin dev server (Vite) accepts, taken from ADMIN_CORS so a
// Tailscale or LAN address listed there can open the dashboard.
const adminAllowedHosts = Array.from(
  new Set(
    (process.env.ADMIN_CORS || "")
      .split(",")
      .map((origin) => {
        try {
          return new URL(origin.trim()).hostname
        } catch {
          return ""
        }
      })
      .filter(Boolean)
  )
)

module.exports = defineConfig({
  // Subscriptions (recurring refills). Open source, see docs.reorderjs.com.
  plugins: [{ resolve: "@reorderjs/reorder", options: {} }],
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    databaseDriverOptions: process.env.DATABASE_URL?.includes("sslmode=require")
      ? { connection: { ssl: { rejectUnauthorized: false } }, ssl: { rejectUnauthorized: false } }
      : { ssl: false, connection: { ssl: false } },
    redisUrl: process.env.REDIS_URL,
    workerMode: (process.env.MEDUSA_WORKER_MODE as any) || "shared",
    http: {
      storeCors: process.env.STORE_CORS || "http://localhost:8000,http://localhost:8001,http://localhost:3000",
      adminCors: process.env.ADMIN_CORS || "http://localhost:5173,http://localhost:9000",
      authCors: process.env.AUTH_CORS || "http://localhost:5173,http://localhost:9000,http://localhost:8000,http://localhost:8001",
      jwtSecret: process.env.JWT_SECRET || "supersecret_jwt_dtc_store_dev",
      cookieSecret: process.env.COOKIE_SECRET || "supersecret_cookie_dtc_store_dev",
    },
  },
  admin: {
    disable: process.env.DISABLE_MEDUSA_ADMIN === "true",
    // The admin is compiled when the Docker image is built, before the
    // container's runtime env exists. Leaving backendUrl unset makes the
    // dashboard call the origin it is served from, which is right on localhost,
    // a Tailscale or LAN address, staging and production (<api>/app).
    // MEDUSA_BACKEND_URL stays in use for server-side links such as emails.
    backendUrl: process.env.MEDUSA_ADMIN_BACKEND_URL || undefined,
    // mergeConfig() adds this to the bundler's own config, so return only the
    // override.
    vite: () =>
      adminAllowedHosts.length
        ? { server: { allowedHosts: adminAllowedHosts } }
        : {},
  },
  modules,
})
