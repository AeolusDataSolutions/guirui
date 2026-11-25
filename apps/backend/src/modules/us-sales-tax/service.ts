import { createHash } from "node:crypto"
import type {
  ItemTaxCalculationLine,
  ItemTaxLineDTO,
  ITaxProvider,
  ShippingTaxCalculationLine,
  ShippingTaxLineDTO,
  TaxCalculationContext,
} from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { US_SALES_TAX_IDENTIFIER } from "./constants"
import { ratePercent } from "./money"
import { buildTaxPlan, type TaxPlan } from "./plan"
import { StripeTaxClient, StripeTaxError } from "./stripe-tax-client"
import { TtlCache } from "./ttl-cache"
import type { CalcInput, CalcLineResult, CalcResult, TaxEngine } from "./types"

export type UsSalesTaxOptions = {
  apiKey: string
  apiVersion?: string
}

const CACHE_TTL_MS = 10 * 60 * 1000
const CACHE_MAX_ENTRIES = 500
const INVALID_LOCATION_CODE = "customer_tax_location_invalid"
const INVALID_LOCATION_MESSAGE =
  "We could not calculate sales tax for that address. Check the ZIP code and state."

type TaxLine = ItemTaxLineDTO | ShippingTaxLineDTO

function toCalcInput(plan: TaxPlan): CalcInput {
  return {
    currency: plan.currency,
    address: plan.address,
    lines: plan.items
      .filter((line) => line.cents > 0)
      // Stripe takes `amount` as the line total in the smallest currency unit.
      .map(({ cents: lineTotal, quantity, taxCode }) => ({ amount: lineTotal, quantity, taxCode })),
    shippingCents: plan.shippingCents,
  }
}

/**
 * Keyed on the money, tax codes and address only (never on line ids), so the
 * items call and the shipping call for the same cart share one Stripe request.
 */
function cacheKey(input: CalcInput): string {
  const { currency, address, lines, shippingCents } = input
  const payload = [
    currency,
    [address.line1, address.line2, address.city, address.state, address.postalCode],
    lines.map((line) => [line.amount, line.quantity, line.taxCode]),
    shippingCents,
  ]
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex")
}

function toMedusaError(error: unknown): MedusaError {
  if (error instanceof StripeTaxError && error.code === INVALID_LOCATION_CODE) {
    return new MedusaError(MedusaError.Types.INVALID_DATA, INVALID_LOCATION_MESSAGE)
  }
  const message = error instanceof Error ? error.message : "unknown error"
  return new MedusaError(
    MedusaError.Types.UNEXPECTED_STATE,
    `Sales tax calculation failed: ${message}`
  )
}

function unexpected(message: string): MedusaError {
  return new MedusaError(MedusaError.Types.UNEXPECTED_STATE, `Sales tax calculation failed: ${message}`)
}

/**
 * Tax provider backed by Stripe Tax for US destinations. It fails closed: a
 * Stripe failure throws instead of returning no tax lines, which would silently
 * under-collect.
 */
export class UsSalesTaxProvider implements ITaxProvider {
  static identifier = US_SALES_TAX_IDENTIFIER

  private readonly engine: TaxEngine
  private readonly cache = new TtlCache<CalcResult>({
    ttlMs: CACHE_TTL_MS,
    maxEntries: CACHE_MAX_ENTRIES,
  })

  /** Called by the tax module at load time, so a missing key fails at boot. */
  static validateOptions(options: unknown): void {
    const apiKey = (options as Partial<UsSalesTaxOptions> | null | undefined)?.apiKey
    if (typeof apiKey !== "string" || apiKey.trim().length === 0) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "The us-sales-tax tax provider requires an apiKey option (STRIPE_API_KEY)"
      )
    }
  }

  constructor(
    _container: Record<string, unknown>,
    options: UsSalesTaxOptions,
    engine?: TaxEngine
  ) {
    UsSalesTaxProvider.validateOptions(options)
    this.engine =
      engine ?? new StripeTaxClient({ apiKey: options.apiKey, apiVersion: options.apiVersion })
  }

  getIdentifier(): string {
    return UsSalesTaxProvider.identifier
  }

  async getTaxLines(
    itemLines: ItemTaxCalculationLine[],
    shippingLines: ShippingTaxCalculationLine[],
    context: TaxCalculationContext
  ): Promise<TaxLine[]> {
    const plan = buildTaxPlan(itemLines, shippingLines, context)
    if (!plan) {
      return []
    }

    const input = toCalcInput(plan)
    const result = await this.calculate(input)
    if (result.lines.length !== input.lines.length) {
      throw unexpected("Stripe returned a different number of lines than requested")
    }
    if (input.shippingCents > 0 && !result.shipping) {
      throw unexpected("Stripe did not return shipping tax")
    }

    return [
      ...(itemLines.length > 0 ? this.itemTaxLines(plan, result) : []),
      ...(shippingLines.length > 0 ? this.shippingTaxLines(plan, result) : []),
    ]
  }

  private async calculate(input: CalcInput): Promise<CalcResult> {
    try {
      return await this.cache.getOrCompute(cacheKey(input), () => this.engine.calculate(input))
    } catch (error: unknown) {
      throw toMedusaError(error)
    }
  }

  private itemTaxLines(plan: TaxPlan, result: CalcResult): ItemTaxLineDTO[] {
    const lines: ItemTaxLineDTO[] = []
    let resultIndex = 0

    for (const item of plan.items) {
      if (item.cents <= 0) {
        continue
      }
      const line = this.buildLine(plan.address.state, result.lines[resultIndex])
      resultIndex += 1
      if (line) {
        lines.push({ ...line, line_item_id: item.id })
      }
    }
    return lines
  }

  private shippingTaxLines(plan: TaxPlan, result: CalcResult): ShippingTaxLineDTO[] {
    const line = this.buildLine(plan.address.state, result.shipping)
    if (!line) {
      return []
    }
    return plan.shipping
      .filter((entry) => entry.cents > 0)
      .map((entry) => ({ ...line, shipping_line_id: entry.id }))
  }

  /** The rate comes from Stripe's own tax over amount, so Medusa discounts scale tax. */
  private buildLine(state: string, result: CalcLineResult | null | undefined) {
    const rate = result ? ratePercent(result.amountTax, result.amount) : 0
    if (rate <= 0) {
      return null
    }
    return {
      rate,
      name: `Sales tax (${state})`,
      code: `us-${state.toLowerCase()}-sales-tax`,
      provider_id: this.getIdentifier(),
    }
  }
}

export default UsSalesTaxProvider
