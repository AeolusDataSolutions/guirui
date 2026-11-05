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
  WHISK_BOWL_SET,
  RITUAL_STARTER,
  gradeTinImages,
  gradePouchImages,
  FORMAT_TIN,
  FORMAT_POUCH,
} from "../scripts/guirui-catalog"

/**
 * Release 2026-11-05: Luxury photorealistic catalog photography.
 *
 * 1. Updates each of the 6 single-origin grades with 10 high-resolution studio photographs:
 *    - 5 for the 30g tin (linked to 30g Tin variant)
 *    - 5 for the 100g pouch (linked to 100g Pouch variant)
 *    Dynamic gallery switching between format variants.
 *    06 Ember hojicha is rendered under neutral daylight with authentic roasted cocoa-brown powder (no color filter).
 * 2. Updates The Fanjingshan Flight with 5 bespoke tasting box and presentation images.
 * 3. Updates the Whisk & Bowl Set with 5 handcrafted stoneware chawan and 100-prong bamboo chasen images.
 * 4. Updates The Ritual Starter with 5 cohesive ritual kit imagery.
 */
export default async function releaseLuxuryCatalogImages({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  logger.info("==> Updating catalog products and variants with luxury photography...")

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

  // 7. Update Whisk & Bowl Set
  const {
    data: [wbProduct],
  } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "variants.id"],
    filters: { handle: WHISK_BOWL_SET.handle },
  })

  if (wbProduct) {
    await updateProductsWorkflow(container).run({
      input: {
        products: [
          {
            id: wbProduct.id,
            thumbnail: WHISK_BOWL_SET.images[0],
            images: WHISK_BOWL_SET.images.map((url) => ({ url })),
          },
        ],
      },
    })
    if (wbProduct.variants?.length) {
      await updateProductVariantsWorkflow(container).run({
        input: {
          product_variants: wbProduct.variants.map((v) => ({
            id: v.id,
            thumbnail: WHISK_BOWL_SET.images[0],
          })),
        },
      })
    }
    logger.info(`✓ Updated Whisk & Bowl Set with ${WHISK_BOWL_SET.images.length} images`)
  }

  // 8. Update The Ritual Starter
  const {
    data: [starterProduct],
  } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "variants.id"],
    filters: { handle: RITUAL_STARTER.handle },
  })

  if (starterProduct) {
    await updateProductsWorkflow(container).run({
      input: {
        products: [
          {
            id: starterProduct.id,
            thumbnail: RITUAL_STARTER.images[0],
            images: RITUAL_STARTER.images.map((url) => ({ url })),
          },
        ],
      },
    })
    if (starterProduct.variants?.length) {
      await updateProductVariantsWorkflow(container).run({
        input: {
          product_variants: starterProduct.variants.map((v) => ({
            id: v.id,
            thumbnail: RITUAL_STARTER.images[0],
          })),
        },
      })
    }
    logger.info(`✓ Updated Ritual Starter with ${RITUAL_STARTER.images.length} images`)
  }
}
