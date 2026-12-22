type CheckoutStepState = {
  countryCode: string
  step: string | undefined
  /** Currency the cart was in before this request moved it, if it moved. */
  switchedFrom: string | null
  hasShippingAddress: boolean
}

/**
 * A country change clears the shipping address, so checkout must restart at
 * the address step: after a move on this request, and whenever a later step is
 * opened without an address. Returns null when the page can render as asked.
 */
export function checkoutStepRedirect({
  countryCode,
  step,
  switchedFrom,
  hasShippingAddress,
}: CheckoutStepState): string | null {
  if (step === "address") return null

  const address = `/${countryCode}/checkout?step=address`
  if (switchedFrom) {
    return `${address}&switched=${encodeURIComponent(switchedFrom)}`
  }
  return step && !hasShippingAddress ? address : null
}
