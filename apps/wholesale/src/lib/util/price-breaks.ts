export type PriceBreak = {
  min_quantity: number
  max_quantity: number | null
  amount: number
}

/** Orders of one tea this size or larger are quoted by hand. */
export const QUOTE_QUANTITY = 25

export const breakForQuantity = (
  breaks: readonly PriceBreak[],
  quantity: number
): PriceBreak | undefined =>
  breaks.find(
    ({ min_quantity, max_quantity }) =>
      quantity >= min_quantity &&
      (max_quantity === null || quantity <= max_quantity)
  )

export type QuantityRange =
  | { kind: "single"; from: number }
  | { kind: "range"; from: number; to: number }
  | { kind: "open"; from: number }

export const quantityRange = ({
  min_quantity,
  max_quantity,
}: PriceBreak): QuantityRange => {
  if (max_quantity === null) return { kind: "open", from: min_quantity }
  if (max_quantity === min_quantity)
    return { kind: "single", from: min_quantity }

  return { kind: "range", from: min_quantity, to: max_quantity }
}
