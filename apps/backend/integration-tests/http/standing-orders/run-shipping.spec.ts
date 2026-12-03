import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { estimateRun } from "../../../src/utils/standing-order/estimate"
import { processRun } from "../../../src/workflows/standing-order/process-run"
import { adminHeaders } from "../../utils/admin"
import { buildStandingOrderWorld, NOW, type StandingOrderWorld } from "../../utils/standing-order-world"
import { applyShippingPolicy, useLiveShippingPrices } from "../../utils/wholesale-shipping"

jest.setTimeout(240 * 1000)

// Runs under the wholesale shipping policy: US$15 below US$250, free above it,
// free for a first order, and always free for a standing order run.
medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let s: StandingOrderWorld
    const container = () => getContainer()
    const run = (runId: string) => processRun(container(), runId, NOW)
    // One unit is US$60 on the run, well below the free threshold.
    const small = [
      { variant_id: "", quantity: 1, held_amount: 60, held_until: "2999-01-01" },
    ]

    beforeAll(async () => {
      s = await buildStandingOrderWorld({ api, adminHeaders, container: container() })
      small[0].variant_id = s.w.wholesale.variantId
      await useLiveShippingPrices({
        api,
        adminHeaders,
        container: container(),
        shippingOptionId: s.w.wholesale.shippingOptionId,
        afterFreeShippingRelease: true,
      })
      await applyShippingPolicy(container())
    })
    beforeEach(() => {
      process.env.STANDING_ORDERS_ENABLED = "true"
      s.restore()
    })
    afterAll(() => {
      delete process.env.STANDING_ORDERS_ENABLED
    })

    it("ships a run below the free threshold for free", async () => {
      const { orderId, runId } = await s.createOrder({}, {}, small)
      expect((await estimateRun(container(), orderId)).problem).toBeNull()
      expect(await run(runId)).toBe("adopt_order")

      const orders = await s.placed(runId)
      expect(orders).toHaveLength(1)
      expect(Number(orders[0].total)).toBe(60)
      expect(orders[0].shipping_methods.map(({ amount }) => Number(amount))).toEqual([0])
    })

    it("holds a run whose free shipping is misconfigured, leaving no cart", async () => {
      const options = (
        await api.get("/admin/shipping-options?fields=*prices,*type", adminHeaders)
      ).data.shipping_options
      const free = options.find(({ type }) => type.code === "free")
      await api.post(
        `/admin/shipping-options/${free.id}`,
        { prices: free.prices.map(({ id }) => ({ id, amount: 7, currency_code: "usd" })) },
        adminHeaders,
      )
      const { runId } = await s.createOrder({}, {}, small)
      expect(await run(runId)).toBe("hold")
      expect((await s.run(runId)).last_error).toMatch(/shipping/i)
      expect(await s.carts(runId)).toHaveLength(0)
    })
  },
})
