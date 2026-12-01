import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, ProductStatus } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { STOREFRONT_URL } from "../scripts/guirui-catalog"
import { RITUAL_SET_COPY } from "../scripts/retail-catalog-v3"

const setHandle = "ritual-preparation-set"
const whiskHandle = "bamboo-whisk"
const imageFiles = [
  "ritual-preparation-set-hero-cutout.webp",
  "ritual-chawan-photo.webp",
  "ritual-whisk-upright-cutout.webp",
  "ritual-whisk-stand-photo.webp",
  "ritual-spoon-photo.webp",
  "ritual-gilded-iron-glaze-detail.webp",
  "ritual-ceramic-rim-detail.webp",
]

export default async function updateRitualSet({ container }: { container: MedusaContainer }) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "metadata", "status"],
    filters: { handle: [setHandle, whiskHandle] },
  })
  const set = products.find(({ handle }) => handle === setHandle)
  if (!set) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "The Ritual Preparation Set is missing.")
  }

  const images = imageFiles.map((file, rank) => ({
    url: new URL(`/images/products/${file}`, STOREFRONT_URL).href,
    rank,
  }))
  const whisk = products.find(({ handle }) => handle === whiskHandle)

  await updateProductsWorkflow(container).run({
    input: {
      products: [
        {
          id: set.id,
          ...RITUAL_SET_COPY,
          thumbnail: images[0].url,
          images,
          metadata: { ...set.metadata, ...RITUAL_SET_COPY.metadata, image_note: null },
        },
        ...(whisk && whisk.status !== ProductStatus.DRAFT
          ? [{ id: whisk.id, status: ProductStatus.DRAFT }]
          : []),
      ],
    },
  })

  container.resolve(ContainerRegistrationKeys.LOGGER)
    .info("Updated the Ritual Preparation Set gallery and retired the standalone bamboo whisk")
}
