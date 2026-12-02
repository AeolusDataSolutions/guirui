import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { COMPANY_MODULE } from "../../../src/modules/company"
import { STANDING_ORDER_MODULE } from "../../../src/modules/standing-order"

jest.setTimeout(120 * 1000)

const address = {
  first_name: "Ada",
  last_name: "Buyer",
  address_1: "1 Main St",
  city: "Portland",
  province: "OR",
  postal_code: "97201",
  country_code: "us",
}

const orderInput = (overrides: Record<string, unknown> = {}) => ({
  customer_id: "cus_1",
  company_id: "comp_1",
  source_order_id: "order_1",
  region_id: "reg_1",
  currency_code: "usd",
  cadence_weeks: 4,
  ship_day: 1,
  next_ship_on: "2026-12-14",
  shipping_address: address,
  provider_id: "pp_system_default",
  consent_version: "2026-12-01",
  consented_at: new Date("2026-12-01T00:00:00Z"),
  ...overrides,
})

medusaIntegrationTestRunner({
  testSuite: ({ getContainer }) => {
    const service = () => getContainer().resolve(STANDING_ORDER_MODULE) as any

    describe("standing order module", () => {
      it("stores an order with defaults, items and runs", async () => {
        const created = await service().createStandingOrders(
          orderInput({
            source_order_id: "order_defaults",
            items: [{ variant_id: "variant_1", quantity: 3, held_amount: 12.5, held_until: "2027-01-31" }],
            runs: [{ ship_on: "2026-12-14", told_amount: 99.95 }],
          })
        )
        const [order] = await service().listStandingOrders(
          { id: created.id },
          { relations: ["items", "runs"] }
        )

        expect(order.status).toBe("active")
        expect(order.skip_next).toBe(false)
        expect(order.next_ship_on).toBe("2026-12-14")
        expect(order.shipping_address).toEqual(address)
        expect(order.items).toHaveLength(1)
        expect(Number(order.items[0].held_amount)).toBe(12.5)
        expect(order.runs).toHaveLength(1)
        expect(order.runs[0]).toMatchObject({
          status: "scheduled",
          attempt: 1,
          confirmed_attempt: 0,
          completion_attempts: 0,
        })
        expect(Number(order.runs[0].told_amount)).toBe(99.95)
      })

      it("indexes the placed order of a run, for the admin order page", async () => {
        const pg = getContainer().resolve(ContainerRegistrationKeys.PG_CONNECTION)
        const { rows } = await pg.raw(
          "select indexdef from pg_indexes where tablename = 'standing_order_run' and indexname = 'IDX_standing_order_run_order_id'",
        )
        expect(rows).toHaveLength(1)
        expect(rows[0].indexdef).toMatch(/\(order_id\) WHERE \(deleted_at IS NULL\)/)
      })

      it("rejects a second run with the same ship_on for one order", async () => {
        const order = await service().createStandingOrders(orderInput({ source_order_id: "order_runs" }))
        await service().createStandingOrderRuns({ standing_order_id: order.id, ship_on: "2026-12-14" })

        await expect(
          service().createStandingOrderRuns({ standing_order_id: order.id, ship_on: "2026-12-14" })
        ).rejects.toThrow()

        await expect(
          service().createStandingOrderRuns({ standing_order_id: order.id, ship_on: "2027-01-11" })
        ).resolves.toBeDefined()
      })

      it("rejects a second standing order for the same source order", async () => {
        await service().createStandingOrders(orderInput({ source_order_id: "order_dup" }))

        await expect(
          service().createStandingOrders(orderInput({ source_order_id: "order_dup" }))
        ).rejects.toThrow()
      })

      it("lets a source order be reused once its standing order is soft-deleted", async () => {
        const first = await service().createStandingOrders(orderInput({ source_order_id: "order_reuse" }))
        await service().softDeleteStandingOrders(first.id)

        await expect(
          service().createStandingOrders(orderInput({ source_order_id: "order_reuse" }))
        ).resolves.toBeDefined()
      })

      it("reads standing orders from the customer and company, and back", async () => {
        const container = getContainer()
        const customer = await container
          .resolve(Modules.CUSTOMER)
          .createCustomers({ email: "linked@example.com" })
        const company = await container
          .resolve(COMPANY_MODULE)
          .createCompanies({ name: "Linked Cafe", email: "linked-cafe@example.com" })
        const order = await service().createStandingOrders(
          orderInput({
            source_order_id: "order_links",
            customer_id: customer.id,
            company_id: company.id,
          })
        )
        const query = container.resolve(ContainerRegistrationKeys.QUERY)

        const { data: orders } = await query.graph({
          entity: "standing_order",
          fields: ["id", "customer.email", "company.name"],
          filters: { id: order.id },
        })
        // Read-only links are not in the types Medusa generates.
        const [linked] = orders as any[]
        expect(linked.customer.email).toBe("linked@example.com")
        expect(linked.company.name).toBe("Linked Cafe")

        const { data: customers } = await query.graph({
          entity: "customer",
          fields: ["id", "standing_orders.id"],
          filters: { id: customer.id },
        })
        expect((customers[0] as any).standing_orders.map((o: { id: string }) => o.id)).toEqual([order.id])

        const { data: companies } = await query.graph({
          entity: "company",
          fields: ["id", "standing_orders.id"],
          filters: { id: company.id },
        })
        expect((companies[0] as any).standing_orders.map((o: { id: string }) => o.id)).toEqual([order.id])
      })

      it("deletes items and runs with their order", async () => {
        const order = await service().createStandingOrders(
          orderInput({
            source_order_id: "order_cascade",
            items: [{ variant_id: "variant_2", quantity: 1 }],
            runs: [{ ship_on: "2026-12-14" }],
          })
        )
        await service().deleteStandingOrders(order.id)

        expect(await service().listStandingOrderItems({ standing_order_id: order.id })).toHaveLength(0)
        expect(await service().listStandingOrderRuns({ standing_order_id: order.id })).toHaveLength(0)
      })
    })
  },
})
