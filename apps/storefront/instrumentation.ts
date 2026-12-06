import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http"
import { resourceFromAttributes } from "@opentelemetry/resources"
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs"

const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim()
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim()

let hasWarnedMissingConfiguration = false

function warnMissingConfiguration(variable: string) {
  if (!hasWarnedMissingConfiguration && process.env.NODE_ENV !== "production") {
    hasWarnedMissingConfiguration = true
    console.warn(
      `${variable} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${variable} is configured`
    )
  }
}

export const loggerProvider =
  process.env.NEXT_RUNTIME === "nodejs" && token && host
    ? new LoggerProvider({
        resource: resourceFromAttributes({
          "service.name": "storefront",
        }),
        processors: [
          new BatchLogRecordProcessor({
            exporter: new OTLPLogExporter({
              url: `${host.replace(/\/$/, "")}/i/v1/logs`,
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
              timeoutMillis: 2000,
            }),
          }),
        ],
      })
    : null

if (process.env.NEXT_RUNTIME === "nodejs" && !loggerProvider) {
  warnMissingConfiguration(
    token ? "NEXT_PUBLIC_POSTHOG_HOST" : "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN"
  )
}

export const posthogOrderHelpLogger = loggerProvider?.getLogger(
  "posthog-order-help"
)

export function register() {}
