import type {
  AuthenticatedMedusaRequest,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  decideCatalogAccess,
  withoutPrices,
  type CatalogCustomer,
} from "../../utils/wholesale-gate"
import { wholesaleChannelIds } from "../store/wholesale/wholesale-channels"

const findCustomer = async (
  req: MedusaRequest,
): Promise<CatalogCustomer> => {
  const customerId = (req as AuthenticatedMedusaRequest).auth_context?.actor_id
  if (!customerId) {
    return null
  }
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [customer],
  } = await query.graph({
    entity: "customer",
    fields: ["id", "employee.company.status"],
    filters: { id: customerId },
  })
  return customer
}

/**
 * True for a single-product lookup by handle (`GET /store/products?handle=x`).
 * Direct product pages (e.g. printed sample QR codes) may render without a
 * wholesale login, but prices are always stripped unless the caller is an
 * approved company.
 */
const isSingleProductHandleLookup = (req: MedusaRequest): boolean => {
  if (req.method !== "GET") {
    return false
  }
  const path = (req.originalUrl ?? req.url ?? "").split("?")[0]
  if (path !== "/store/products") {
    return false
  }
  const handle = req.query?.handle
  return typeof handle === "string" && handle.trim().length > 0
}

/**
 * Keeps the wholesale catalog behind login: only a pending or approved company
 * may read it, and a pending one gets no prices. Single-product handle lookups
 * (`GET /store/products?handle=<handle>`) are also readable without login so
 * printed QR product pages work, with prices stripped for anyone not approved.
 * Requests with any other publishable key, such as the retail site's, pass
 * through untouched. Run it after
 * `authenticate("customer", ..., { allowUnauthenticated: true })`.
 */
export const gateWholesaleCatalog = async (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
) => {
  if (!(await wholesaleChannelIds(req as MedusaStoreRequest)).length) {
    return next()
  }

  res.setHeader("Cache-Control", "private, no-store")

  const decision = decideCatalogAccess(await findCustomer(req))
  const allowUnpricedProduct =
    !decision.allowed && isSingleProductHandleLookup(req)
  if (!decision.allowed && !allowUnpricedProduct) {
    res.status(decision.status).json({
      type: decision.status === 401 ? "unauthorized" : "forbidden",
      message: decision.message,
    })
    return
  }

  if (!decision.allowed || !decision.showPrices) {
    const sendJson = res.json.bind(res)
    res.json = (body) => sendJson(withoutPrices(body))
  }

  next()
}

/**
 * Categories and collections are shared between retail and wholesale, and
 * Medusa returns their nested products from every sales channel, so that
 * relation would list the wholesale range to anyone. Products are read through
 * /store/products, which is scoped to the key's channels.
 */
export const hideNestedProducts = (
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction,
) => {
  // Not restrictedFields: Medusa ignores those on routes with an allowed list.
  req.disallowed = [...(req.disallowed ?? []), "products"]
  next()
}
