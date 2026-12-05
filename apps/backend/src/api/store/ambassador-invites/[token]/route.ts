import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { AMBASSADOR_MODULE } from "../../../../modules/ambassador"
import type AmbassadorModuleService from "../../../../modules/ambassador/service"
import type { AmbassadorCountry } from "../../../../modules/ambassador/utils/constants"
import { AmbassadorEvents } from "../../../../utils/ambassador-events"
import {
  ambassadorInviteMatchesEmail,
  AmbassadorLinkError,
  suggestAmbassadorCode,
  verifyAmbassadorInviteLink,
  type VerifiedAmbassadorInvite,
} from "../../../../utils/ambassador-links"
import { createAmbassadorWorkflow } from "../../../../workflows/ambassador/create-ambassador"
import type { StoreCompleteAmbassadorInviteType } from "./validators"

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

function formatStarterTinNotes(
  addr: StoreCompleteAmbassadorInviteType["shipping_address"],
  now: Date
): string {
  const lines = [
    "Starter tin shipping address:",
    `${addr.first_name} ${addr.last_name}`,
    addr.address_1,
    addr.address_2?.trim() || "",
    `${addr.city}, ${addr.province} ${addr.postal_code}`,
    addr.country_code.toUpperCase(),
  ].filter(Boolean)

  return `${lines.join("\n")}\n\nOnboarded via self-service invite on ${now.toISOString().slice(0, 10)} (terms accepted).`
}

type InvitedApplication = {
  id: string
  name: string
  email: string
  country: AmbassadorCountry
  status: string
}

async function resolveInvitedApplication(
  req: MedusaRequest,
  res: MedusaResponse
): Promise<InvitedApplication | null> {
  let link: VerifiedAmbassadorInvite
  try {
    link = verifyAmbassadorInviteLink(req.params.token)
  } catch (error) {
    if (error instanceof AmbassadorLinkError && error.reason === "missing_secret") {
      throw error
    }
    if (error instanceof AmbassadorLinkError && error.reason === "expired") {
      res.status(410).json({ type: "expired", message: EXPIRED_LINK_MESSAGE })
      return null
    }
    res.status(400).json({ type: "invalid_data", message: INVALID_LINK_MESSAGE })
    return null
  }

  const service: AmbassadorModuleService = req.scope.resolve(AMBASSADOR_MODULE)
  const [application] = await service.listAmbassadorApplications({ id: link.applicationId })
  if (
    !application ||
    !ambassadorInviteMatchesEmail(link, application.email) ||
    application.status !== "invited"
  ) {
    res.status(400).json({ type: "invalid_data", message: INVALID_LINK_MESSAGE })
    return null
  }

  return application as InvitedApplication
}

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const application = await resolveInvitedApplication(req, res)
  if (!application) return

  const service: AmbassadorModuleService = req.scope.resolve(AMBASSADOR_MODULE)
  const [existing] = await service.listAmbassadors({ email: application.email }, { take: 1 })
  if (existing) {
    res.json({
      status: "completed",
      application: {
        name: application.name,
        email: application.email,
        country: application.country,
      },
      ambassador: {
        code: existing.code,
        payout_email: existing.payout_email ?? null,
        payout_to: existing.payout_email || existing.email,
        share_links: buildShareLinksForCode(existing.code),
      },
    })
    return
  }

  res.json({
    status: "ready",
    application: {
      name: application.name,
      email: application.email,
      country: application.country,
    },
    suggested_code: suggestAmbassadorCode(application.name),
    payout_method: application.country === "CA" ? "Interac e-Transfer" : "PayPal",
    payout_threshold: application.country === "CA" ? "C$35" : "US$25",
  })
}

export const POST = async (
  req: MedusaRequest<StoreCompleteAmbassadorInviteType>,
  res: MedusaResponse
) => {
  const application = await resolveInvitedApplication(req, res)
  if (!application) return

  const body = req.validatedBody
  const locking = req.scope.resolve(Modules.LOCKING)
  const service: AmbassadorModuleService = req.scope.resolve(AMBASSADOR_MODULE)

  const outcome = await locking.execute(
    `ambassador-invite:${application.id}`,
    async () => {
      const [existing] = await service.listAmbassadors({ email: application.email }, { take: 1 })
      if (existing) {
        return {
          status: 200 as const,
          body: {
            status: "completed",
            already_completed: true,
            ambassador: {
              code: existing.code,
              payout_email: existing.payout_email ?? null,
              payout_to: existing.payout_email || existing.email,
              share_links: buildShareLinksForCode(existing.code),
            },
          },
        }
      }

      try {
        const { result: ambassador } = await createAmbassadorWorkflow(req.scope).run({
          input: {
            name: application.name,
            email: application.email,
            country: application.country,
            code: body.code,
            payout_email: body.payout_email || undefined,
            notes: formatStarterTinNotes(body.shipping_address, new Date()),
          },
        })

        // Notify staff with starter-tin address; never fail onboarding if event bus glitches.
        try {
          const eventBus = req.scope.resolve(Modules.EVENT_BUS)
          await eventBus.emit({
            name: AmbassadorEvents.Onboarded,
            data: { id: ambassador.id },
          })
        } catch (err) {
          req.scope
            .resolve(ContainerRegistrationKeys.LOGGER)
            .warn(`[Ambassador] Failed to emit onboarded notice for ${ambassador.id}: ${String(err)}`)
        }

        return {
          status: 201 as const,
          body: {
            status: "completed",
            already_completed: false,
            ambassador: {
              code: ambassador.code,
              payout_email: ambassador.payout_email ?? null,
              payout_to: ambassador.payout_email || ambassador.email,
              share_links: buildShareLinksForCode(ambassador.code),
            },
          },
        }
      } catch (error) {
        if (
          error instanceof MedusaError &&
          error.type === MedusaError.Types.INVALID_DATA &&
          /already (belongs|exists)/i.test(error.message)
        ) {
          return {
            status: 409 as const,
            body: {
              type: "code_taken",
              message: "That code is already taken. Try another one.",
            },
          }
        }
        throw error
      }
    },
    { timeout: 30 }
  )

  res.status(outcome.status).json(outcome.body)
}
