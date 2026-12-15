type QuantityBadgeProps = {
  quantity: number
  /** Show the badge even when quantity is 1 (used in read-only checkout summaries). */
  showSingle?: boolean
}

/**
 * Quantity badge shown on a line item's thumbnail. By default renders only
 * when quantity > 1; pass `showSingle` on read-only summaries so every item
 * displays its count consistently.
 */
const QuantityBadge = ({ quantity, showSingle = false }: QuantityBadgeProps) => {
  if (quantity < 1 || (!showSingle && quantity <= 1)) {
    return null
  }

  return (
    <span
      role="img"
      aria-label={`Quantity ${quantity}`}
      className="absolute -bottom-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-xs text-paper tabular-nums"
    >
      <span aria-hidden="true" data-testid="product-quantity">
        {quantity}
      </span>
    </span>
  )
}

export default QuantityBadge
