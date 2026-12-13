import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

export const STRIPE_PROVIDER = "pp_stripe_stripe"
export const STRIPE_CUSTOMER = "cus_1"

type Card = {
  customer: string | null
  type?: string
  outcome: "succeed" | "decline" | "authenticate" | "process"
}
type FakeIntent = {
  id: string
  object: "payment_intent"
  status: string
  amount: number
  currency: string
  customer: string | null
  payment_method: string | null
  metadata: Record<string, string>
  latest_charge: { refunded: boolean; amount_refunded: number } | null
  last_payment_error: { code: string } | null
  created: number
}

const reply = (status: number, body: unknown) => ({
  ok: status < 300,
  status,
  text: async () => JSON.stringify(body),
})
const refused = (status: number, error: Record<string, unknown>) => reply(status, { error })

/**
 * Stripe in memory: payment intents, saved cards, idempotency keys and refunds,
 * as far as standing orders use them. Counts what matters: money taken.
 */
export class FakeStripe {
  intents = new Map<string, FakeIntent>()
  cards: Record<string, Card> = {}
  /** Requests to Stripe, as "POST confirm pi_1". */
  requests: string[] = []
  confirmKeys: string[] = []
  charges: string[] = []
  refunds: string[] = []
  canceled: string[] = []
  /** Card setups started, as the customer they were for. */
  setups: { customer: string; usage: string; payment_method_types: string[] }[] = []
  /** Throws, or answers instead of Stripe, before a request has any effect. */
  before: ((request: string) => unknown) | null = null
  /** Throws after the request had its effect, as a lost answer. */
  after: ((request: string) => unknown) | null = null
  private keys = new Map<string, { request: string; body: string; answer: ReturnType<typeof reply> }>()
  private count = 0

  constructor() {
    this.reset()
  }

  reset() {
    this.intents.clear()
    this.keys.clear()
    this.requests = []
    this.confirmKeys = []
    this.charges = []
    this.refunds = []
    this.canceled = []
    this.setups = []
    this.before = null
    this.after = null
    this.cards = {
      pm_good: { customer: STRIPE_CUSTOMER, outcome: "succeed" },
      pm_bad: { customer: STRIPE_CUSTOMER, outcome: "decline" },
      pm_3ds: { customer: STRIPE_CUSTOMER, outcome: "authenticate" },
      pm_slow: { customer: STRIPE_CUSTOMER, outcome: "process" },
      pm_bank: { customer: STRIPE_CUSTOMER, type: "us_bank_account", outcome: "succeed" },
      pm_other: { customer: "cus_2", outcome: "succeed" },
      pm_gone: { customer: null, outcome: "succeed" },
    }
  }

  /** A saved payment method as Stripe lists it for a customer. */
  paymentMethod(id: string) {
    const card = this.cards[id]
    const type = card.type ?? "card"
    return { id, type, customer: card.customer, ...(type === "card" ? { card: { brand: "visa", last4: "4242" } } : {}) }
  }

  get deps() {
    return {
      stripe: { fetch: this.fetch as any, apiKey: "sk_test_fake" },
      env: process.env,
    }
  }

  confirms() {
    return this.requests.filter((request) => request.startsWith("POST confirm"))
  }

  /** What Medusa's Stripe provider does when a payment session is created. */
  createIntent(input: {
    amount: number
    currency: string
    customer: string | null
    payment_method: string | null
    metadata: Record<string, string>
  }): FakeIntent {
    this.count += 1
    const intent: FakeIntent = {
      id: `pi_${this.count}`,
      object: "payment_intent",
      status: input.payment_method ? "requires_confirmation" : "requires_payment_method",
      latest_charge: null,
      last_payment_error: null,
      created: Math.floor(Date.now() / 1000),
      ...input,
    }
    this.intents.set(intent.id, intent)
    return intent
  }

  fetch = async (url: string, init: RequestInit) => {
    const { pathname, searchParams } = new URL(url)
    const [, resource, id, action] = pathname.replace("/v1", "").split("/")
    const name = [init.method, action ?? (id ? "read" : "list"), id ?? resource].join(" ")
    this.requests = [...this.requests, name]
    const instead = this.before?.(name)
    if (instead) {
      return instead as ReturnType<typeof reply>
    }
    const key = (init.headers as Record<string, string>)["Idempotency-Key"]
    const form = new URLSearchParams(String(init.body ?? ""))
    const answer = key
      ? this.once(key, name, form, () => this.answer(init.method!, resource, id, action, form, searchParams))
      : this.answer(init.method!, resource, id, action, form, searchParams)
    if (action === "confirm") {
      this.confirmKeys = [...this.confirmKeys, key]
    }
    await this.after?.(name)
    return answer
  }

