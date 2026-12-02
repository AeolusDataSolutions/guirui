import { getLocaleHeader } from "@/lib/util/get-locale-header"
import Medusa, { type FetchArgs, type FetchInput } from "@medusajs/js-sdk"

const publicBackendUrl =
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000"
const internalBackendUrl =
  typeof window === "undefined"
    ? process.env.MEDUSA_INTERNAL_BACKEND_URL
    : undefined

export const sdk = new Medusa({
  baseUrl: internalBackendUrl || publicBackendUrl,
  // Logs every request; slow and noisy, so only when asked for.
  debug: process.env.MEDUSA_SDK_DEBUG === "true",
  publishableKey: process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY,
})

const originalFetch = sdk.client.fetch.bind(sdk.client)

sdk.client.fetch = async <T>(
  input: FetchInput,
  init?: FetchArgs
): Promise<T> => {
  const headers = init?.headers ?? {}

  if (
    Object.keys(headers).some(
      (name) => name.toLowerCase() === "x-medusa-locale"
    )
  ) {
    return originalFetch<T>(input, init)
  }

  return originalFetch<T>(input, {
    ...init,
    headers: { ...(await getLocaleHeader()), ...headers },
  })
}
