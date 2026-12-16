import path from "node:path"
import { createRequire } from "node:module"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { runDunningRetryWorkflow } from "@reorderjs/reorder/workflows"
import pauseUnpaidSubscriptions from "../../../src/jobs/pause-unpaid-subscriptions"
import { adminHeaders } from "../../utils/admin"
import { STRIPE_PROVIDER } from "../../utils/fake-stripe"
import { buildRenewalWorld, type RenewalWorld } from "../../utils/renewal-world"

jest.setTimeout(240_000)

const DAY = 86_400_000
const requireFromHere = createRequire(__filename)
const reorderRoot = path.dirname(requireFromHere.resolve("@reorderjs/reorder/package.json"))

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let world: RenewalWorld

    // The scheduler that runs every five minutes.
    const runScheduler = () => require(path.join(reorderRoot, ".medusa/server/src/jobs/process-renewal-cycles.js")).default(getContainer())
    const renewals = () => getContainer().resolve("renewal") as any
    const subscriptions = () => getContainer().resolve("subscription") as any
    const subscription = () => subscriptions().retrieveSubscription(world.subscriptionId)
    const cycle = () => renewals().retrieveRenewalCycle(world.cycleId)
    const scheduledCycles = () => renewals().listRenewalCycles({ subscription_id: world.subscriptionId, status: "scheduled" })
    const dunningCase = async () => ((await (getContainer().resolve("dunning") as any).listDunningCases({ subscription_id: world.subscriptionId })) as any[])[0]
    const reservations = () => getContainer().resolve(Modules.INVENTORY).listReservationItems({ inventory_item_id: world.inventoryItemId })
    const detail = async () => (await api.get(`/store/customers/me/subscriptions/${world.subscriptionId}`, world.headers)).data.subscription
    const orders = async () => {
      const { data } = await getContainer().resolve(ContainerRegistrationKeys.QUERY).graph({
        entity: "order",
        fields: ["id", "status", "metadata", "payment_collections.id"],
        filters: {},
      })
      return (data as any[]).filter((order) => order.metadata?.renewal_cycle_id === world.cycleId)
    }
    const pauseEvents = async () => {
      const { data } = await getContainer().resolve(ContainerRegistrationKeys.QUERY).graph({
        entity: "subscription_log",
        fields: ["id", "event_type"],
        filters: { subscription_id: world.subscriptionId },
      })
      return (data as any[]).filter((log) => /pause/.test(log.event_type))
    }
    const runPauseJob = () => pauseUnpaidSubscriptions(getContainer())

    // The card declines at the renewal, so a real dunning case starts, and the
    // real retry workflow then gives up on it.
    const failRenewalForGood = async () => {
      await runScheduler()
      expect(await cycle()).toMatchObject({ status: "failed" })
      expect((await subscription()).status).toBe("past_due")
      const started = await dunningCase()
      expect(started).toMatchObject({ status: "retry_scheduled" })
      // Each try fails the same way, so the retries run out.
      for (let attempt = 1; attempt <= 3 && (await dunningCase()).status !== "unrecovered"; attempt++) {
        await runDunningRetryWorkflow(getContainer()).run({ input: { dunning_case_id: started.id, ignore_schedule: true } })
      }
      expect(await dunningCase()).toMatchObject({ status: "unrecovered", renewal_order_id: expect.any(String) })
    }

    beforeEach(async () => {
      world = await buildRenewalWorld({ api, container: getContainer(), email: "payment-pause@example.com", reference: "SUB-PAUSE", paymentMethod: "pm_bad" })
    })

    it("cancels the unpaid renewal and pauses the subscription once, without charging", async () => {
      expect((await detail()).paused_for_payment).toBe(false)
      await failRenewalForGood()
      const [order] = await orders()
      expect(order.status).not.toBe("canceled")
      expect(await reservations()).toHaveLength(1)
      expect((await detail()).paused_for_payment).toBe(false)

      await runPauseJob()
      await runPauseJob()

      const paused = await subscription()
      expect(paused.status).toBe("paused")
      expect(paused.metadata.pause_context).toMatchObject({ reason: "payment_failed", triggered_by: null })
      expect(await pauseEvents()).toHaveLength(1)
      expect((await orders()).map((o) => o.status)).toEqual(["canceled"])
      expect(await reservations()).toHaveLength(0)
      expect(world.fake.charges).toHaveLength(0)
      expect(await detail()).toMatchObject({ status: "paused", paused_for_payment: true })
      expect(JSON.stringify(await detail())).not.toContain("pause_context")
    })

    it("resumes on the next date in the cadence, with one new cycle and no charge for the missed refill", async () => {
      await failRenewalForGood()
      await runPauseJob()
      expect(new Date((await subscription()).next_renewal_at).getTime()).toBe(world.due.getTime())

      const { data } = await api.post(`/store/customers/me/subscriptions/${world.subscriptionId}/resume`, {}, world.headers)
      const expected = new Date(world.due.getTime() + 28 * DAY).toISOString()
      expect(data.subscription).toMatchObject({ status: "active", next_renewal_at: expected, paused_for_payment: false })
      expect(new Date(expected).getTime()).toBeGreaterThan(Date.now())
      expect(new Date((await subscription()).next_renewal_at).toISOString()).toBe(expected)

      const upcoming = await scheduledCycles()
      expect(upcoming).toHaveLength(1)
      expect(new Date(upcoming[0].scheduled_for).toISOString()).toBe(expected)

      await runScheduler()
      expect(world.fake.charges).toHaveLength(0)
      expect(world.fake.confirms()).toHaveLength(0)
      expect(await orders()).toHaveLength(1)
      expect(await scheduledCycles()).toHaveLength(1)
      expect(await cycle()).toMatchObject({ status: "failed" })
      expect(await detail()).toMatchObject({ status: "active", paused_for_payment: false })
    })

    it("takes a new card while paused, and charges that card at the next renewal only", async () => {
      await failRenewalForGood()
      await runPauseJob()
      const url = `/store/customers/me/subscriptions/${world.subscriptionId}`
      const setup = await api.post(`${url}/payment-method-setup`, {}, world.headers)
      expect(setup.data).toMatchObject({ provider_id: STRIPE_PROVIDER, client_secret: expect.any(String) })
      await api.post(`${url}/payment-method-all`, { payment_method_id: "pm_good", provider_id: STRIPE_PROVIDER }, world.headers)
      expect(await subscription()).toMatchObject({ status: "paused", payment_context: { payment_method_reference: "pm_good" } })
      expect((await detail()).paused_for_payment).toBe(true)

      await api.post(`${url}/resume`, {}, world.headers)
      await runScheduler()
      expect(world.fake.charges).toHaveLength(0)

      // The next renewal falls due.
      const [next] = await scheduledCycles()
      await subscriptions().updateSubscriptions({ id: world.subscriptionId, next_renewal_at: world.due })
      await renewals().updateRenewalCycles({ id: next.id, scheduled_for: world.due })
      world.fake.after = (request) => request.startsWith("create ") && world.fake.settle(request.slice("create ".length))
      await runScheduler()
      expect(await renewals().retrieveRenewalCycle(next.id)).toMatchObject({ status: "succeeded" })
      expect(world.fake.charges).toHaveLength(1)
      expect((await subscription()).status).toBe("active")
    })

    it("also moves the date when staff resume it from the admin", async () => {
      await failRenewalForGood()
      await runPauseJob()
      await api.post(`/admin/subscriptions/${world.subscriptionId}/resume`, {}, adminHeaders)
      expect(new Date((await subscription()).next_renewal_at).getTime()).toBe(world.due.getTime() + 28 * DAY)
    })

    it("leaves an order alone when a payment exists on it", async () => {
      await failRenewalForGood()
      const [order] = await orders()
      // A payment recorded against the order's collection, as an authorization that arrived late would be.
      const payments = getContainer().resolve(Modules.PAYMENT) as any
      const collectionId = order.payment_collections[0].id
      const session = await payments.createPaymentSession(collectionId, { provider_id: STRIPE_PROVIDER, currency_code: "usd", amount: 28, data: {} })
      await payments.paymentService_.create({
        amount: 28, currency_code: "usd", provider_id: STRIPE_PROVIDER, data: {}, payment_collection_id: collectionId, payment_session: session.id,
      })
      const error = jest.spyOn(getContainer().resolve(ContainerRegistrationKeys.LOGGER), "error")

      await runPauseJob()

      expect((await subscription()).status).toBe("past_due")
      expect((await orders()).map((o) => o.status)).toEqual([order.status])
      expect(await reservations()).toHaveLength(1)
      expect(error).toHaveBeenCalledWith(expect.stringContaining(world.subscriptionId))
      expect(error).toHaveBeenCalledWith(expect.stringContaining(order.id))
    })

    it("leaves an order alone while a payment on it is not settled", async () => {
      await failRenewalForGood()
      const [order] = await orders()
      const payments = getContainer().resolve(Modules.PAYMENT) as any
      await payments.createPaymentSession(order.payment_collections[0].id, { provider_id: STRIPE_PROVIDER, currency_code: "usd", amount: 28, data: {} })

      await runPauseJob()

      expect((await subscription()).status).toBe("past_due")
      expect((await orders()).map((o) => o.status)).toEqual([order.status])
    })

    it("charges a replaced card on a retry, and then has nothing to pause", async () => {
      await runScheduler()
      const started = await dunningCase()
      const { payment_context } = await subscription()
      await subscriptions().updateSubscriptions({ id: world.subscriptionId, payment_context: { ...payment_context, payment_method_reference: "pm_good" } })
      // Stripe confirms an off-session charge as soon as it is created.
      world.fake.after = (request) => request.startsWith("create ") && world.fake.settle(request.slice("create ".length))
      await runDunningRetryWorkflow(getContainer()).run({ input: { dunning_case_id: started.id, ignore_schedule: true } })
      expect(await dunningCase()).toMatchObject({ status: "recovered" })
      expect(world.fake.charges).toHaveLength(1)

      await runPauseJob()
      expect((await subscription()).status).toBe("active")
      expect((await orders()).map((o) => o.status)).not.toContain("canceled")
    })

    it("leaves a subscription whose retries are still running past due", async () => {
      await runScheduler()
      await runPauseJob()
      expect((await subscription()).status).toBe("past_due")
      expect((await orders()).map((o) => o.status)).not.toContain("canceled")
    })

    it("keeps the date when a customer pauses and resumes for their own reasons", async () => {
      const later = new Date(Date.now() + 10 * DAY)
      await subscriptions().updateSubscriptions({ id: world.subscriptionId, next_renewal_at: later })
      await renewals().updateRenewalCycles({ id: world.cycleId, scheduled_for: later })

      const paused = await api.post(`/store/customers/me/subscriptions/${world.subscriptionId}/pause`, { reason: "away" }, world.headers)
      expect(paused.data.subscription).toMatchObject({ status: "paused", paused_for_payment: false })
      const resumed = await api.post(`/store/customers/me/subscriptions/${world.subscriptionId}/resume`, {}, world.headers)
      expect(resumed.data.subscription).toMatchObject({ status: "active", next_renewal_at: later.toISOString(), paused_for_payment: false })
    })

    it("keeps a past date when a customer resumes an ordinary pause", async () => {
      await api.post(`/store/customers/me/subscriptions/${world.subscriptionId}/pause`, { reason: "away" }, world.headers)
      await api.post(`/store/customers/me/subscriptions/${world.subscriptionId}/resume`, {}, world.headers)
      expect(new Date((await subscription()).next_renewal_at).getTime()).toBe(world.due.getTime())
    })
  },
})
