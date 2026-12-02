import type { MedusaContainer } from "@medusajs/framework/types"
import { completeCartWorkflow, processPaymentWorkflow } from "@medusajs/medusa/core-flows"
import { processRun } from "../../src/workflows/standing-order/process-run"
import { STRIPE_PROVIDER, type FakeStripe } from "./fake-stripe"
import { NEXT_SHIP_ON, NOW, SHIP_ON, type StandingOrderWorld } from "./standing-order-world"

/** What the Stripe-shaped run specs share. The world is built in `beforeAll`. */
export function stripeRunTools(
  container: () => MedusaContainer,
  stripe: FakeStripe,
  world: () => StandingOrderWorld,
) {
  const run = (runId: string, now: Date = NOW) => processRun(container(), runId, now, stripe.deps)
  const create = (changes: Record<string, unknown> = {}, runChanges: Record<string, unknown> = {}) =>
    world().createOrder({ provider_id: STRIPE_PROVIDER, payment_method_id: "pm_good", ...changes }, runChanges)
  const nextRuns = async (orderId: string) =>
    (await world().order(orderId)).runs.map(({ ship_on }) => ship_on).filter((shipOn) => shipOn !== SHIP_ON)
  const names = (orderId: string) => world().events(orderId).map(({ name }) => name.replace("standing_order.", ""))
  const useCard = (orderId: string, id: string) =>
    world().service.updateStandingOrders({ id: orderId, payment_method_id: id })
  const onlyIntent = () => {
    expect(stripe.intents.size).toBe(1)
    return [...stripe.intents.values()][0]
  }
  const webhookCompletes = async (runId: string) => {
    const cartId = (await world().run(runId)).cart_id as string
    return (await completeCartWorkflow(container()).run({ input: { id: cartId } })).result.id
  }
  /**
   * What Medusa does when Stripe's webhook says the payment succeeded:
   * authorize and capture the session, then complete the cart.
   */
  const webhookPays = async (runId: string) => {
    const { payment_session_id } = await world().run(runId)
    const intent = [...stripe.intents.values()].find(({ metadata }) => metadata.session_id === payment_session_id)
    await processPaymentWorkflow(container()).run({
      input: {
        action: "captured",
        data: { session_id: payment_session_id, amount: (intent?.amount ?? 0) / 100 },
      } as never,
      throwOnError: false,
    })
  }
  /** Dies once when a request or its answer passes. */
  const die = (when: "before" | "after", pattern: RegExp) => {
    stripe[when] = (request) => {
      if (pattern.test(request)) {
        stripe[when] = null
        throw new Error("connection lost")
      }
      return null
    }
  }
  /** One order, one charge, and nothing given back. */
  const expectOneOrder = async (runId: string, orderId: string) => {
    const placed = await world().placed(runId)
    expect(placed).toHaveLength(1)
    expect(placed[0].payment_collections[0].payments[0].captured_at).not.toBeNull()
    expect(await world().run(runId)).toMatchObject({ status: "succeeded", order_id: placed[0].id })
    expect(stripe.charges).toHaveLength(1)
    expect(stripe.refunds).toEqual([])
    expect(await nextRuns(orderId)).toEqual([NEXT_SHIP_ON])
    expect(names(orderId)).toEqual([])
  }
  const expectNothingCharged = async (runId: string) => {
    expect(stripe.charges).toEqual([])
    expect(await world().placed(runId)).toHaveLength(0)
  }

  return {
    run,
    create,
    nextRuns,
    names,
    useCard,
    onlyIntent,
    webhookCompletes,
    webhookPays,
    die,
    expectOneOrder,
    expectNothingCharged,
  }
}
