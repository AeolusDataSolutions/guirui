import { AbstractFulfillmentProviderService, MedusaError } from "@medusajs/framework/utils"
import type { CreateFulfillmentResult, FulfillmentOption, Logger } from "@medusajs/framework/types"
import { ChitChatsClient } from "./client"
import { readChitChatsConfig } from "./config"
import { parseLabelChoice } from "./label-choice"
import { sameTotals, skuTotals, toCents } from "./payload"
import {
  FAILED_STATUS,
  IN_FLIGHT_STATUS,
  isBought,
  isEnded,
  isUnpaid,
} from "./statuses"
import {
  CHIT_CHATS_OPTION_ID,
  type ChitChatsConfig,
  type ChitChatsShipment,
  type LabelChoice,
  type StoredLabelData,
} from "./types"

/** The calls the provider makes; tests pass a fake. */
export type ChitChatsApi = Pick<
  ChitChatsClient,
  "getShipment" | "deleteShipment" | "buy" | "refund"
>

export type ChitChatsServiceOptions = {
  config?: ChitChatsConfig
  client?: ChitChatsApi
  sleep?: (ms: number) => Promise<void>
  pollIntervalMs?: number
  pollTimeoutMs?: number
}

type OrderLike = {
  id?: string
  items?: {
    id: string
    variant_sku?: string | null
    variant?: { sku?: string | null } | null
  }[]
}

type FulfillmentItemLike = { line_item_id?: string | null }

const POLL_INTERVAL_MS = 500
const POLL_TIMEOUT_MS = 30_000

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms))

const fail = (type: string, message: string): never => {
  throw new MedusaError(type, message)
}

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error)

/**
 * Chit Chats as a fulfillment provider. It only buys a label the admin has
 * already priced as a quote: createFulfillment checks the quote, buys it and
 * waits for it to be ready; cancelFulfillment deletes or refunds it. The id of
 * the registered provider is chit-chats_chit-chats.
 */
export class ChitChatsFulfillmentService extends AbstractFulfillmentProviderService {
  static identifier = "chit-chats"

  private readonly options: ChitChatsServiceOptions
  private readonly config: ChitChatsConfig
  private readonly logger?: Logger

  constructor(container: { logger?: Logger }, options: ChitChatsServiceOptions = {}) {
    super()
    this.logger = container?.logger
    this.options = options ?? {}
    // Read at boot so a wrong CHIT_CHATS_MODE stops the app right away.
    this.config = this.options.config ?? readChitChatsConfig(process.env)
  }

  async getFulfillmentOptions(): Promise<FulfillmentOption[]> {
    return [{ id: CHIT_CHATS_OPTION_ID }]
  }

  async validateFulfillmentData(
    _optionData: Record<string, unknown>,
    data: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    return data
  }

  async validateOption(): Promise<boolean> {
    return true
  }

  async canCalculate(): Promise<boolean> {
    return false
  }

  async calculatePrice(): Promise<never> {
    return fail(
      MedusaError.Types.NOT_ALLOWED,
      "Chit Chats rates are not calculated at checkout.",
    )
  }

  async createReturnFulfillment(): Promise<never> {
    return fail(MedusaError.Types.NOT_ALLOWED, "Chit Chats return labels are not supported.")
  }

  async createFulfillment(
    _data: Record<string, unknown>,
    items: FulfillmentItemLike[],
    order: OrderLike | undefined,
    _fulfillment: unknown,
    additionalData?: Record<string, unknown>,
  ): Promise<CreateFulfillmentResult> {
    const choice = parseLabelChoice(additionalData)
    const api = this.api()
    this.assertSameLines(items, choice)
    const expected = this.expectedTotals(order, choice)
    const quote = await api.getShipment(choice.shipment_id)
    this.assertBuyable(quote, choice, order?.id, expected)

    await this.buyQuote(api, choice)
    const bought = await this.finishPurchase(api, choice)
    return this.toResult(bought, choice)
  }

  async cancelFulfillment(data: Record<string, unknown>): Promise<Record<string, never>> {
    const shipmentId = data?.chit_chats_shipment_id
    if (typeof shipmentId !== "string" || shipmentId === "") {
      return {}
    }
    const api = this.api()
    let shipment: ChitChatsShipment
    try {
      shipment = await api.getShipment(shipmentId)
    } catch (error) {
      if (MedusaError.isMedusaError(error) && error.type === MedusaError.Types.NOT_FOUND) {
        this.logger?.warn(
          `Chit Chats shipment ${shipmentId} was not found in this account, so no refund was requested.`,
        )
        return {}
      }
      throw error
    }
    await this.undo(api, shipment)
    return {}
  }

  private api(): ChitChatsApi {
    return this.options.client ?? new ChitChatsClient(this.config)
  }

  private assertSameLines(items: FulfillmentItemLike[], choice: LabelChoice): void {
    const fulfilling = new Set(items.map((item) => item.line_item_id).filter(Boolean))
    const chosen = new Set(choice.items.map((item) => item.id))
    const same =
      fulfilling.size === chosen.size && [...chosen].every((id) => fulfilling.has(id))
    if (!same) {
      fail(
        MedusaError.Types.INVALID_DATA,
        "The items being fulfilled differ from the items the label was quoted for.",
      )
    }
  }

  private expectedTotals(order: OrderLike | undefined, choice: LabelChoice) {
    const skuById = new Map(
      (order?.items ?? []).map((line) => [line.id, line.variant?.sku || line.variant_sku || ""]),
    )
    return skuTotals(
      choice.items.map(({ id, quantity }) => ({ sku: skuById.get(id) ?? "", quantity })),
    )
  }

