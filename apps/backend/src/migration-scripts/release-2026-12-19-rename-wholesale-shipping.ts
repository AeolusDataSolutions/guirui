import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { WHOLESALE_CARRIER_OPTIONS } from "../utils/wholesale-shipping"

type ShippingOptionRow = {
  id: string
  name?: string | null
  type?: {
    id?: string | null
    code?: string | null
    label?: string | null
    description?: string | null
  } | null
}

/**
 * Release 2026-12-19: renames existing wholesale shipping options for US and
 * Canada from carrier-specific names ("USPS Ground Advantage" / "Canada Post
 * Standard Parcel") to "Standard Ground Shipping" while keeping their codes,
 * rules, and prices unchanged.
 */
export default async function releaseRenameWholesaleShipping({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const fulfillment = container.resolve(Modules.FULFILLMENT)

  const byCode = new Map<string, (typeof WHOLESALE_CARRIER_OPTIONS)[keyof typeof WHOLESALE_CARRIER_OPTIONS]>(
    Object.values(WHOLESALE_CARRIER_OPTIONS).map((option) => [
      option.type.code,
      option,
    ]),
  )

  const { data: options } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name", "type.id", "type.code", "type.label", "type.description"],
  })

  let updated = 0
  for (const option of options as unknown as ShippingOptionRow[]) {
    const target = option.type?.code ? byCode.get(option.type.code) : undefined
    if (!target) continue

    const nameMatches = option.name === target.name
    const labelMatches = option.type?.label === target.type.label
    if (nameMatches && labelMatches) continue

    await fulfillment.updateShippingOptions(option.id, {
      name: target.name,
      type: {
        label: target.type.label,
        description: option.type?.description ?? target.type.description,
        code: target.type.code,
      },
    })
    updated += 1
  }

  logger.info(
    updated
      ? `Wholesale shipping rename: updated ${updated} shipping option(s) to "Standard Ground Shipping".`
      : "Wholesale shipping rename: already up to date, nothing to do.",
  )
}