  private once(key: string, request: string, form: URLSearchParams, run: () => ReturnType<typeof reply>) {
    const known = this.keys.get(key)
    if (known) {
      return known.request === request && known.body === form.toString()
        ? known.answer
        : refused(400, { type: "idempotency_error" })
    }
    const answer = run()
    this.keys.set(key, { request, body: form.toString(), answer })
    return answer
  }

  private answer(
    method: string,
    resource: string,
    id: string | undefined,
    action: string | undefined,
    form: URLSearchParams,
    search: URLSearchParams,
  ) {
    if (resource === "payment_methods") {
      const card = this.cards[id!]
      return card
        ? reply(200, { id, type: card.type ?? "card", customer: card.customer, card: { brand: "visa", last4: "4242" } })
        : refused(404, { code: "resource_missing" })
    }
    if (resource === "refunds") {
      return this.refund(form.get("payment_intent")!)
    }
    if (!id) {
      const data = [...this.intents.values()].filter(({ customer }) => customer === search.get("customer"))
      return reply(200, { data, has_more: false })
    }
    const intent = this.intents.get(id)
    if (!intent) {
      return refused(404, { code: "resource_missing" })
    }
    if (method === "GET") {
      return reply(200, intent)
    }
    return action === "cancel" ? this.cancel(intent) : this.confirm(intent, form)
  }

  private change(id: string, changes: Partial<FakeIntent>) {
    this.intents.set(id, { ...this.intents.get(id)!, ...changes })
    return this.intents.get(id)!
  }

  private cancel(intent: FakeIntent) {
    if (["succeeded", "canceled"].includes(intent.status)) {
      return refused(400, { type: "invalid_request_error", code: "payment_intent_unexpected_state" })
    }
    this.canceled = [...this.canceled, intent.id]
    return reply(200, this.change(intent.id, { status: "canceled" }))
  }

  private confirm(intent: FakeIntent, form: URLSearchParams) {
    const method = form.get("payment_method")!
    const card = this.cards[method]
    if (form.get("off_session") !== "true" || !card || card.customer !== intent.customer) {
      return refused(400, { type: "invalid_request_error" })
    }
    if (["succeeded", "canceled", "processing"].includes(intent.status)) {
      return refused(400, { type: "invalid_request_error", code: "payment_intent_unexpected_state" })
    }
    if (card.outcome === "succeed") {
      this.charges = [...this.charges, intent.id]
      return reply(
        200,
        this.change(intent.id, {
          status: "succeeded",
          payment_method: method,
          last_payment_error: null,
          latest_charge: { refunded: false, amount_refunded: 0 },
        }),
      )
    }
    if (card.outcome === "process") {
      return reply(200, this.change(intent.id, { status: "processing", payment_method: method }))
    }
    const code = card.outcome === "decline" ? "card_declined" : "authentication_required"
    const payment_intent = this.change(intent.id, {
      status: "requires_payment_method",
      payment_method: null,
      last_payment_error: { code },
    })
    return refused(402, { type: "card_error", code, payment_intent })
  }

  refund(id: string) {
    const intent = this.intents.get(id)!
    if (intent.latest_charge?.refunded) {
      return refused(400, { type: "invalid_request_error", code: "charge_already_refunded" })
    }
    this.refunds = [...this.refunds, id]
    this.change(id, { latest_charge: { refunded: true, amount_refunded: intent.amount } })
    return reply(200, { id: `re_${id}`, status: "succeeded" })
  }

  settle(id: string) {
    this.charges = [...this.charges, id]
    this.change(id, { status: "succeeded", latest_charge: { refunded: false, amount_refunded: 0 } })
  }
}

const sessionStatus: Record<string, string> = {
  succeeded: "captured",
  canceled: "canceled",
  requires_action: "requires_more",
}

/**
 * Registers the fake as Medusa's card provider in a region, with the buyer as a
 * Stripe customer. Sessions behave as the real provider's do; no request leaves
 * the process.
 */