  private assertBuyable(
    quote: ChitChatsShipment,
    choice: LabelChoice,
    orderId: string | undefined,
    expected: Map<string, number>,
  ): void {
    if (!orderId || quote.order_id !== orderId) {
      fail(MedusaError.Types.NOT_ALLOWED, "That quote belongs to a different order.")
    }
    if (!isUnpaid(quote.status)) {
      fail(
        MedusaError.Types.NOT_ALLOWED,
        `That quote was already used or ended (status ${quote.status}). Get a new quote.`,
      )
    }
    const quoted = skuTotals(
      quote.line_items.map((line) => ({
        sku: line.sku_code ?? "",
        quantity: Number(line.quantity ?? 0),
      })),
    )
    if (!sameTotals(quoted, expected)) {
      fail(
        MedusaError.Types.INVALID_DATA,
        "The quote does not match the items chosen. Get a new quote.",
      )
    }
    const rate = quote.rates.find((entry) => entry.postage_type === choice.postage_type)
    if (!rate) {
      fail(
        MedusaError.Types.NOT_FOUND,
        "That service is no longer offered for this quote. Get a new quote.",
      )
    }
    if (toCents(rate!.payment_amount) !== toCents(choice.expected_amount)) {
      fail(
        MedusaError.Types.INVALID_DATA,
        `The price changed from ${choice.expected_amount} to ${rate!.payment_amount} CAD. Get a new quote and check it.`,
      )
    }
  }

  /**
   * Starts the purchase. A failed call leaves nothing bought, except when the
   * answer was lost: then the shipment's own status tells.
   */
  private async buyQuote(api: ChitChatsApi, choice: LabelChoice): Promise<void> {
    try {
      await api.buy(choice.shipment_id, choice.postage_type)
    } catch (error) {
      const current = await api.getShipment(choice.shipment_id).catch(() => null)
      if (current && !isUnpaid(current.status)) {
        return
      }
      const refused =
        MedusaError.isMedusaError(error) && error.type !== MedusaError.Types.UNEXPECTED_STATE
      if (refused) {
        throw error
      }
      // No clear answer: the purchase may still go through on their side.
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `${messageOf(error)} Check shipment ${choice.shipment_id} in Chit Chats before buying another label.`,
      )
    }
  }

  /** Waits for ready. Anything that goes wrong after the buy refunds the label. */
  private async finishPurchase(
    api: ChitChatsApi,
    choice: LabelChoice,
  ): Promise<ChitChatsShipment> {
    try {
      return await this.waitUntilReady(api, choice.shipment_id)
    } catch (error) {
      throw await this.refundAfterFailure(api, choice.shipment_id, error)
    }
  }

  private async waitUntilReady(api: ChitChatsApi, id: string): Promise<ChitChatsShipment> {
    const sleep = this.options.sleep ?? defaultSleep
    const interval = this.options.pollIntervalMs ?? POLL_INTERVAL_MS
    const timeout = this.options.pollTimeoutMs ?? POLL_TIMEOUT_MS
    const rounds = Math.max(1, Math.ceil(timeout / interval))
    // Slow answers count too, so the wait stays well inside the order lock.
    const deadline = Date.now() + timeout
    for (let round = 0; round < rounds && Date.now() <= deadline; round += 1) {
      const shipment = await api.getShipment(id)
      if (isBought(shipment.status)) {
        return shipment
      }
      if (shipment.status === FAILED_STATUS || isEnded(shipment.status)) {
        throw new PurchaseFailed(
          `Chit Chats could not buy the label for shipment ${id} (status ${shipment.status}). Nothing was charged.`,
        )
      }
      await sleep(interval)
    }
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Chit Chats did not finish buying shipment ${id} in time.`,
    )
  }

  private async refundAfterFailure(
    api: ChitChatsApi,
    id: string,
    cause: unknown,
  ): Promise<MedusaError> {
    if (cause instanceof PurchaseFailed) {
      return cause
    }
    try {
      await api.refund(id)
    } catch (refundError) {
      return new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `${messageOf(cause)} The refund of Chit Chats shipment ${id} also failed (${messageOf(refundError)}). Check and refund it in Chit Chats.`,
      )
    }
    return new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `${messageOf(cause)} A refund of Chit Chats shipment ${id} was requested. Check it in Chit Chats.`,
    )
  }

  private toResult(shipment: ChitChatsShipment, choice: LabelChoice): CreateFulfillmentResult {
    const rate = shipment.rates.find((entry) => entry.postage_type === choice.postage_type)
    const stored: StoredLabelData = {
      chit_chats_shipment_id: shipment.id,
      postage_type: choice.postage_type,
      carrier: shipment.carrier,
      amount_cad: shipment.purchase_amount ?? rate?.payment_amount ?? choice.expected_amount,
    }
    return {
      data: { ...stored },
      // label_url stays empty: the Chit Chats URL carries an access token, and
      // store order routes return labels.
      labels: [
        {
          tracking_number: shipment.carrier_tracking_code ?? "",
          tracking_url: shipment.tracking_url ?? "",
          label_url: "",
        },
      ],
    }
  }

  private async undo(api: ChitChatsApi, shipment: ChitChatsShipment): Promise<void> {
    if (isEnded(shipment.status)) {
      return
    }
    if (isUnpaid(shipment.status) || shipment.status === FAILED_STATUS) {
      await api.deleteShipment(shipment.id)
      return
    }
    if (shipment.status === IN_FLIGHT_STATUS) {
      fail(
        MedusaError.Types.NOT_ALLOWED,
        `Chit Chats is still buying shipment ${shipment.id}. Try again in a minute.`,
      )
    }
    await api.refund(shipment.id)
  }
}

class PurchaseFailed extends MedusaError {
  constructor(message: string) {
    super(MedusaError.Types.UNEXPECTED_STATE, message)
  }
}

export default ChitChatsFulfillmentService
