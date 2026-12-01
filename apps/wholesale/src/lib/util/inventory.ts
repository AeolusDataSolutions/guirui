type VariantStock = {
  manage_inventory?: boolean | null
  allow_backorder?: boolean | null
  inventory_quantity?: number | null
}

export const isVariantInStock = (variant: VariantStock | undefined) =>
  !!variant &&
  (!variant.manage_inventory ||
    !!variant.allow_backorder ||
    (variant.inventory_quantity ?? 0) > 0)

export const isProductInStock = (product: {
  variants?: readonly VariantStock[] | null
}) => !!product.variants?.some(isVariantInStock)
