import { CANADA_STRIPE_CARD_PROVIDER, MANUAL_PROVIDER, isStripeCardProvider } from "../../scripts/payment-providers"
import {
  cancelIntent,
  confirmIntent,
  findIntentsForRun,
  refundIntent,
  retrieveIntent,
  retrievePaymentMethod,
  type Intent,
  type PaymentMethod,
  type StripeDeps,
} from "./stripe-intents"

/** The payment side of a run. */
export type RunGateway = {
  isStripe: boolean
  /** The id of the payment behind a Medusa payment session, or null. */
  intentIdOf(session: { id: string; data?: unknown }): string | null
  retrieve(id: string): Promise<Intent>
  confirm(id: string, input: { paymentMethod: string; idempotencyKey: string }): Promise<Intent>
  refund(id: string, input: { idempotencyKey: string }): Promise<void>
  cancel(id: string): Promise<Intent>
  paymentMethod(id: string): Promise<PaymentMethod | null>
  intentsForRun(input: { customerId: string; runId: string; since: Date }): Promise<Intent[]>
}

const stripeGateway = (stripe: StripeDeps): RunGateway => ({
  isStripe: true,
  intentIdOf: ({ data }) => {
    const id = (data as { id?: unknown } | null | undefined)?.id
    return typeof id === "string" && id.startsWith("pi_") ? id : null
  },
  retrieve: (id) => retrieveIntent(id, stripe),
  confirm: (id, input) => confirmIntent(id, input, stripe),
  refund: (id, input) => refundIntent(id, input, stripe),
  cancel: (id) => cancelIntent(id, stripe),
  paymentMethod: (id) => retrievePaymentMethod(id, stripe),
  intentsForRun: (input) => findIntentsForRun(input, stripe),
})

/**
 * The manual provider takes no money. In tests its payment session stands for a
 * payment that succeeded as soon as it was created.
 */
const manualGateway = (refunded: boolean): RunGateway => {
  const retrieve = async (id: string): Promise<Intent> => ({
    id,
    status: "succeeded",
    amount: 0,
    currency: "usd",
    customerId: null,
    paymentMethodId: null,
    refunded,
    error: null,
    metadata: {},
  })
  return {
    isStripe: false,
    intentIdOf: ({ id }) => id,
    retrieve,
    confirm: retrieve,
    refund: async () => undefined,
    cancel: retrieve,
    paymentMethod: async () => null,
    intentsForRun: async () => [],
  }
}

/** Null for a provider that a standing order cannot charge. */
export function gatewayFor(
  providerId: string,
  { stripe, env, refunded }: {
    stripe: StripeDeps
    env: Record<string, string | undefined>
    refunded: boolean
  },
): RunGateway | null {
  if (isStripeCardProvider(providerId)) {
    return stripeGateway(
      providerId === CANADA_STRIPE_CARD_PROVIDER
        ? { ...stripe, apiKey: env.STRIPE_CA_API_KEY }
        : stripe,
    )
  }
  return providerId === MANUAL_PROVIDER && env.NODE_ENV === "test" ? manualGateway(refunded) : null
}
