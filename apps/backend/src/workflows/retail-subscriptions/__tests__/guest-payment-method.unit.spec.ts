import { MedusaError } from "@medusajs/framework/utils"
import { assertGuestPaymentMethodIsThisPayment } from "../guest-payment-method"

const holder = { id: "ahld_1", provider_id: "pp_stripe_stripe", external_id: "cus_stripe_1", data: { id: "cus_stripe_1" } }
const session = (data: Record<string, unknown>) => ({ id: "payses_1", provider_id: "pp_stripe_stripe", data })
const cart = (sessions: unknown[]) => ({ id: "cart_1", customer_id: "cus_1", payment_collection: { payment_sessions: sessions } }) as never

const intent = (over: Record<string, unknown> = {}) => ({ object: "payment_intent", id: "pi_1", status: "succeeded", amount: 100, currency: "usd", customer: "cus_stripe_1", payment_method: "pm_new", ...over })

const setup = ({ hasAccount = false, methods = [{ id: "pm_new", data: { created: 200 } }, { id: "pm_old", data: { created: 100 } }], pi = intent(), customerHolders = [holder] }: { hasAccount?: boolean; methods?: unknown[]; pi?: Record<string, unknown>; customerHolders?: unknown[] } = {}) => {
  const graph = jest.fn(async () => ({ data: [{ id: "cus_1", has_account: hasAccount, account_holders: customerHolders }] }))
  const listPaymentMethods = jest.fn(async () => methods)
  const container = { resolve: (key: string) => (key === "query" ? { graph } : { listPaymentMethods }) } as never
  const fetch = jest.fn(async () => ({ ok: true, status: 200, text: async () => JSON.stringify(pi) }))
  return { container, fetch, listPaymentMethods, deps: { fetch, apiKey: "sk_test_x" } }
}
const failure = async (promise: Promise<unknown>) => {
  const error = await promise.then(() => null, (e) => e)
  expect(error).toBeInstanceOf(MedusaError)
  expect(error.type).toBe(MedusaError.Types.INVALID_DATA)
}

describe("assertGuestPaymentMethodIsThisPayment", () => {
  it("leaves registered customers on the saved-card fallback", async () => {
    const { container, fetch, deps } = setup({ hasAccount: true })
    await assertGuestPaymentMethodIsThisPayment(container, cart([session({ id: "pi_1" })]), deps)
    expect(fetch).not.toHaveBeenCalled()
  })

  it("skips sessions that already carry this payment's method", async () => {
    const { container, fetch, deps } = setup()
    await assertGuestPaymentMethodIsThisPayment(container, cart([session({ id: "pi_1", payment_method: "pm_new" })]), deps)
    expect(fetch).not.toHaveBeenCalled()
  })

  it("accepts when the intent's card is the newest saved card", async () => {
    const { container, deps } = setup()
    await expect(assertGuestPaymentMethodIsThisPayment(container, cart([session({ id: "pi_1" })]), deps)).resolves.toBeUndefined()
  })

  it("refuses when an older card would be picked instead of this payment's", async () => {
    const { container, deps } = setup({ pi: intent({ payment_method: "pm_old" }) })
    await failure(assertGuestPaymentMethodIsThisPayment(container, cart([session({ id: "pi_1" })]), deps))
  })

  it("refuses when the intent never saved a card or is unconfirmed", async () => {
    await failure(assertGuestPaymentMethodIsThisPayment(...(() => { const s = setup({ pi: intent({ payment_method: null }) }); return [s.container, cart([session({ id: "pi_1" })]), s.deps] as const })()))
    await failure(assertGuestPaymentMethodIsThisPayment(...(() => { const s = setup({ pi: intent({ status: "requires_payment_method" }) }); return [s.container, cart([session({ id: "pi_1" })]), s.deps] as const })()))
  })

  it("refuses an intent that belongs to another Stripe customer", async () => {
    const { container, deps } = setup({ pi: intent({ customer: "cus_stripe_other" }) })
    await failure(assertGuestPaymentMethodIsThisPayment(container, cart([session({ id: "pi_1" })]), deps))
  })

  it("refuses a session without an intent id or a holder", async () => {
    const a = setup()
    await failure(assertGuestPaymentMethodIsThisPayment(a.container, cart([session({})]), a.deps))
    const b = setup({ customerHolders: [] })
    await failure(assertGuestPaymentMethodIsThisPayment(b.container, cart([session({ id: "pi_1" })]), b.deps))
  })

  it("ignores non-Stripe sessions", async () => {
    const { container, fetch, deps } = setup()
    await assertGuestPaymentMethodIsThisPayment(container, cart([{ id: "s", provider_id: "pp_system_default", data: {} }]), deps)
    expect(fetch).not.toHaveBeenCalled()
  })
})
