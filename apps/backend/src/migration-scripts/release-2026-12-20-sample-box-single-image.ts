import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { SAMPLE_BOX, SAMPLE_BOX_HANDLE } from "../scripts/wholesale-sample-box"

/**
 * Release 2026-12-20: keep only the combined 6-pouch photo on the wholesale
 * sample box and remove the 6 individual pouch images. Safe to run again.
 */
export default async function releaseSampleBoxSingleImage({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const {
    data: [product],
  } = await query.graph({
    entity: "product",
    fields: ["id", "thumbnail", "images.url"],
    filters: { handle: SAMPLE_BOX_HANDLE },
  })

  if (!product) {
    logger.warn(`Sample box single image: product (${SAMPLE_BOX_HANDLE}) not found, nothing to do.`)
    return
  }

  const desiredUrls = [...SAMPLE_BOX.images]
  const currentUrls = (product.images ?? []).flatMap((img) => (img?.url ? [img.url] : []))
  const imagesMatch =
    currentUrls.length === desiredUrls.length &&
    currentUrls.every((url, i) => url === desiredUrls[i])
  const thumbnailMatches = product.thumbnail === desiredUrls[0]

  if (imagesMatch && thumbnailMatches) {
    logger.info("Sample box single image: already updated, nothing to do.")
    return
  }

  await updateProductsWorkflow(container).run({
    input: {
      products: [
        {
          id: product.id,
          thumbnail: desiredUrls[0],
          images: desiredUrls.map((url) => ({ url })),
        },
      ],
    },
  })

  logger.info(
    `Sample box single image: updated images from ${currentUrls.length} to ${desiredUrls.length}.`,
  )
}
