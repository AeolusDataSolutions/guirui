import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { AMBASSADOR_MODULE } from "../../../../modules/ambassador"
import type AmbassadorModuleService from "../../../../modules/ambassador/service"
import {
  AmbassadorLinkError,
  ambassadorStatusMatchesEmail,
  verifyAmbassadorStatusLink,
  type VerifiedAmbassadorStatusLink,
} from "../../../../utils/ambassador-links"
import { loadSingleAmbassadorStatus } from "../../../../utils/ambassador-report"

const INVALID_LINK_MESSAGE = "This link is invalid or has expired."
const EXPIRED_LINK_MESSAGE = "This link has expired."

function buildShareLinksForCode(code: string) {
  const raw = process.env.STOREFRONT_URL?.trim()
  const base = raw && /^https?:\/\//i.test(raw)
    ? raw.replace(/\/+$/, "")
    : "https://guiruimatcha.com"
  const encoded = encodeURIComponent(code)
  return [
    { country: "US" as const, url: `${base}/us?ref=${encoded}` },
    { country: "CA" as const, url: `${base}/ca?ref=${encoded}` },
  ]
}

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  let link: VerifiedAmbassadorStatusLink
  try {
    link = verifyAmbassadorStatusLink(req.params.token)
  } catch (error) {
    if (error instanceof AmbassadorLinkError && error.reason === "missing_secret") {
      throw error
    }
    if (error instanceof AmbassadorLinkError && error.reason === "expired") {
      res.status(410).json({ type: "expired", message: EXPIRED_LINK_MESSAGE })
      return
    }
    res.status(400).json({ type: "invalid_data", message: INVALID_LINK_MESSAGE })
    return
  }

  const service: AmbassadorModuleService = req.scope.resolve(AMBASSADOR_MODULE)
  const [ambassador] = await service.listAmbassadors({ id: link.ambassadorId })
  if (!ambassador || !ambassadorStatusMatchesEmail(link, ambassador.email)) {
    res.status(400).json({ type: "invalid_data", message: INVALID_LINK_MESSAGE })
    return
  }

  const status = await loadSingleAmbassadorStatus(req.scope, {
    id: ambassador.id,
    name: ambassador.name,
    email: ambassador.email,
    country: ambassador.country,
    code: ambassador.code,
    promotion_id: ambassador.promotion_id,
    payout_email: ambassador.payout_email ?? null,
    status: ambassador.status,
  })

  res.json({
    ambassador: {
      name: ambassador.name,
      email: ambassador.email,
      country: ambassador.country,
      code: ambassador.code,
      status: ambassador.status,
      payout_method: status.payout_method,
      payout_to: status.payout_to,
      share_links: buildShareLinksForCode(ambassador.code),
    },
    as_of: status.as_of,
    currencies: status.currencies,
    payouts: status.payouts,
  })
}
