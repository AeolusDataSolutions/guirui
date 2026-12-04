/** Discount each ambassador code gives the friend, in percent. */
export const AMBASSADOR_DISCOUNT_PERCENT = 15

/**
 * Stored in the promotion's metadata (Medusa 2.23 promotions have no
 * description field) so a promotion can be traced back to the person from the
 * admin or a query, without opening the ambassador module.
 */
export function promotionMetadata(input: { name: string; email: string }): Record<string, string> {
  return {
    description: `Ambassador pilot: ${input.name} <${input.email}>`,
    ambassador_name: input.name,
    ambassador_email: input.email,
  }
}
