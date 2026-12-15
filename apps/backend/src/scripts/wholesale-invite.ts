import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { wholesaleUrl } from "../utils/order-links"
import {
  resolveWholesaleInviteSecret,
  signWholesaleInvite,
} from "../utils/wholesale-invite-links"

const USAGE =
  "Usage: medusa exec ./src/scripts/wholesale-invite.ts <email> <us|ca>"
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Prints a wholesale application link that pre-approves the given email for
 * 30 days. Writes nothing.
 */
export default async function createWholesaleInvite({
  container,
  args,
}: ExecArgs) {
  const [email = "", country = ""] = args ?? []
  if (
    !EMAIL_PATTERN.test(email.trim()) ||
    (country !== "us" && country !== "ca")
  ) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, USAGE)
  }

  const applyUrl = wholesaleUrl("/apply", country)
  const token = signWholesaleInvite(email, {
    secret: resolveWholesaleInviteSecret(container),
  })

  container
    .resolve(ContainerRegistrationKeys.LOGGER)
    .info(`${applyUrl}?invite=${token}`)
}
