/** Base URL of the Medusa Admin, without a trailing slash. */
export const adminBaseUrl = (): string =>
  (process.env.MEDUSA_BACKEND_URL || "http://localhost:9000").replace(/\/+$/, "")