export async function installFakeStripe(
  container: MedusaContainer,
  fake: FakeStripe,
  { regionId, customerId }: { regionId: string; customerId: string },
): Promise<void> {
  const payment = container.resolve(Modules.PAYMENT) as any
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const providers = payment.paymentProviderService_
  await providers.create([{ id: STRIPE_PROVIDER, is_enabled: true }]).catch((error: Error) => {
    if (!/already exists/i.test(error.message)) throw error
  })
  await link.create({
    [Modules.REGION]: { region_id: regionId },
    [Modules.PAYMENT]: { payment_provider_id: STRIPE_PROVIDER },
  }).catch((error: Error) => {
    if (!/already exists|duplicate key|unique constraint/i.test(error.message)) throw error
  })
  const holder = await payment.accountHolderService_.create({
    external_id: STRIPE_CUSTOMER,
    email: "buyer@example.com",
    data: { id: STRIPE_CUSTOMER },
    provider_id: STRIPE_PROVIDER,
  })
  await link.create({
    [Modules.CUSTOMER]: { customer_id: customerId },
    [Modules.PAYMENT]: { account_holder_id: holder.id },
  })

  const statusOf = (data: any) => {
    const intent = fake.intents.get(data.id)!
    const failed = intent.status === "requires_payment_method" && intent.last_payment_error
    return { data: { ...intent }, status: failed ? "error" : sessionStatus[intent.status] ?? "pending" }
  }
  const stub: Record<string, (input: any) => unknown> = {
    createSession: ({ amount, currency_code, data, context }) => {
      // As Stripe does: both settings together are refused.
      if (data.payment_method_types && data.automatic_payment_methods?.enabled !== false) {
        throw new Error("You may only specify one of automatic_payment_methods, payment_method_types")
      }
      const intent = fake.createIntent({
        amount: Math.round(Number(amount) * 100),
        currency: currency_code,
        customer: context?.account_holder?.data?.id ?? null,
        payment_method: data.payment_method ?? null,
        metadata: { ...data.metadata, session_id: data.session_id },
      })
      // A card that declines an immediate off-session charge: the real provider
      // does not throw, it returns the failed intent as a session in error.
      if (data.confirm && data.off_session && fake.cards[data.payment_method]?.outcome === "decline") {
        fake.intents.set(intent.id, { ...intent, status: "requires_payment_method", payment_method: null, last_payment_error: { code: "card_declined" } })
        return { id: intent.id, ...statusOf(intent) }
      }
      fake.after?.(`create ${intent.id}`)
      return { id: intent.id, data: { ...intent }, status: "pending" }
    },
    updateSession: ({ amount, data }) => {
      if (data?.amount !== Math.round(Number(amount) * 100)) {
        throw new Error("Unexpected update of a payment at Stripe")
      }
      return { data, status: "pending" }
    },
    deleteSession: ({ data }) => {
      const intent = fake.intents.get(data?.id)
      if (intent && !["succeeded", "canceled"].includes(intent.status)) {
        fake.intents.set(intent.id, { ...intent, status: "canceled" })
        fake.canceled = [...fake.canceled, intent.id]
      }
      return { data }
    },
    authorizePayment: ({ data }) => statusOf(data),
    capturePayment: ({ data }) => ({ data }),
    cancelPayment: () => {
      throw new Error("A succeeded payment cannot be canceled")
    },
    refundPayment: ({ data }) => {
      fake.refund(data.id)
      return { data }
    },
    savePaymentMethod: ({ context, data }) => {
      const customer = context?.account_holder?.data?.id
      fake.setups = [...fake.setups, { customer, ...data }]
      const id = `seti_${fake.setups.length}`
      return { id, data: { id, object: "setup_intent", customer, client_secret: `${id}_secret_fake`, ...data } }
    },
    listPaymentMethods: ({ context }) =>
      Object.keys(fake.cards)
        .filter((id) => fake.cards[id].customer === context?.account_holder?.data?.id)
        .map((id) => ({ id, data: fake.paymentMethod(id) })),
    createAccountHolder: () => {
      throw new Error("Unexpected new Stripe customer")
    },
  }
  for (const [name, run] of Object.entries(stub)) {
    const real = providers[name].bind(providers)
    providers[name] = async (providerId: string, input: unknown) =>
      providerId === STRIPE_PROVIDER ? run(input) : real(providerId, input)
  }
}
