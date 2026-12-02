import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { COMPANY_MODULE } from "../../src/modules/company"
import { STANDING_ORDER_MODULE } from "../../src/modules/standing-order"
import { createAdminUser } from "./admin"
import { createApplicant, type Applicant } from "./wholesale-approval"
import { buildWholesaleWorld, type WholesaleWorld } from "./wholesale-world"

/** A Tuesday and the Monday before it, at noon in Los Angeles. */
export const SHIP_ON = "2027-01-12"
export const CHARGE_ON = "2027-01-11"
export const NEXT_SHIP_ON = "2027-02-09"
export const NOW = new Date(`${CHARGE_ON}T20:00:00Z`)

export const daysLater = (days: number, from: Date = NOW) =>
  new Date(from.getTime() + days * 24 * 60 * 60 * 1000)
export const minutesLater = (minutes: number, from: Date = NOW) =>
  new Date(from.getTime() + minutes * 60 * 1000)

/**
 * A time a run wrote: the time it was given plus the little that passed while it
 * worked, as processRun moves its clock on.
 */
export const expectAround = (actual: unknown, expected: Date) => {
  const late = new Date(actual as Date).getTime() - expected.getTime()
  expect(late).toBeGreaterThanOrEqual(0)
  expect(late).toBeLessThan(60 * 1000)
}

/** Units on the test order, and what they cost. */
export const QUANTITY = 5
export const UNIT = 73.17
export const TOTAL = 365.85

type Emitted = { name: string; data: { id: string; run_id?: string; reason?: string } }

/** A wholesale world with an approved buyer, and ways to look at runs. */
export async function buildStandingOrderWorld(
  { api, adminHeaders, container }: { api: any; adminHeaders: any; container: MedusaContainer },
) {
  await createAdminUser(adminHeaders, container)
  const w: WholesaleWorld = await buildWholesaleWorld({ api, adminHeaders, container })
  const buyer: Applicant = await createApplicant({ api, world: w, email: "runs@example.com" })
  await api.post(`/admin/companies/${buyer.companyId}/approve`, {}, adminHeaders)

  const service = container.resolve(STANDING_ORDER_MODULE) as any
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const emitted: Emitted[] = []
  const bus = container.resolve(Modules.EVENT_BUS) as any
  const emit = bus.emit.bind(bus)
  bus.emit = (message: any, ...rest: unknown[]) => {
    ;[message].flat().forEach((one) => emitted.push(one))
    return emit(message, ...rest)
  }

  let count = 0
  const createOrder = async (
    changes: Record<string, unknown> = {},
    runChanges: Record<string, unknown> = {},
    items: Record<string, unknown>[] = [{ variant_id: w.wholesale.variantId, quantity: QUANTITY }],
  ) => {
    count += 1
    const order = await service.createStandingOrders({
      customer_id: buyer.customerId,
      company_id: buyer.companyId,
      source_order_id: `order_source_${count}`,
      region_id: w.regionId,
      currency_code: "usd",
      cadence_weeks: 4,
      ship_day: 2,
      next_ship_on: SHIP_ON,
      shipping_address: {
        first_name: "Ada",
        last_name: "Buyer",
        address_1: "1 Main St",
        city: "Seattle",
        province: "WA",
        postal_code: "98101",
        country_code: "us",
      },
      provider_id: "pp_system_default",
      consent_version: "2026-12-01",
      consented_at: new Date(),
      items,
      runs: [
        { ship_on: SHIP_ON, status: "reminded", reminded_at: new Date(), told_amount: TOTAL, ...runChanges },
      ],
      ...changes,
    })
    const runs = await service.listStandingOrderRuns({ standing_order_id: order.id })
    return { orderId: order.id as string, runId: runs[0].id as string }
  }

  const reader = {
    run: (id: string) => service.retrieveStandingOrderRun(id),
    order: (id: string) => service.retrieveStandingOrder(id, { relations: ["items", "runs"] }),
    /** Orders whose cart belongs to the run, however many carts it had. */
    placed: async (runId: string) => {
      const { data } = await query.graph({
        entity: "order",
        fields: [
          "id",
          "total",
          "email",
          "customer_id",
          "status",
          "metadata",
          "sales_channel_id",
          "items.unit_price",
          "items.quantity",
          "items.variant_id",
          "shipping_methods.amount",
          "shipping_address.address_1",
          "billing_address.address_1",
          "payment_collections.status",
          "payment_collections.payments.captured_at",
          "cart.id",
        ],
        filters: { customer_id: buyer.customerId },
      })
      return (data as any[]).filter(({ metadata }) => metadata?.standing_order_run_id === runId)
    },
    /** Carts made for the run. */
    carts: async (runId: string) => {
      const { data } = await query.graph({
        entity: "cart",
        fields: [
          "id",
          "metadata",
          "company.id",
          "approvals.id",
          "payment_collection.payment_sessions.id",
          "payment_collection.payment_sessions.data",
        ],
        filters: { customer_id: buyer.customerId },
      })
      return (data as any[]).filter(({ metadata }) => metadata?.standing_order_run_id === runId)
    },
    events: (orderId: string) =>
      emitted.filter(({ name, data }) => name?.startsWith("standing_order.") && data?.id === orderId),
  }

  const setCompany = (status: string) =>
    (container.resolve(COMPANY_MODULE) as any).updateCompanies({ id: buyer.companyId, status })

  const real = {
    updateStandingOrderRuns: service.updateStandingOrderRuns,
    finishRun: service.finishRun,
  }
  /** Undoes the two below. */
  const restore = () => Object.assign(service, real)

  /** The process dies once, at the moment a run is written with `field`. */
  const dieWriting = (field: string) => {
    service.updateStandingOrderRuns = async (data: any, ...rest: unknown[]) => {
      if (data && field in data) {
        restore()
        throw new Error(`died writing ${field}`)
      }
      return real.updateStandingOrderRuns.call(service, data, ...rest)
    }
  }

  /** The process dies once, just before the end of a run is written. */
  const dieFinishing = () => {
    service.finishRun = async () => {
      restore()
      throw new Error("died finishing")
    }
  }

  return { w, buyer, service, query, emitted, createOrder, setCompany, dieWriting, dieFinishing, restore, ...reader }
}

export type StandingOrderWorld = Awaited<ReturnType<typeof buildStandingOrderWorld>>
