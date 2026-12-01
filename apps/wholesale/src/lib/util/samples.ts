type WithMetadata = { metadata?: Record<string, unknown> | null }

export const isSampleProduct = (product: WithMetadata): boolean =>
  product.metadata?.kind === "sample"

/** The free sample box is limited to one per business; the backend enforces it. */
export const MAX_FREE_QUANTITY = 1

export const maxQuantity = (unitPrice: number, stock: number): number =>
  unitPrice === 0 ? Math.min(MAX_FREE_QUANTITY, stock) : stock

/** A cart that costs nothing needs no payment step. */
export const isFreeCart = (cart: {
  total?: number | null
  items?: readonly unknown[] | null
}): boolean => cart.total === 0 && Boolean(cart.items?.length)
