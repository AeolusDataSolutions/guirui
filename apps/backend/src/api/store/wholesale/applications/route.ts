import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  flattenAttribution,
  wholesaleHostFromUrl,
} from "../../../../utils/attribution"
import { captureServerEvent } from "../../../../utils/posthog"
import { decodeResaleCertificate } from "../../../../utils/resale-certificate-input"
import {
  resolveWholesaleInviteSecret,
  verifyWholesaleInvite,
} from "../../../../utils/wholesale-invite-links"
import { submitWholesaleApplicationWorkflow } from "../../../../workflows/wholesale/submit-wholesale-application"
import { storeSafeCompanyColumns } from "../../companies/query-config"
import type { StoreWholesaleApplicationType } from "./validators"

/**
 * Submits a wholesale application. Works for a signed-in customer and for a
 * freshly registered identity that has no customer record yet. Answers with
 * the buyer-safe company fields only.
 */
export const POST = async (
  req: AuthenticatedMedusaRequest<StoreWholesaleApplicationType>,
  res: MedusaResponse,
) => {
  const body = req.validatedBody

  // Validate the certificate before starting the application workflow.
  if (body.resale_certificate) {
    decodeResaleCertificate(body.resale_certificate)
  }

  const invite = body.invite
    ? verifyWholesaleInvite(body.invite, {
        secret: resolveWholesaleInviteSecret(req.scope),
      })
    : null

  const { result } = await submitWholesaleApplicationWorkflow(req.scope).run({
    input: {
      auth_identity_id: req.auth_context.auth_identity_id as string,
      customer_id: req.auth_context.actor_id || undefined,
      customer: body.customer,
      company: body.company,
      resale_certificate: body.resale_certificate,
      invited_email: invite?.status === "valid" ? invite.email : undefined,
    },
  })

  const portalHost = wholesaleHostFromUrl(process.env.WHOLESALE_URL)
  await captureServerEvent({
    distinctId: result.company.id,
    event: "wholesale_application_submitted",
    properties: {
      // Lets reports tell the production portal from staging.
      ...(portalHost ? { $host: portalHost } : {}),
      country: body.company.country,
      business_type: body.company.business_type ?? undefined,
      inquiry_types: body.company.inquiry_types,
      ...flattenAttribution(body.attribution),
    },
  })

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [company],
  } = await query.graph(
    {
      entity: "companies",
      fields: storeSafeCompanyColumns,
      filters: { id: result.company.id },
    },
    { throwIfKeyNotFound: true },
  )

  res.status(201).json({ company })
}
