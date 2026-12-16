import type {
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http"

/**
 * Restricts `GET /store/orders` to the sales channel(s) attached to the
 * caller's publishable API key so retail and wholesale portals never leak
 * each other's orders even when a buyer shares an account across both.
 */
export const scopeOrdersBySalesChannel = (
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction,
) => {
  const salesChannelIds = (req as MedusaStoreRequest).publishable_key_context
    ?.sales_channel_ids

  if (salesChannelIds?.length) {
    req.filterableFields = {
      ...(req.filterableFields ?? {}),
      sales_channel_id: salesChannelIds,
    }
  }

  next()
}
