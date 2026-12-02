import {
  authenticate,
  validateAndTransformBody,
} from "@medusajs/framework/http"
import type {
  AuthenticatedMedusaRequest,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MedusaStoreRequest,
  MiddlewareRoute,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { STANDING_ORDER_MODULE } from "../../../modules/standing-order"
import type StandingOrderModuleService from "../../../modules/standing-order/service"
import { GATE_MESSAGES } from "../../../utils/wholesale-gate"
import { wholesaleChannelIds } from "../wholesale/wholesale-channels"
import {
  StoreChangeStandingOrder,
  StoreChangeStandingOrderCard,
  StoreEstimateNewStandingOrder,
  StoreEstimateStandingOrder,
} from "./validators"

type Middleware = (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => unknown

export type StandingOrderBuyer = {
  customerId: string
  /** The buyer's current business, or null. */
  companyId: string | null
  companyStatus: string | null
}

const BUYERS = new WeakMap<object, StandingOrderBuyer>()

/** The signed-in buyer and their current business, read once per request. */
export async function buyerOf(req: MedusaRequest): Promise<StandingOrderBuyer> {
  const known = BUYERS.get(req)
  if (known) {
    return known
  }
  const customerId = (req as AuthenticatedMedusaRequest).auth_context.actor_id
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [customer],
  } = await query.graph({
    entity: "customer",
    fields: ["id", "employee.company.id", "employee.company.status"],
    filters: { id: customerId },
  })
  const company = customer?.employee?.company
  const buyer = { customerId, companyId: company?.id ?? null, companyStatus: company?.status ?? null }
  BUYERS.set(req, buyer)
  return buyer
}

const refuse = (res: MedusaResponse, status: 403 | 404, message: string) =>
  res.status(status).json({ type: status === 403 ? "forbidden" : "not_found", message })

/** Standing orders live on the wholesale site: other publishable keys are refused. */
const wholesaleOnly: Middleware = async (req, res, next) => {
  if (!(await wholesaleChannelIds(req as MedusaStoreRequest)).length) {
    refuse(res, 403, "Standing orders are only on the wholesale site.")
    return
  }
  res.setHeader("Cache-Control", "private, no-store")
  next()
}

/** Changes need a business that is approved now. */
const approvedOnly: Middleware = async (req, res, next) => {
  const { companyStatus } = await buyerOf(req)
  if (companyStatus !== "approved") {
    refuse(res, 403, companyStatus ? GATE_MESSAGES.company_not_approved : GATE_MESSAGES.no_company)
    return
  }
  next()
}

/**
 * The standing order in the path must be the buyer's own, for their current
 * business. Anyone else's is not found, so its existence is not revealed.
 */
const ownOrderOnly: Middleware = async (req, res, next) => {
  const { customerId, companyId } = await buyerOf(req)
  const service: StandingOrderModuleService = req.scope.resolve(STANDING_ORDER_MODULE)
  const [order] = companyId
    ? await service.listStandingOrders(
        { id: req.params.id, customer_id: customerId, company_id: companyId },
        { select: ["id"], take: 1 },
      )
    : []
  if (!order) {
    refuse(res, 404, "Standing order not found.")
    return
  }
  next()
}

/**
 * POST paths beside `:id` that `POST /store/standing-orders/:id` would also
 * match. They have no GET route, so a GET of them is checked as an order id.
 */
const NOT_ORDER_IDS = new Set(["estimate", "setup-intent"])

/** Leaves the POST paths in NOT_ORDER_IDS to their own middlewares. */
const forOrderIds = (...middlewares: Middleware[]): Middleware[] =>
  middlewares.map((middleware) => (req, res, next) =>
    NOT_ORDER_IDS.has(req.params.id) ? next() : middleware(req, res, next),
  )

const ACTIONS = ["skip", "pause", "resume"]

export const storeStandingOrdersMiddlewares: MiddlewareRoute[] = [
  {
    method: "ALL",
    matcher: "/store/standing-orders*",
    middlewares: [authenticate("customer", ["session", "bearer"]), wholesaleOnly],
  },
  {
    method: ["POST"],
    matcher: "/store/standing-orders/estimate",
    middlewares: [approvedOnly, validateAndTransformBody(StoreEstimateNewStandingOrder)],
  },
  {
    method: ["POST"],
    matcher: "/store/standing-orders/setup-intent",
    middlewares: [approvedOnly],
  },
  {
    method: ["GET"],
    matcher: "/store/standing-orders/:id",
    middlewares: [ownOrderOnly],
  },
  {
    method: ["POST"],
    matcher: "/store/standing-orders/:id",
    middlewares: forOrderIds(
      approvedOnly,
      ownOrderOnly,
      validateAndTransformBody(StoreChangeStandingOrder) as Middleware,
    ),
  },
  {
    method: ["POST"],
    matcher: "/store/standing-orders/:id/estimate",
    middlewares: [approvedOnly, ownOrderOnly, validateAndTransformBody(StoreEstimateStandingOrder)],
  },
  ...ACTIONS.map((action): MiddlewareRoute => ({
    method: ["POST"],
    matcher: `/store/standing-orders/:id/${action}`,
    middlewares: [approvedOnly, ownOrderOnly],
  })),
  // Canceling stays open to a business that is no longer approved.
  {
    method: ["POST"],
    matcher: "/store/standing-orders/:id/cancel",
    middlewares: [ownOrderOnly],
  },
  {
    method: ["POST"],
    matcher: "/store/standing-orders/:id/payment-method",
    middlewares: [approvedOnly, ownOrderOnly, validateAndTransformBody(StoreChangeStandingOrderCard)],
  },
]
