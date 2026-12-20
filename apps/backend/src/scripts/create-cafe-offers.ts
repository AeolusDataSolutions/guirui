import { readFileSync, writeFileSync } from "fs"
import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { CAFE_OFFER_MODULE } from "../modules/cafe-offer"
import type CafeOfferModuleService from "../modules/cafe-offer/service"
import {
  CAFE_OFFER_TTL_DAYS,
  cafeOfferExpiry,
  cafeOfferStatus,
  generateCafeOfferToken,
  parseCafeOfferRow,
} from "../utils/cafe-offer"
import { wholesaleUrl } from "../utils/order-links"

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
 * café's link. A café (by external_id) that still has an open offer keeps it.
 * Creates no promotions: a café's code is made when its company is approved.
 */
export default async function createCafeOffers({ container, args }: ExecArgs) {
  const [file = "", daysArg] = args ?? []
  const days = daysArg ? Number(daysArg) : CAFE_OFFER_TTL_DAYS
  if (!file || !Number.isFinite(days) || days <= 0) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, USAGE)
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const offers = container.resolve<CafeOfferModuleService>(CAFE_OFFER_MODULE)
  const rows = JSON.parse(readFileSync(file, "utf8")) as Record<string, unknown>[]
  if (!Array.isArray(rows)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "The file must hold a JSON array")
  }

  const out = [["external_id", "business_name", "country", "url", "expires_at", "status"]]
  let created = 0
  let kept = 0
  let skipped = 0

  for (const [index, raw] of rows.entries()) {
    const parsed = parseCafeOfferRow(raw)
    if (!parsed.ok) {
      skipped += 1
      logger.warn(`Row ${index + 1} skipped: ${parsed.reason}`)
      out.push([String(raw.external_id ?? ""), String(raw.business_name ?? ""), "", "", "", `skipped: ${parsed.reason}`])
      continue
    }
    const row = parsed.row

    const existing = row.external_id
      ? (await offers.listCafeOffers({ external_id: row.external_id }, { order: { created_at: "DESC" } }))
          .find((offer) => cafeOfferStatus(offer) === "open")
      : undefined

    const offer =
      existing ??
      (await offers.createCafeOffers({
        ...row,
        token: generateCafeOfferToken(),
        expires_at: cafeOfferExpiry(new Date(), days),
      }))
    if (existing) kept += 1
    else created += 1

    out.push([
      row.external_id ?? "",
      row.business_name,
      row.country,
      wholesaleUrl(`/apply/${offer.token}`, row.country),
      new Date(offer.expires_at).toISOString(),
      existing ? "kept" : "created",
    ])
  }

  const target = `${file}.links.csv`
  writeFileSync(target, out.map((cells) => cells.map(csvCell).join(",")).join("\n") + "\n")
  logger.info(`Café offers: ${created} created, ${kept} kept, ${skipped} skipped. Links in ${target}`)
}
