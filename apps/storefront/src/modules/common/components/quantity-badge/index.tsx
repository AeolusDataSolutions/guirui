type QuantityBadgeProps = {
  quantity: number
}

/**
 * Quantity badge shown on a line item's thumbnail when there is more than
 * one. The quantity itself is the accessible label; at quantity 1 the badge
 * would only repeat what the line total already says, so nothing renders.
 */
const QuantityBadge = ({ quantity }: QuantityBadgeProps) => {
  if (quantity <= 1) {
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
