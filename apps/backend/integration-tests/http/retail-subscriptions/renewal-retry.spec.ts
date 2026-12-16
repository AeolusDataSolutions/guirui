import path from "node:path"
import { createRequire } from "node:module"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { adminHeaders } from "../../utils/admin"
import { FakeStripe, STRIPE_PROVIDER } from "../../utils/fake-stripe"
import { buildRenewalWorld } from "../../utils/renewal-world"

jest.setTimeout(240_000)

const HOUR = 3_600_000
const EMAIL = "renewal-retry@example.com"
const requireFromHere = createRequire(__filename)
const reorderRoot = path.dirname(requireFromHere.resolve("@reorderjs/reorder/package.json"))

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let subscriptionId: string
    let cycleId: string
    let inventoryItemId: string
    let locationId: string
    let fake: FakeStripe

    // The scheduler that runs every five minutes.
    const runScheduler = () => require(path.join(reorderRoot, ".medusa/server/src/jobs/process-renewal-cycles.js")).default(getContainer())
    const renewals = () => getContainer().resolve("renewal") as any
    const cycle = () => renewals().retrieveRenewalCycle(cycleId)
    const renewalOrders = async () => {
      const { data } = await getContainer().resolve(ContainerRegistrationKeys.QUERY).graph({
        entity: "order",
        fields: ["id", "status", "metadata"],
        filters: {},
      })
      return (data as any[]).filter((order) => order.metadata?.renewal_cycle_id === cycleId)
    }
    const setStock = (quantity: number) =>
      api.post(`/admin/inventory-items/${inventoryItemId}/location-levels/${locationId}`, { stocked_quantity: quantity }, adminHeaders)

    beforeEach(async () => {
      const world = await buildRenewalWorld({ api, container: getContainer(), email: EMAIL, reference: "SUB-RETRY", paymentMethod: "pm_good" })
      ;({ subscriptionId, cycleId, inventoryItemId, locationId, fake } = world)
      await setStock(0)
    })

    it("waits between tries when a renewal fails before payment", async () => {
      await runScheduler()
      expect(await cycle()).toMatchObject({ status: "failed", attempt_count: 1, generated_order_id: null })
      expect((await cycle()).last_error).toMatch(/inventory|stock/i)

      await runScheduler()
      await runScheduler()
      expect((await cycle()).attempt_count).toBe(1)

      await renewals().updateRenewalCycles({ id: cycleId, processed_at: new Date(Date.now() - 2 * HOUR) })
      await runScheduler()
      expect((await cycle()).attempt_count).toBe(2)
      expect(fake.charges).toHaveLength(0)
    })

    it("does not pile up canceled orders when a renewal fails after its order exists", async () => {
      await setStock(5)
      await (getContainer().resolve("subscription") as any).updateSubscriptions({
        id: subscriptionId,
        payment_context: { payment_provider_id: STRIPE_PROVIDER, payment_method_reference: null },
      })
      await runScheduler()
      await runScheduler()
      await runScheduler()
      expect(await cycle()).toMatchObject({ status: "failed", generated_order_id: null })
      expect((await renewalOrders()).map((order) => order.status)).toEqual(["canceled"])
    })

    it("stops after the last try and still renews when staff force it", async () => {
      await runScheduler()
      await renewals().updateRenewalCycles({ id: cycleId, attempt_count: 6, processed_at: new Date(Date.now() - 1000 * HOUR) })
      await runScheduler()
      expect(await cycle()).toMatchObject({ status: "failed", attempt_count: 6 })

      await setStock(5)
      // Stripe confirms an off-session renewal as soon as it is created.
      fake.after = (request) => request.startsWith("create ") && fake.settle(request.slice("create ".length))
      await api.post(`/admin/renewals/${cycleId}/force`, { reason: "restocked" }, adminHeaders)
      expect(await cycle()).toMatchObject({ status: "succeeded" })
      expect(fake.charges).toHaveLength(1)
      const upcoming = await renewals().listRenewalCycles({ subscription_id: subscriptionId, status: "scheduled" })
      expect(upcoming).toHaveLength(1)
    })
  },
})
