import { MedusaError } from "@medusajs/framework/utils"

/**
 * The few Stripe calls a standing order run needs, over plain fetch. Errors
 * carry Stripe's codes only: its messages can quote keys or card data, and these
 * end up in logs and in `last_error`.
 */

const BASE_URL = "https://api.stripe.com/v1"
/** The version Medusa's Stripe provider uses, so both see the same objects. */
const API_VERSION = "2024-04-10"
const TIMEOUT_MS = 30_000
const PAGE_SIZE = 100
/** Statuses with money taken, on its way, or given up: nothing to cancel. */
const NOT_CANCELABLE = ["succeeded", "processing", "requires_capture", "canceled"]

type FetchResponse = { ok: boolean; status: number; text(): Promise<string> }

export type StripeDeps = {
  fetch: (url: string, init: RequestInit) => Promise<FetchResponse>
  apiKey: string | undefined
}

export type Intent = {
  id: string
  status: string
  /** In the currency's smallest unit. */
  amount: number
  currency: string
  customerId: string | null
  paymentMethodId: string | null
  /** True when any part of it was refunded. */
  refunded: boolean
  /** Codes of the last failure, or null. */
  error: string | null
  metadata: Record<string, string>
}

export type PaymentMethod = {
  id: string
  type: string
  customerId: string | null
  brand: string | null
  last4: string | null
}

type Json = Record<string, unknown>

const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const text = (value: unknown): string | null =>
  typeof value === "string" && value !== "" ? value : null

/** An id that Stripe returns either bare or as an expanded object. */
const idOf = (value: unknown): string | null => text(isRecord(value) ? value.id : value)

const codes = (error: unknown): string | null =>
  isRecord(error)
    ? [text(error.code) ?? text(error.type), text(error.decline_code)].filter(Boolean).join(": ") || null
    : null

export class StripeRequestError extends Error {
  readonly name = "StripeRequestError"
  readonly type: string | null
  readonly code: string | null

  constructor(
    /** The HTTP status, or null when no answer came back. */
    readonly status: number | null,
    private readonly body: Json = {},
  ) {
    super(`Stripe request failed (${[status ?? "no answer", codes(body)].filter(Boolean).join(", ")})`)
    this.type = text(body.type)
    this.code = text(body.code)
  }

  /** The intent Stripe returned with the error, if any. */
  intent(): Json | null {
    return isRecord(this.body.payment_intent) ? this.body.payment_intent : null
  }
}

/**
 * Stripe answered with a 4xx that asking again will not change. A 409 (the same
 * key in use) and a 429 (too many requests) are not: their outcome is open.
 */
export const isDefiniteRefusal = (error: unknown): error is StripeRequestError =>
  error instanceof StripeRequestError &&
  error.status !== null &&
  error.status >= 400 &&
  error.status < 500 &&
  error.status !== 409 &&
  error.status !== 429

/** Stripe answered and refused: asking the same again will not change it. */
export const isRefusal = (error: unknown): error is StripeRequestError =>
  error instanceof StripeRequestError && (error.status === 400 || error.status === 402)

function parse(raw: string): Json {
  try {
    const value: unknown = JSON.parse(raw)
    return isRecord(value) ? value : {}
  } catch {
    return {}
  }
}

