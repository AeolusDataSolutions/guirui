import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  updateProductsWorkflow,
  updateProductVariantsWorkflow,
  batchVariantImagesWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  GRADES,
  FLIGHT,
  gradeTinImages,
  gradePouchImages,
  FORMAT_TIN,
  FORMAT_POUCH,
} from "../scripts/guirui-catalog"

/**
 * Release 2026-11-05: High-end mock images for 6 matcha grades and the Flight box.
 *
 * Updates each grade product with 10 high-resolution images (5 for the 30g tin,
 * 5 for the 100g pouch) and links the corresponding 5 images to each format variant
 * so the storefront gallery dynamically switches on variant selection.
 * Also updates The Fanjingshan Flight with its 5 presentation and tasting images.
 */
export default async function releaseVariantProductImages({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  logger.info("==> Updating catalog products and variants with new photography...")

  for (const grade of GRADES) {
    const {
      data: [product],
    } = await query.graph({
      entity: "product",
      fields: [
        "id",
        "handle",
        "images.id",
        "images.url",
        "variants.id",
        "variants.title",
        "variants.images.id",
      ],
      filters: { handle: grade.handle },
    })

    if (!product) {
      logger.warn(`Product ${grade.handle} not found in database; skipping`)
      continue
    }

    const tinUrls = gradeTinImages(grade)
    const pouchUrls = gradePouchImages(grade)
    const allUrls = [...tinUrls, ...pouchUrls]

    // 1. Update product with full set of images and set hero tin thumbnail
    await updateProductsWorkflow(container).run({
      input: {
        products: [
          {
            id: product.id,
            thumbnail: tinUrls[0],
            images: allUrls.map((url) => ({ url })),
          },
        ],
      },
    })

    // 2. Query refreshed images to get their newly assigned IDs
    const {
      data: [refreshed],
    } = await query.graph({
      entity: "product",
      fields: [
        "id",
        "images.id",
        "images.url",
        "variants.id",
        "variants.title",
        "variants.images.id",
      ],
      filters: { id: product.id },
    })

    if (!refreshed) continue

    const tinVariant = refreshed.variants?.find((v) => v.title === FORMAT_TIN)
    const pouchVariant = refreshed.variants?.find((v) => v.title === FORMAT_POUCH)

    const tinImageIds = (refreshed.images || [])
      .filter((img) => tinUrls.includes(img.url))
      .map((img) => img.id)

    const pouchImageIds = (refreshed.images || [])
      .filter((img) => pouchUrls.includes(img.url))
      .map((img) => img.id)

    // 3. Link images to 30g Tin variant
    if (tinVariant && tinImageIds.length > 0) {
      const existingIds = (tinVariant.images || []).map((i) => i.id)
      await batchVariantImagesWorkflow(container).run({
        input: {
          variant_id: tinVariant.id,
          add: tinImageIds,
          remove: existingIds.filter((id) => !tinImageIds.includes(id)),
        },
      })
    }

    // 4. Link images to 100g Pouch variant
    if (pouchVariant && pouchImageIds.length > 0) {
      const existingIds = (pouchVariant.images || []).map((i) => i.id)
      await batchVariantImagesWorkflow(container).run({
        input: {
          variant_id: pouchVariant.id,
          add: pouchImageIds,
          remove: existingIds.filter((id) => !pouchImageIds.includes(id)),
        },
      })
    }

    // 5. Update variant thumbnails to match their first variant image
    const variantUpdates: Array<{ id: string; thumbnail: string }> = []
    if (tinVariant && tinUrls[0]) {
      variantUpdates.push({ id: tinVariant.id, thumbnail: tinUrls[0] })
    }
    if (pouchVariant && pouchUrls[0]) {
      variantUpdates.push({ id: pouchVariant.id, thumbnail: pouchUrls[0] })
    }
    if (variantUpdates.length > 0) {
      await updateProductVariantsWorkflow(container).run({
        input: {
          product_variants: variantUpdates,
        },
      })
    }

    logger.info(
      `✓ Updated ${grade.handle}: 10 images, ${tinImageIds.length} linked to Tin, ${pouchImageIds.length} linked to Pouch`
    )
  }

  // 6. Update The Fanjingshan Flight
  const {
    data: [flightProduct],
  } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
    filters: { handle: FLIGHT.handle },
  })

  if (flightProduct) {
    await updateProductsWorkflow(container).run({
      input: {
        products: [
          {
            id: flightProduct.id,
            thumbnail: FLIGHT.images[0],
            images: FLIGHT.images.map((url) => ({ url })),
          },
        ],
      },
    })
    logger.info(`✓ Updated Flight box with ${FLIGHT.images.length} images`)
  }
}
