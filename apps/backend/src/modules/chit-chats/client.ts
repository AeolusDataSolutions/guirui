import { MedusaError } from "@medusajs/framework/utils"
import { requireEnabled } from "./config"
import type {
  ChitChatsConfig,
  ChitChatsRate,
  ChitChatsShipment,
  ShipmentPayload,
} from "./types"

export type FetchFn = (url: string, init: RequestInit) => Promise<Response>

export type ClientDeps = {
  fetch?: FetchFn
  sleep?: (ms: number) => Promise<void>
  timeoutMs?: number
}

const DEFAULT_TIMEOUT_MS = 20_000
const GET_ATTEMPTS = 3
const MAX_RETRY_DELAY_MS = 5_000

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms))

const asText = (value: unknown): string | null =>
  typeof value === "string" ? value : null

const asString = (value: unknown): string | null =>
  typeof value === "string" || typeof value === "number" ? String(value) : null

function typeForStatus(status: number): string {
  if (status === 404) {
    return MedusaError.Types.NOT_FOUND
  }
  if (status === 429 || status >= 500) {
    return MedusaError.Types.UNEXPECTED_STATE
  }
  return status === 401 || status === 403
    ? MedusaError.Types.NOT_ALLOWED
    : MedusaError.Types.INVALID_DATA
}

function toRate(raw: unknown): ChitChatsRate | null {
  const rate = (raw ?? {}) as Record<string, unknown>
  const postage = asText(rate.postage_type)
  const amount = asString(rate.payment_amount)
  if (!postage || amount === null) {
    return null
  }
  return {
    postage_type: postage,
    postage_description: asText(rate.postage_description),
    delivery_time_description: asText(rate.delivery_time_description),
    tracking_type_description: asText(rate.tracking_type_description),
    payment_amount: amount,
    tariff_fee: asString(rate.tariff_fee),
  }
}

/** Narrows an API response to the fields this app uses. */
export function parseShipment(raw: unknown): ChitChatsShipment {
  const shipment = (raw ?? {}) as Record<string, unknown>
  const id = asString(shipment.id)
  const status = asText(shipment.status)
  if (!id || !status) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      "Chit Chats returned a shipment without an id or status.",
    )
  }
  const lines = Array.isArray(shipment.line_items) ? shipment.line_items : []
  const rates = Array.isArray(shipment.rates) ? shipment.rates : []
  return {
    id,
    status,
    order_id: asString(shipment.order_id),
    line_items: lines.map((line) => ({
      sku_code: asText((line as Record<string, unknown>)?.sku_code),
      quantity: (line as Record<string, unknown>)?.quantity as number | string | null,
    })),
    rates: rates.map(toRate).filter((rate): rate is ChitChatsRate => rate !== null),
    carrier: asText(shipment.carrier),
    carrier_tracking_code: asText(shipment.carrier_tracking_code),
    tracking_url: asText(shipment.tracking_url),
    purchase_amount: asString(shipment.purchase_amount),
    postage_type: asText(shipment.postage_type),
    postage_label_pdf_url: asText(shipment.postage_label_pdf_url),
  }
}

/**
 * Typed client for the Chit Chats API. The token goes only in the
 * Authorization header; it never appears in an error message or a log.
 * Only GET is retried: a repeated POST or PATCH could buy or refund twice.
 */
export class ChitChatsClient {
  private readonly config: ChitChatsConfig
  private readonly fetchFn: FetchFn
  private readonly sleep: (ms: number) => Promise<void>
  private readonly timeoutMs: number

  constructor(config: ChitChatsConfig, deps: ClientDeps = {}) {
    this.config = requireEnabled(config)
    this.fetchFn = deps.fetch ?? ((url, init) => fetch(url, init))
    this.sleep = deps.sleep ?? defaultSleep
    this.timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS
  }

  async createShipment(payload: ShipmentPayload): Promise<ChitChatsShipment> {
    const body = await this.send("POST", "/shipments", payload)
    return parseShipment((body as { shipment?: unknown })?.shipment)
  }

