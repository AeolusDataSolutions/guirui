import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { RETAIL_CATALOG_V3 } from "./retail-catalog-v3"
import { WHOLESALE_CATALOG } from "./wholesale-catalog"

const TEA_TARGETS = [...RETAIL_CATALOG_V3, ...WHOLESALE_CATALOG].filter(
  (product) =>
    product.metadata.kind === "matcha" || product.metadata.kind === "hojicha"
)

const METADATA_KEYS = [
  "use",
  "taste",
  "tasting_notes",
  "best_for",
  "ingredients",
  "sourcing",
  "harvest",
  "milling",
] as const

/**
 * Syncs owner-approved tea titles, subtitles, descriptions, and tasting
 * metadata from the catalog source files onto existing Medusa products.
 * Keeps handles, SKUs, variants, and prices untouched.
 */
export default async function syncTeaWording({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const productService = container.resolve(Modules.PRODUCT)

  const handles = TEA_TARGETS.map((target) => target.handle)
  const existing = await productService.listProducts(
    { handle: handles },
    { take: handles.length }
  )
  const byHandle = new Map(existing.map((product) => [product.handle, product]))

  const updates = TEA_TARGETS.flatMap((target) => {
    const current = byHandle.get(target.handle)
    if (!current) {
      logger.warn(`[sync-tea-wording] product not found: ${target.handle}`)
      return []
    }

    const nextMetadata: Record<string, unknown> = {
      ...(current.metadata ?? {}),
    }
    for (const key of METADATA_KEYS) {
      if (key in target.metadata) {
        nextMetadata[key] = target.metadata[key]
      }
    }

    return [
      {
        id: current.id,
        title: target.title,
        subtitle: target.subtitle,
        description: target.description,
        metadata: nextMetadata,
      },
    ]
  })

  if (updates.length === 0) {
    logger.info("[sync-tea-wording] no matching products to update")
    return
  }

  await updateProductsWorkflow(container).run({
    input: { products: updates },
  })

  logger.info(
    `[sync-tea-wording] updated ${updates.length} products: ${updates
      .map((u) => u.title)
      .join(", ")}`
  )
}
