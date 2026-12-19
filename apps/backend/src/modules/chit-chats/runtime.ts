import { ChitChatsClient } from "./client"
import { readChitChatsConfig, requireEnabled } from "./config"

/** A client for the account in the environment, or a clear "not configured" error. */
export function createChitChatsClient(env: Record<string, string | undefined> = process.env) {
  return new ChitChatsClient(requireEnabled(readChitChatsConfig(env)))
}
