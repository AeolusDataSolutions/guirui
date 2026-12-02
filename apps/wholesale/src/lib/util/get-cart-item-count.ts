export function getCartItemCount(
  items?: readonly { quantity: number }[] | null
): number {
  return items?.reduce((count, { quantity }) => count + quantity, 0) ?? 0
}