  async getShipment(id: string): Promise<ChitChatsShipment> {
    const body = await this.send("GET", this.shipmentPath(id))
    return parseShipment((body as { shipment?: unknown })?.shipment)
  }

  async deleteShipment(id: string): Promise<void> {
    await this.send("DELETE", this.shipmentPath(id))
  }

  async buy(id: string, postageType: string): Promise<void> {
    await this.send("PATCH", `${this.shipmentPath(id)}/buy`, {
      postage_type: postageType,
    })
  }

  async refund(id: string): Promise<void> {
    await this.send("PATCH", `${this.shipmentPath(id)}/refund`)
  }

  private shipmentPath(id: string): string {
    return `/shipments/${encodeURIComponent(id)}`
  }

  private async send(method: string, path: string, body?: unknown): Promise<unknown> {
    const attempts = method === "GET" ? GET_ATTEMPTS : 1
    let lastError: unknown
    for (let attempt = 1; attempt <= attempts; attempt += 1) {
      try {
        return await this.sendOnce(method, path, body)
      } catch (error) {
        lastError = error
        const delay = retryDelayMs(error, attempt)
        if (attempt === attempts || delay === null) {
          break
        }
        await this.sleep(delay)
      }
    }
    throw lastError
  }

  private async sendOnce(method: string, path: string, body?: unknown): Promise<unknown> {
    const response = await this.request(method, path, body)
    const text = await response.text()
    if (!response.ok) {
      throw this.apiError(response, text)
    }
    if (response.status === 204 || text.trim() === "") {
      return undefined
    }
    try {
      return JSON.parse(text)
    } catch {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        "Chit Chats returned a response that is not JSON.",
      )
    }
  }

  private async request(method: string, path: string, body?: unknown): Promise<Response> {
    try {
      return await this.fetchFn(`${this.config.baseUrl}${path}`, {
        method,
        headers: {
          Authorization: this.config.apiToken,
          "Content-Type": "application/json; charset=utf-8",
          Accept: "application/json",
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      })
    } catch (error) {
      const timedOut = (error as { name?: string })?.name === "TimeoutError"
      throw new RetryableError(
        timedOut
          ? "Chit Chats did not answer in time."
          : "Chit Chats could not be reached.",
      )
    }
  }

  private apiError(response: Response, text: string): MedusaError {
    const message = this.redact(errorMessage(text) ?? `HTTP ${response.status}`)
    const error = new MedusaError(
      typeForStatus(response.status),
      `Chit Chats: ${message}`,
    )
    return response.status === 429 || response.status >= 500
      ? new RetryableError(error.message, error.type, retryAfterMs(response))
      : error
  }

  private redact(message: string): string {
    const token = this.config.apiToken
    return token ? message.split(token).join("[redacted]") : message
  }
}

class RetryableError extends MedusaError {
  readonly retryAfterMs: number | null

  constructor(
    message: string,
    type: string = MedusaError.Types.UNEXPECTED_STATE,
    retryAfter: number | null = null,
  ) {
    super(type, message)
    this.retryAfterMs = retryAfter
  }
}

function errorMessage(text: string): string | null {
  try {
    const parsed = JSON.parse(text) as { error?: { message?: unknown } | string }
    const error = parsed?.error
    const message = typeof error === "string" ? error : error?.message
    return typeof message === "string" && message.trim() !== "" ? message : null
  } catch {
    return null
  }
}

function retryAfterMs(response: Response): number | null {
  const seconds = Number(response.headers.get("retry-after"))
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : null
}

/** null means do not retry. */
function retryDelayMs(error: unknown, attempt: number): number | null {
  if (!(error instanceof RetryableError)) {
    return null
  }
  const wanted = error.retryAfterMs ?? 300 * attempt
  return Math.min(wanted, MAX_RETRY_DELAY_MS)
}
