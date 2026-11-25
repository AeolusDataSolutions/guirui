import type { BigNumberInput } from "@medusajs/framework/types"
import { MathBN } from "@medusajs/framework/utils"
import { US_SALES_TAX_CONTEXT_KEY } from "./constants"
import { toQuantity } from "./money"
import { taxCodeForProduct } from "./tax-codes"

/** The cart item fields the setTaxLineContext hook receives. */
export type TaxContextItem = {
  id: string
  product_handle?: string | null
  product_type?: string | null
  quantity: BigNumberInput
  unit_price: BigNumberInput
  is_giftcard?: boolean | null
}

export type TaxContextLine = {
  id: string
  quantity: number
  unit_price: number
  tax_code: string
}

export type UsSalesTaxContext = Record<
  typeof US_SALES_TAX_CONTEXT_KEY,
  { lines: TaxContextLine[] }
>

/**
 * Item data the provider cannot get from Medusa's tax inputs: the tax code per
 * item, and the items themselves for the shipping-only call. Gift cards are
 * left out, matching what Medusa passes to the provider.
 */
export function buildTaxContext(items: TaxContextItem[]): UsSalesTaxContext {
  return {
    [US_SALES_TAX_CONTEXT_KEY]: {
      lines: items
        .filter((item) => !item.is_giftcard)
        .map((item) => ({
          id: item.id,
          quantity: toQuantity(item.quantity),
          unit_price: MathBN.convert(item.unit_price).toNumber(),
          tax_code: taxCodeForProduct({
            handle: item.product_handle,
            productType: item.product_type,
          }),
        })),
    },
  }
}
