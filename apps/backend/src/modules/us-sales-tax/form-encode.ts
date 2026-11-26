import { MedusaError } from "@medusajs/framework/utils"

function encodeSegment(segment: string): string {
  return encodeURIComponent(segment)
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function collect(prefix: string, value: unknown, out: string[]): void {
  if (value === undefined || value === null) {
    return
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) => collect(`${prefix}[${index}]`, entry, out))
    return
  }
  if (isPlainObject(value)) {
    for (const [key, entry] of Object.entries(value)) {
      collect(`${prefix}[${encodeSegment(key)}]`, entry, out)
    }
    return
  }
  if (typeof value === "string" || typeof value === "boolean") {
    out.push(`${prefix}=${encodeURIComponent(String(value))}`)
    return
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    out.push(`${prefix}=${encodeURIComponent(String(value))}`)
    return
  }
  throw new MedusaError(
    MedusaError.Types.INVALID_DATA,
    `Cannot form-encode ${prefix}: unsupported value of type ${typeof value}`
  )
}

/**
 * Encodes nested params the way Stripe expects: bracket notation for objects
 * and indexed arrays, for example `line_items[0][amount]=1499`. Skips null and
 * undefined values. Brackets stay literal, keys and values are URL-encoded.
 */
export function encodeStripeForm(params: unknown): string {
  if (params === undefined || params === null) {
    return ""
  }
  if (!isPlainObject(params)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Stripe form params must be an object")
  }

  const out: string[] = []
  for (const [key, value] of Object.entries(params)) {
    collect(encodeSegment(key), value, out)
  }
  return out.join("&")
}
