import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  resolveWholesaleInviteSecret,
  verifyWholesaleInvite,
} from "../../../../../utils/wholesale-invite-links"

/** Lets the application form show which email an invitation is for. */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const invite = verifyWholesaleInvite(req.params.token, {
    secret: resolveWholesaleInviteSecret(req.scope),
  })

  if (invite.status === "expired") {
    res.status(410).json({ type: "expired" })
    return
  }
  if (invite.status === "invalid") {
    res.status(400).json({ type: "invalid_data" })
    return
  }
  res.json({ email: invite.email })
}
