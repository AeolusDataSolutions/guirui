import { readFileSync, writeFileSync } from "fs"
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { CAFE_OFFER_TTL_DAYS } from "../utils/cafe-offer"
import { createCafeOfferLinks } from "../workflows/cafe-offer/create-cafe-offer-links"

const USAGE =
  "Usage: medusa exec ./src/scripts/create-cafe-offers.ts <cafes.json> [days]"

const csvCell = (value: unknown) => {
  const text = value == null ? "" : String(value)
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/**
 * Makes one sample-box offer link per café (LEON-557). Reads a JSON array of
 * { external_id, country, business_name, address, city, state, zip,
 * website_or_social, email } and writes <cafes.json>.links.csv with each
 * café's link. The same can be done without server access through
 * POST /admin/cafe-offers.
 */
export default async function createCafeOffers({ container, args }: ExecArgs) {
  const [file = "", daysArg] = args ?? []
  const days = daysArg ? Number(daysArg) : CAFE_OFFER_TTL_DAYS
  if (!file || !Number.isFinite(days) || days <= 0) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, USAGE)
  }

  const rows = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>[]
  if (!Array.isArray(rows)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "The file must hold a JSON array")
  }

  const results = await createCafeOfferLinks(container, rows, days)
  const out = [
    ["external_id", "business_name", "country", "url", "expires_at", "status"],
    ...results.map((r) => [
      r.external_id ?? "",
      r.business_name,
      r.country ?? "",
      r.url ?? "",
      r.expires_at ?? "",
      r.status === "skipped" ? `skipped: ${r.reason}` : r.status,
    ]),
  ]
  const target = `${file}.links.csv`
  writeFileSync(target, out.map((cells) => cells.map(csvCell).join(",")).join("\n") + "\n")

  const count = (status: string) => results.filter((r) => r.status === status).length
  container
    .resolve(ContainerRegistrationKeys.LOGGER)
    .info(
      `Café offers: ${count("created")} created, ${count("kept")} kept, ${count("skipped")} skipped. Links in ${target}`,
    )
}
