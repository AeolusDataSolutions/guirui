/** What to do with a Stripe SetupIntent: only a succeeded one that names its card is saved. */
export type CardSetupStep =
  | { action: "save"; paymentMethodId: string }
  | { action: "error" }

export function cardSetupStep(status: string | undefined, paymentMethod: unknown): CardSetupStep {
  return status === "succeeded" && typeof paymentMethod === "string" && paymentMethod
    ? { action: "save", paymentMethodId: paymentMethod }
    : { action: "error" }
}

/** The client secret and Stripe provider the store answers when a card form starts. */
export function parseCardSetupStart(
  raw: unknown
): { clientSecret: string; providerId: string } | null {
  if (typeof raw !== "object" || raw === null) {
    return null
  }
  const { client_secret: clientSecret, provider_id: providerId } = raw as Record<string, unknown>
  return typeof clientSecret === "string" &&
    clientSecret.trim() !== "" &&
    typeof providerId === "string" &&
    providerId !== ""
    ? { clientSecret, providerId }
    : null
}

/** The SetupIntent secret Stripe put in the address when it sent the buyer back, if it was for this subscription. */
export function returnedSetupSecret(search: string, subscriptionId: string): string | null {
  const params = new URLSearchParams(search)
  const secret = params.get("setup_intent_client_secret")
  return params.get("card_for") === subscriptionId && secret ? secret : null
}
