import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateProductsWorkflow, updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows"
import { RETAIL_CATALOG_V3 } from "../scripts/retail-catalog-v3"

const HOJICHA = "roasted-hojicha"
const PREVIOUS_DESCRIPTION =
  "Slow-roasted green tea with a toasty, caramel-sweet finish. Try it in an evening latte."
const DESCRIPTION = "Slow-roasted green tea with a toasty, caramel-sweet finish."

/**
 * Release 2026-12-03: drop the latte line from the hojicha description, and give
 * each tea format its own packaging text. Text edited in the admin is left alone.
 */
export default async function releaseTeaCopy({ container }: { container: MedusaContainer }) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const packagingBySku = new Map(
    RETAIL_CATALOG_V3.flatMap(({ variants }) =>
      variants.flatMap(({ sku, metadata }) =>
        metadata?.packaging ? [[sku, metadata.packaging] as const] : [],
      ),
    ),
  )

  const [{ data: [hojicha] }, { data: variants }] = await Promise.all([
    query.graph({
      entity: "product",
      fields: ["id", "description"],
      filters: { handle: HOJICHA },
    }),
    query.graph({
      entity: "product_variant",
      fields: ["id", "sku", "metadata"],
      filters: { sku: [...packagingBySku.keys()] },
    }),
  ])

  if (hojicha?.description === PREVIOUS_DESCRIPTION) {
    await updateProductsWorkflow(container).run({
      input: { products: [{ id: hojicha.id, description: DESCRIPTION }] },
    })
  }

  const variantUpdates = variants
    .filter(({ metadata }) => !metadata?.packaging)
    .map(({ id, sku, metadata }) => ({
      id,
      metadata: { ...metadata, packaging: packagingBySku.get(sku!) },
    }))
  if (variantUpdates.length > 0) {
    await updateProductVariantsWorkflow(container).run({
      input: { product_variants: variantUpdates },
    })
  }

  logger.info(
    `Tea copy: hojicha description ${hojicha?.description === PREVIOUS_DESCRIPTION ? "updated" : "unchanged"}, packaging set on ${variantUpdates.length} variants.`,
  )
}
