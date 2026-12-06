import { createHash } from "node:crypto"
import { PostHog } from "posthog-node"

const DEFAULT_POSTHOG_HOST = "https://us.i.posthog.com"

type LoggerLike = {
  warn?: (msg: string) => void
}

export function isServerPostHogEnabled(): boolean {
  return Boolean(process.env.POSTHOG_API_KEY?.trim())
}

/** Hashes email or other sensitive identifiers into an opaque distinctId. */
export function pseudonymousDistinctId(prefix: string, rawId: string): string {
  const hash = createHash("sha256")
    .update(rawId.trim().toLowerCase())
    .digest("hex")
    .slice(0, 24)
  return `${prefix}_${hash}`
}

export async function captureServerEvent(
  input: {
    distinctId: string
    event: string
    properties?: Record<string, unknown>
  },
  logger?: LoggerLike
): Promise<void> {
  const apiKey = process.env.POSTHOG_API_KEY?.trim()
  if (!apiKey) return

  const host = process.env.POSTHOG_HOST?.trim() || DEFAULT_POSTHOG_HOST
  const client = new PostHog(apiKey, {
    host,
    flushAt: 1,
    flushInterval: 0,
  })

  try {
    client.capture({
      distinctId: input.distinctId,
      event: input.event,
      properties: input.properties,
    })
    await client.shutdown()
  } catch (error) {
    logger?.warn?.(
      `[PostHog] Failed to capture ${input.event}: ${error instanceof Error ? error.message : String(error)}`
    )
  }
}
