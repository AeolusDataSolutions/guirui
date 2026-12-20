/**
 * The declared customs value of a product, kept in product.metadata.customs_value
 * as { usd, cad }. Chit Chats labels use it only for items sold at no price
 * (like the free sample box); sold items declare the price the customer paid.
 */

export type CustomsValue = { usd?: number; cad?: number }

export type CustomsForm = { usd: string; cad: string }

export type CustomsErrors = Partial<Record<keyof CustomsForm, string>>

const CURRENCIES = ["usd", "cad"] as const
const LABELS = { usd: "US$", cad: "CA$" } as const
const MAX_VALUE = 100_000
const AMOUNT = /^\d{1,6}(\.\d{1,2})?$/

/** The stored value, ignoring anything that is not a positive number. */
export function readCustomsValue(metadata: unknown): CustomsValue {
  const table = (metadata as Record<string, unknown> | null | undefined)?.customs_value
  if (!table || typeof table !== "object") {
    return {}
  }
  const value: CustomsValue = {}
  for (const currency of CURRENCIES) {
    const number = Number((table as Record<string, unknown>)[currency])
    if (Number.isFinite(number) && number > 0) {
      value[currency] = number
    }
  }
  return value
}

export function toCustomsForm(value: CustomsValue): CustomsForm {
  return {
    usd: value.usd === undefined ? "" : String(value.usd),
    cad: value.cad === undefined ? "" : String(value.cad),
  }
}

/** Empty object means the form can be saved. A blank field means "not set". */
export function validateCustomsForm(form: CustomsForm): CustomsErrors {
  const errors: CustomsErrors = {}
  for (const currency of CURRENCIES) {
    const raw = form[currency].trim()
    if (raw === "") {
      continue
    }
    const number = Number(raw)
    if (!AMOUNT.test(raw) || !(number > 0) || number > MAX_VALUE) {
      errors[currency] = `Enter a ${LABELS[currency]} amount above 0, like 5 or 5.50.`
    }
  }
  return errors
}

/** Only call after validateCustomsForm returned no errors. Null clears the value. */
export function toCustomsValue(form: CustomsForm): CustomsValue | null {
  const value: CustomsValue = {}
  for (const currency of CURRENCIES) {
    const raw = form[currency].trim()
    if (raw !== "") {
      value[currency] = Math.round(Number(raw) * 100) / 100
    }
  }
  return Object.keys(value).length > 0 ? value : null
}

/**
 * The metadata to save: every other key kept as it is. A cleared value is sent
 * as "" so Medusa removes the key whether it merges or replaces metadata.
 */
export function nextMetadata(
  metadata: Record<string, unknown> | null | undefined,
  value: CustomsValue | null,
): Record<string, unknown> {
  return { ...(metadata ?? {}), customs_value: value ?? "" }
}

export function formatCustomsValue(value: CustomsValue): string {
  const parts = CURRENCIES.filter((currency) => value[currency] !== undefined).map(
    (currency) => `${LABELS[currency]}${(value[currency] as number).toFixed(2)}`,
  )
  return parts.length > 0 ? parts.join(" / ") : "Not set"
}
