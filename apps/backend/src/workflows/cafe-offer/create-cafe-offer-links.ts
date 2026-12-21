import type { MedusaContainer } from "@medusajs/framework/types"
import { CAFE_OFFER_MODULE } from "../../modules/cafe-offer"
import type CafeOfferModuleService from "../../modules/cafe-offer/service"
import {
  CAFE_OFFER_TTL_DAYS,
  cafeOfferExpiry,
  cafeOfferStatus,
  generateCafeOfferToken,
  parseCafeOfferRow,
} from "../../utils/cafe-offer"
import { wholesaleUrl } from "../../utils/order-links"

export type CafeOfferLinkResult = {
  external_id: string | null
  business_name: string
  country: "us" | "ca" | null
  url: string | null
  expires_at: string | null
  status: "created" | "kept" | "skipped"
  reason?: string
}

/**
 * Makes one sample-box offer link per café. A café (by external_id) that
 * still has an open offer keeps it. Creates no promotions: a café's code is
 * made when its company is approved. Shared by the bulk script and the admin
 * route.
 */
export async function createCafeOfferLinks(
  container: MedusaContainer,
  rows: Record<string, unknown>[],
  days = CAFE_OFFER_TTL_DAYS,
): Promise<CafeOfferLinkResult[]> {
  const offers = container.resolve<CafeOfferModuleService>(CAFE_OFFER_MODULE)
  const results: CafeOfferLinkResult[] = []

  for (const raw of rows) {
    const parsed = parseCafeOfferRow(raw ?? {})
    if (!parsed.ok) {
      results.push({
        external_id: typeof raw?.external_id === "string" ? raw.external_id : null,
        business_name: typeof raw?.business_name === "string" ? raw.business_name : "",
        country: null,
        url: null,
        expires_at: null,
        status: "skipped",
        reason: parsed.reason,
      })
      continue
    }
    const row = parsed.row

    const existing = row.external_id
      ? (
          await offers.listCafeOffers(
            { external_id: row.external_id },
            { order: { created_at: "DESC" } },
          )
        ).find((offer) => cafeOfferStatus(offer) === "open")
      : undefined

    const offer =
      existing ??
      (await offers.createCafeOffers({
        ...row,
        token: generateCafeOfferToken(),
        expires_at: cafeOfferExpiry(new Date(), days),
      }))

    results.push({
      external_id: row.external_id ?? null,
      business_name: row.business_name,
      country: row.country,
      url: wholesaleUrl(`/apply/${offer.token}`, row.country),
      expires_at: new Date(offer.expires_at).toISOString(),
      status: existing ? "kept" : "created",
    })
  }
  return results
}
