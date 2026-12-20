import { MedusaError } from "@medusajs/framework/utils"
import type { ChitChatsConfig, ChitChatsMode, Manufacturer } from "./types"

type Env = Record<string, string | undefined>

const HOSTS: Record<ChitChatsMode, string> = {
  live: "https://chitchats.com",
  sandbox: "https://staging.chitchats.com",
}

const MANUFACTURER_KEYS = [
  "NAME",
  "STREET",
  "CITY",
  "PROVINCE",
  "POSTAL_CODE",
  "COUNTRY",
] as const

const invalid = (message: string): never => {
  throw new MedusaError(MedusaError.Types.INVALID_DATA, message)
}

const clean = (value: string | undefined): string => (value ?? "").trim()

function readMode(env: Env): ChitChatsMode {
  const raw = clean(env.CHIT_CHATS_MODE).toLowerCase()
  if (raw === "") {
    return "sandbox"
  }
  if (raw === "sandbox" || raw === "live") {
    return raw
  }
  return invalid(`CHIT_CHATS_MODE must be "sandbox" or "live", got "${raw}".`)
}

function readAutoLabel(env: Env): boolean {
  const raw = clean(env.CHIT_CHATS_AUTO_LABEL).toLowerCase()
  if (raw === "" || raw === "false") {
    return false
  }
  if (raw === "true") {
    return true
  }
  return invalid(`CHIT_CHATS_AUTO_LABEL must be "true" or "false", got "${raw}".`)
}

function readManufacturer(env: Env): Manufacturer | null {
  const values = MANUFACTURER_KEYS.map((key) =>
    clean(env[`CHIT_CHATS_MANUFACTURER_${key}`]),
  )
  const filled = values.filter(Boolean).length
  if (filled === 0) {
    return null
  }
  if (filled !== values.length) {
    return invalid(
      "The CHIT_CHATS_MANUFACTURER_* variables must be all set or all empty.",
    )
  }
  const [contact, street, city, province, postal, country] = values
  return {
    contact,
    street,
    city,
    province_code: province,
    postal_code: postal,
    country_code: country.toUpperCase(),
  }
}

/**
 * Only tests may point the client elsewhere (a local fake server), so no
 * deployed environment can be redirected by an environment variable.
 */
function hostFor(mode: ChitChatsMode, env: Env): string {
  const override = clean(env.CHIT_CHATS_BASE_URL)
  if (env.NODE_ENV === "test" && override) {
    return override.replace(/\/+$/, "")
  }
  return HOSTS[mode]
}

/** Reads and validates the CHIT_CHATS_* variables. Throws on a bad value. */
export function readChitChatsConfig(env: Env = process.env): ChitChatsConfig {
  const mode = readMode(env)
  const manufacturer = readManufacturer(env)
  const clientId = clean(env.CHIT_CHATS_CLIENT_ID)
  const apiToken = clean(env.CHIT_CHATS_API_TOKEN)
  const enabled = clientId !== "" && apiToken !== ""

  if (enabled && !/^\d+$/.test(clientId)) {
    invalid("CHIT_CHATS_CLIENT_ID must be a number.")
  }

  return {
    enabled,
    mode,
    clientId,
    apiToken,
    baseUrl: enabled ? `${hostFor(mode, env)}/api/v1/clients/${clientId}` : "",
    manufacturer,
    autoLabel: readAutoLabel(env),
  }
}

/** Labels are bought automatically only when the account works and the flag is on. */
export const autoLabelEnabled = (config: ChitChatsConfig): boolean =>
  config.enabled && config.autoLabel

export const NOT_CONFIGURED_MESSAGE =
  "Chit Chats is not configured on this server. Set CHIT_CHATS_CLIENT_ID and CHIT_CHATS_API_TOKEN."

/** The config of an enabled account, or a clear error. */
export function requireEnabled(config: ChitChatsConfig): ChitChatsConfig {
  if (!config.enabled) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, NOT_CONFIGURED_MESSAGE)
  }
  return config
}
