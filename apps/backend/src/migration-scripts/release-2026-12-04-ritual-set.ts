import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, ProductStatus } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { STOREFRONT_URL } from "../scripts/guirui-catalog"

const setHandle = "ritual-preparation-set"
const whiskHandle = "bamboo-whisk"
const imageNote = "Four tools pictured. The set also includes a tea strainer."

export default async function updateRitualSet({ container }: { container: MedusaContainer }) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "metadata", "status", "thumbnail"],
    filters: { handle: [setHandle, whiskHandle] },
  })
  const set = products.find(({ handle }) => handle === setHandle)
  if (!set) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "The Ritual Preparation Set is missing.")
  }

  const imageUrl = new URL("/images/products/ritual-preparation-set-cutout.webp", STOREFRONT_URL).href
  const whisk = products.find(({ handle }) => handle === whiskHandle)

  await updateProductsWorkflow(container).run({
    input: {
      products: [
        {
          id: set.id,
          thumbnail: imageUrl,
          images: [{ url: imageUrl }],
          metadata: { ...set.metadata, image_note: imageNote },
        },
        ...(whisk && whisk.status !== ProductStatus.DRAFT
          ? [{ id: whisk.id, status: ProductStatus.DRAFT }]
          : []),
      ],
    },
  })

  container.resolve(ContainerRegistrationKeys.LOGGER)
    .info("Updated the Ritual Preparation Set photo and retired the standalone bamboo whisk")
}
