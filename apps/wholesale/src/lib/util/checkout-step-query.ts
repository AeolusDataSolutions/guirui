const CHECKOUT_STEPS = [
  "shipping-address",
  "billing-address",
  "delivery",
  "contact-details",
  "payment",
  "review",
]

type SearchParams = { [key: string]: string | string[] | undefined }

/**
 * The query string that opens checkout on its next unfinished step, or null when
 * the URL already names a step the page has or nothing is left to fill in.
 * Without a step every section renders closed, as if it were complete.
 */
export function checkoutStepQuery(
  searchParams: SearchParams,
  nextStep: string | null
): string | null {
  const { step, ...rest } = searchParams
  if (!nextStep || (typeof step === "string" && CHECKOUT_STEPS.includes(step))) {
    return null
  }

  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(rest)) {
    for (const entry of [value ?? []].flat()) query.append(key, entry)
  }
  query.set("step", nextStep)
  return query.toString()
}