async function request(
  deps: StripeDeps,
  path: string,
  { query, form, idempotencyKey }: {
    query?: Record<string, string>
    form?: Record<string, string>
    idempotencyKey?: string
  } = {},
): Promise<Json> {
  if (!deps.apiKey) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Stripe is not configured.")
  }
  const search = query ? `?${new URLSearchParams(query)}` : ""
  let response: FetchResponse
  let raw: string
  try {
    response = await deps.fetch(`${BASE_URL}/${path}${search}`, {
      method: form ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${deps.apiKey}`,
        "Stripe-Version": API_VERSION,
        ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
        ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
      },
      ...(form ? { body: new URLSearchParams(form).toString() } : {}),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    raw = await response.text()
  } catch {
    throw new StripeRequestError(null)
  }
  const body = parse(raw)
  if (!response.ok) {
    throw new StripeRequestError(response.status, isRecord(body.error) ? body.error : {})
  }
  return body
}

/** An id that is safe to put in a path. */
function checked(id: string, prefix: string): string {
  if (!new RegExp(`^${prefix}_[A-Za-z0-9_]+$`).test(id)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `Invalid Stripe id, expected ${prefix}_...`)
  }
  return id
}

function toIntent(value: Json): Intent {
  const { id, status, amount, currency } = value
  if (
    value.object !== "payment_intent" ||
    typeof id !== "string" ||
    typeof status !== "string" ||
    typeof amount !== "number" ||
    typeof currency !== "string"
  ) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Stripe's answer is not a payment intent.",
    )
  }
  const charge = isRecord(value.latest_charge) ? value.latest_charge : {}
  return {
    id,
    status,
    amount,
    currency,
    customerId: idOf(value.customer),
    paymentMethodId: idOf(value.payment_method),
    refunded: charge.refunded === true || Number(charge.amount_refunded ?? 0) > 0,
    error: codes(value.last_payment_error),
    metadata: isRecord(value.metadata) ? (value.metadata as Record<string, string>) : {},
  }
}

export async function retrieveIntent(id: string, deps: StripeDeps): Promise<Intent> {
  const path = `payment_intents/${checked(id, "pi")}`
  return toIntent(await request(deps, path, { query: { "expand[]": "latest_charge" } }))
}

/**
 * Charges the card off-session. Returns the intent as Stripe left it, declined
 * or not. A refusal, such as a key that was used with another card, is decided
 * from the intent itself. Anything that leaves the outcome open throws, and the
 * same call is safe to repeat.
 */
export async function confirmIntent(
  id: string,
  input: { paymentMethod: string; idempotencyKey: string },
  deps: StripeDeps,
): Promise<Intent> {
  try {
    return toIntent(
      await request(deps, `payment_intents/${checked(id, "pi")}/confirm`, {
        form: { payment_method: input.paymentMethod, off_session: "true" },
        idempotencyKey: input.idempotencyKey,
      }),
    )
  } catch (error) {
    if (!isRefusal(error)) {
      throw error
    }
    const returned = error.status === 402 ? error.intent() : null
    return returned ? toIntent(returned) : retrieveIntent(id, deps)
  }
}

/** Returns all that is left of a payment. Done already counts as done. */
export async function refundIntent(
  id: string,
  input: { idempotencyKey: string },
  deps: StripeDeps,
): Promise<void> {
  try {
    await request(deps, "refunds", {
      form: { payment_intent: checked(id, "pi") },
      idempotencyKey: input.idempotencyKey,
    })
  } catch (error) {
    if (!(isRefusal(error) && error.code === "charge_already_refunded")) {
      throw error
    }
  }
}

/**
 * Cancels an intent that has not been confirmed, and returns it as it ended.
 * One that succeeded or is being processed is left alone, so the caller must
 * look at the status. When Stripe refuses for good, the intent is returned as
 * last read.
 */
export async function cancelIntent(id: string, deps: StripeDeps): Promise<Intent> {
  const intent = await retrieveIntent(id, deps)
  if (NOT_CANCELABLE.includes(intent.status)) {
    return intent
  }
  try {
    return toIntent(await request(deps, `payment_intents/${intent.id}/cancel`, { form: {} }))
  } catch (error) {
    if (!isDefiniteRefusal(error)) {
      throw error
    }
  }
  try {
    return await retrieveIntent(id, deps)
  } catch (error) {
    if (!isDefiniteRefusal(error)) {
      throw error
    }
    return intent
  }
}

/** A saved payment method, or null when Stripe does not have it. */
export async function retrievePaymentMethod(
  id: string,
  deps: StripeDeps,
): Promise<PaymentMethod | null> {
  try {
    const value = await request(deps, `payment_methods/${checked(id, "pm")}`)
    const card = isRecord(value.card) ? value.card : {}
    return {
      id,
      type: String(value.type),
      customerId: idOf(value.customer),
      brand: text(card.brand),
      last4: text(card.last4),
    }
  } catch (error) {
    if (error instanceof StripeRequestError && error.status === 404) {
      return null
    }
    throw error
  }
}

/** The intents already made for a run, whether or not we stored their ids. */
export async function findIntentsForRun(
  { customerId, runId, since }: { customerId: string; runId: string; since: Date },
  deps: StripeDeps,
): Promise<Intent[]> {
  const found: Intent[] = []
  let after: string | undefined
  do {
    const page = await request(deps, "payment_intents", {
      query: {
        customer: customerId,
        "created[gte]": String(Math.floor(since.getTime() / 1000)),
        limit: String(PAGE_SIZE),
        ...(after ? { starting_after: after } : {}),
      },
    })
    const intents = (Array.isArray(page.data) ? page.data : []).filter(isRecord).map(toIntent)
    found.push(...intents.filter(({ metadata }) => metadata.standing_order_run_id === runId))
    after = page.has_more === true ? intents.at(-1)?.id : undefined
  } while (after)
  return found
}
