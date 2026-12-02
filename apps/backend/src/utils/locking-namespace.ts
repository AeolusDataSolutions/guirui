// Key prefix for the Redis locking provider (see medusa-config.ts).
//
// Staging and production each have their own Redis today. If they ever share
// one, locks with the same key (a cart id, a workflow id) must not block each
// other across environments. The database name differs per environment
// (dtc_store_prod, dtc_store_staging), so it goes into the prefix by default.
// LOCKING_REDIS_NAMESPACE overrides it.

const MEDUSA_DEFAULT_NAMESPACE = "medusa_lock:"

interface LockingEnv {
  LOCKING_REDIS_NAMESPACE?: string
  DATABASE_URL?: string
}

function withTrailingColon(prefix: string): string {
  return prefix.endsWith(":") ? prefix : `${prefix}:`
}

function databaseName(databaseUrl: string | undefined): string | undefined {
  if (!databaseUrl) {
    return undefined
  }
  try {
    const name = decodeURIComponent(new URL(databaseUrl).pathname.replace(/^\//, ""))
    return name || undefined
  } catch {
    return undefined
  }
}

export function lockingNamespace(env: LockingEnv): string {
  const override = env.LOCKING_REDIS_NAMESPACE?.trim()
  if (override) {
    return withTrailingColon(override)
  }
  const name = databaseName(env.DATABASE_URL)
  return name ? `${MEDUSA_DEFAULT_NAMESPACE}${name}:` : MEDUSA_DEFAULT_NAMESPACE
}
