import { loadEnv, defineConfig, Modules } from '@medusajs/framework/utils'

loadEnv(process.env.NODE_ENV || 'development', process.cwd())

const modules: any[] = []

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
}

if (process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY) {
  modules.push({
    resolve: "@medusajs/medusa/file",
    key: Modules.FILE,
    options: {
      providers: [
        {
          resolve: "@medusajs/file-s3",
          id: "s3",
          options: {
            fileUrl: process.env.S3_FILE_URL,
            accessKeyId: process.env.S3_ACCESS_KEY_ID,
            secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
            region: process.env.S3_REGION || "auto",
            bucket: process.env.S3_BUCKET,
            endpoint: process.env.S3_ENDPOINT,
            additionalStudioHeaders: {},
          },
        },
      ],
    },
  })
}

if (process.env.STRIPE_API_KEY) {
  modules.push({
    resolve: "@medusajs/medusa/payment",
    key: Modules.PAYMENT,
    options: {
      providers: [
        {
          resolve: "@medusajs/payment-stripe",
          id: "stripe",
          options: {
            apiKey: process.env.STRIPE_API_KEY,
            webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
            // Cards plus the wallets enabled in the Stripe Dashboard (Apple Pay,
            // Google Pay, Link) in one Payment Element.
            automaticPaymentMethods: true,
            // Charge when the order is placed. Without this, payments are only
            // authorized and must be captured in Medusa Admin before the
            // authorization expires (7 days for cards).
            capture: true,
          },
        },
      ],
    },
  })
}

module.exports = defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    databaseDriverOptions: process.env.DATABASE_URL?.includes("sslmode=require")
      ? { connection: { ssl: { rejectUnauthorized: false } }, ssl: { rejectUnauthorized: false } }
      : { ssl: false, connection: { ssl: false } },
    redisUrl: process.env.REDIS_URL,
    workerMode: (process.env.MEDUSA_WORKER_MODE as any) || "shared",
    http: {
      storeCors: process.env.STORE_CORS || "http://localhost:8000,http://localhost:3000",
      adminCors: process.env.ADMIN_CORS || "http://localhost:5173,http://localhost:9000",
      authCors: process.env.AUTH_CORS || "http://localhost:5173,http://localhost:9000,http://localhost:8000",
      jwtSecret: process.env.JWT_SECRET || "supersecret_jwt_dtc_store_dev",
      cookieSecret: process.env.COOKIE_SECRET || "supersecret_cookie_dtc_store_dev",
    },
  },
  admin: {
    disable: process.env.DISABLE_MEDUSA_ADMIN === "true",
    backendUrl: process.env.MEDUSA_BACKEND_URL || "http://localhost:9000",
  },
  modules,
})
