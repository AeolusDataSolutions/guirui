import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
  MedusaStoreRequest,
} from "@medusajs/framework/http"
import { orderedSampleVariantIds } from "../../../../workflows/hooks/assert-sample-limits"
import { wholesaleChannelIds } from "../wholesale-channels"

/** Which free samples the signed-in buyer's business has already ordered. */
export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) => {
  const isWholesale = (
    await wholesaleChannelIds(req as unknown as MedusaStoreRequest)
  ).length > 0
  const ordered = isWholesale
    ? await orderedSampleVariantIds(req.scope, req.auth_context.actor_id)
    : new Set<string>()

  res.json({ ordered_variant_ids: [...ordered] })
}
