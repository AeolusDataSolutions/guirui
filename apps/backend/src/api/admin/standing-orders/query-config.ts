import type { InferTypeOf, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import type { ICompanyModuleService } from "../../../types"
import { COMPANY_MODULE } from "../../../modules/company"
import { STANDING_ORDER_MODULE } from "../../../modules/standing-order"
import type {
  StandingOrder,
  StandingOrderItem,
  StandingOrderRun,
} from "../../../modules/standing-order/models"
import type StandingOrderModuleService from "../../../modules/standing-order/service"
import { chargeOn } from "../../../utils/standing-order/dates"
import { isEnabled } from "../../../utils/standing-order/pricing"
import { hasCard } from "../../../workflows/standing-order/change"
import { isRetryable } from "../../../workflows/standing-order/retry-run"

type Order = InferTypeOf<typeof StandingOrder>
type Item = InferTypeOf<typeof StandingOrderItem>
type Run = InferTypeOf<typeof StandingOrderRun>

type Company = { id: string; name: string; status: string }
type Customer = { id: string; email: string | null }

const amount = (value: unknown): number | null => (value == null ? null : Number(value))

const serviceOf = (container: MedusaContainer): StandingOrderModuleService =>
  container.resolve(STANDING_ORDER_MODULE)

/** `%`, `_` and `\` in a search are plain characters. */
const likePattern = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`

async function companiesById(container: MedusaContainer, ids: string[]): Promise<Map<string, Company>> {
  if (!ids.length) {
    return new Map()
  }
  const companies = await container
    .resolve<ICompanyModuleService>(COMPANY_MODULE)
    .listCompanies({ id: ids }, { select: ["id", "name", "status"] })
  return new Map((companies as Company[]).map((company) => [company.id, company]))
}

async function customersById(container: MedusaContainer, ids: string[]): Promise<Map<string, Customer>> {
  if (!ids.length) {
    return new Map()
  }
  const customers = await container
    .resolve(Modules.CUSTOMER)
    .listCustomers({ id: ids }, { select: ["id", "email"] })
  return new Map(customers.map(({ id, email }) => [id, { id, email }]))
}

/** Most companies or customers one search may name. Past it the search is refused, never cut short. */
export const SEARCH_CAP = 1000

/** The ids of the companies and customers a search text names. */
export async function searchIds(container: MedusaContainer, text: string) {
  const pattern = likePattern(text)
  const [companies, customers] = await Promise.all([
    container
      .resolve<ICompanyModuleService>(COMPANY_MODULE)
      .listCompanies({ name: { $ilike: pattern } } as never, { select: ["id"], take: SEARCH_CAP + 1 }),
    container
      .resolve(Modules.CUSTOMER)
      .listCustomers({ email: { $ilike: pattern } } as never, { select: ["id"], take: SEARCH_CAP + 1 }),
  ])
  if (companies.length > SEARCH_CAP || customers.length > SEARCH_CAP) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The search names too many businesses or buyers. Narrow it down.",
    )
  }
  return {
    companyIds: (companies as { id: string }[]).map(({ id }) => id),
    customerIds: customers.map(({ id }) => id),
  }
}

/** The admin's view of a standing order: never the card itself or the payment provider's ids. */
const adminStandingOrder = (order: Order, company: Company | undefined, customer: Customer | undefined) => ({
  id: order.id,
  status: order.status,
  paused_reason: order.paused_reason,
  cadence_weeks: order.cadence_weeks,
  ship_day: order.ship_day,
  next_ship_on: order.next_ship_on,
  currency_code: order.currency_code,
  region_id: order.region_id,
  source_order_id: order.source_order_id,
  card: order.card_last4 ? { brand: order.card_brand, last4: order.card_last4 } : null,
  company: company ? { id: company.id, name: company.name, status: company.status } : { id: order.company_id, name: null, status: null },
  customer: { id: order.customer_id, email: customer?.email ?? null },
  created_at: order.created_at,
  // What the admin may do now. The server checks again when it is done.
  can: {
    pause: order.status === "active",
    resume:
      order.status === "paused" && company?.status === "approved" && hasCard(order) && isEnabled(process.env),
    cancel: order.status !== "canceled",
  },
})

const adminRun = (run: Run, order: Order, companyStatus: string | null) => ({
  id: run.id,
  ship_on: run.ship_on,
  charge_on: chargeOn(run.ship_on),
  status: run.status,
  told_amount: amount(run.told_amount),
  told_lines: run.told_lines ?? null,
  reminded_at: run.reminded_at,
  retry_on: run.retry_on,
  attempt: run.attempt,
  payment_intent_id: run.payment_intent_id,
  refunded_at: run.refunded_at,
  order_id: run.order_id,
  last_error: run.last_error,
  retryable: isRetryable(run, order, companyStatus),
})

export type ListInput = {
  limit: number
  offset: number
  status?: string
  company_id?: string
  q?: string
}

/** A page of standing orders, with the latest run that has come due or ended. */
export async function listAdminStandingOrders(container: MedusaContainer, input: ListInput) {
  const service = serviceOf(container)
  const filters: Record<string, unknown> = {
    ...(input.status ? { status: input.status } : {}),
    ...(input.company_id ? { company_id: input.company_id } : {}),
  }
  if (input.q) {
    const { companyIds, customerIds } = await searchIds(container, input.q)
    if (!companyIds.length && !customerIds.length) {
      return { standing_orders: [], count: 0 }
    }
    filters.$or = [
      ...(companyIds.length ? [{ company_id: companyIds }] : []),
      ...(customerIds.length ? [{ customer_id: customerIds }] : []),
    ]
  }
  const [orders, count] = await service.listAndCountStandingOrders(filters as never, {
    skip: input.offset,
    take: input.limit,
    order: { next_ship_on: "ASC", created_at: "DESC", id: "DESC" },
  })
  const [companies, customers, runs] = await Promise.all([
    companiesById(container, [...new Set(orders.map(({ company_id }) => company_id))]),
    customersById(container, [...new Set(orders.map(({ customer_id }) => customer_id))]),
    orders.length
      ? service.listStandingOrderRuns(
          { standing_order_id: orders.map(({ id }) => id), status: { $ne: "scheduled" } } as never,
          { select: ["id", "standing_order_id", "ship_on", "status"], order: { ship_on: "DESC" } },
        )
      : [],
  ])
  const lastRuns = new Map<string, { id: string; ship_on: string; status: string }>()
  for (const run of runs as unknown as (Run & { standing_order_id: string })[]) {
    if (!lastRuns.has(run.standing_order_id)) {
      lastRuns.set(run.standing_order_id, { id: run.id, ship_on: run.ship_on, status: run.status })
    }
  }
  return {
    standing_orders: orders.map((order) => ({
      ...adminStandingOrder(order as unknown as Order, companies.get(order.company_id), customers.get(order.customer_id)),
      last_run: lastRuns.get(order.id) ?? null,
    })),
    count,
  }
}

type VariantRow = { id: string; title: string | null; sku: string | null; product?: { title: string | null } | null }

async function variantsById(container: MedusaContainer, ids: string[]): Promise<Map<string, VariantRow>> {
  if (!ids.length) {
    return new Map()
  }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "variant",
    fields: ["id", "title", "sku", "product.title"],
    filters: { id: ids },
  })
  return new Map((data as VariantRow[]).map((variant) => [variant.id, variant]))
}

/** One standing order for the admin: items, business, buyer, card and every run, newest first. */
export async function retrieveAdminStandingOrder(container: MedusaContainer, id: string) {
  const service = serviceOf(container)
  let order: Order & { items: Item[] }
  try {
    order = (await service.retrieveStandingOrder(id, { relations: ["items"] })) as never
  } catch (error) {
    if ((error as { type?: string }).type === MedusaError.Types.NOT_FOUND) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, "Standing order not found.")
    }
    throw error
  }
  const [companies, customers, variants, runs] = await Promise.all([
    companiesById(container, [order.company_id]),
    customersById(container, [order.customer_id]),
    variantsById(container, order.items.map(({ variant_id }) => variant_id)),
    service.listStandingOrderRuns({ standing_order_id: id }, { order: { ship_on: "DESC" } }),
  ])
  const company = companies.get(order.company_id)
  return {
    ...adminStandingOrder(order, company, customers.get(order.customer_id)),
    shipping_address: order.shipping_address,
    consented_at: order.consented_at,
    items: order.items.map((item) => ({
      variant_id: item.variant_id,
      quantity: item.quantity,
      held_amount: amount(item.held_amount),
      held_until: item.held_until,
      product_title: variants.get(item.variant_id)?.product?.title ?? null,
      variant_title: variants.get(item.variant_id)?.title ?? null,
      sku: variants.get(item.variant_id)?.sku ?? null,
    })),
    runs: (runs as unknown as Run[]).map((run) => adminRun(run, order, company?.status ?? null)),
  }
}

/** The standing order an order started, and the run that placed it, for the order's page. */
export async function standingOrdersForOrder(container: MedusaContainer, orderId: string) {
  const service = serviceOf(container)
  const [[started], [placed]] = await Promise.all([
    service.listStandingOrders({ source_order_id: orderId }, { select: ["id", "status"], take: 1 }),
    service.listStandingOrderRuns({ order_id: orderId }, { select: ["id", "ship_on", "standing_order_id"], take: 1 }),
  ])
  return {
    started: started ? { id: started.id, status: started.status } : null,
    placed_by: placed
      ? { standing_order_id: placed.standing_order_id, run_id: placed.id, ship_on: placed.ship_on }
      : null,
  }
}
