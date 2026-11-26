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

type ItemsHolder = { items?: TaxContextItem[] | null } | null | undefined

/**
 * Context for a cart. Always built from every item in the cart, not from the
 * subset a workflow is recalculating: the provider looks a changed item's tax
 * code up by id, and a shipping-only call needs all of the items.
 */
export function contextFromCart(cart: ItemsHolder): UsSalesTaxContext {
  return buildTaxContext(cart?.items ?? [])
}

/**
 * Context for an order. A full-order recalculation fetches the order's items,
 * so those are used. A partial one (specific items or shipping methods) does
 * not, so the items the workflow was given are the best that exist, and a
 * shipping-only partial call has none: the provider then taxes no shipping.
 */
export function contextFromOrder({
  order,
  items,
}: {
  order: ItemsHolder
  items?: TaxContextItem[] | null
}): UsSalesTaxContext {
  const orderItems = order?.items ?? []
  return buildTaxContext(orderItems.length > 0 ? orderItems : items ?? [])
}
