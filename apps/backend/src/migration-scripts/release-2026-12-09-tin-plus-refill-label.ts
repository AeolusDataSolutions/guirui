import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  updateProductOptionValuesWorkflow,
  updateProductsWorkflow,
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"

const OLD_LABEL = "30g Refillable Tin"
const NEW_LABEL = "Refillable Tin + 30g Refill"
const OLD_CONTENT_PREFIX = "30g Refillable Tin:"
const NEW_CONTENT_LINE =
  "Refillable Tin + 30g Refill: steel tin with 30 g of tea powder in a replaceable sealed aluminium refill"
const TEA_HANDLES = ["ceremonial-matcha", "roasted-hojicha"]

/**
 * Release 2026-12-09: rename the "30g Refillable Tin" format option and variant
 * title to "Refillable Tin + 30g Refill" so shoppers see the tin includes the refill.
 */
export default async function releaseTinPlusRefillLabel({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data: products } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "handle",
      "metadata",
      "options.id",
      "options.title",
      "options.values.id",
      "options.values.value",
      "variants.id",
      "variants.sku",
      "variants.title",
    ],
    filters: { handle: TEA_HANDLES },
  })

  let optionValuesUpdated = 0
  let variantsUpdated = 0
  let productsUpdated = 0

  for (const product of products) {
    const formatOption = product.options?.find((opt) => opt?.title === "Format")
    const oldOptionValue = formatOption?.values?.find((val) => val?.value === OLD_LABEL)
    if (oldOptionValue?.id) {
      await updateProductOptionValuesWorkflow(container).run({
        input: {
          id: oldOptionValue.id,
          update: { value: NEW_LABEL },
        },
      })
      optionValuesUpdated += 1
    }

    const tinVariants = (product.variants ?? []).filter(
      (variant): variant is NonNullable<typeof variant> =>
        Boolean(variant?.id && variant.title === OLD_LABEL),
    )
    if (tinVariants.length > 0) {
      await updateProductVariantsWorkflow(container).run({
        input: {
          product_variants: tinVariants.map((variant) => ({
            id: variant.id,
            title: NEW_LABEL,
          })),
        },
      })
      variantsUpdated += tinVariants.length
    }

    const contents = Array.isArray(product.metadata?.contents)
      ? product.metadata.contents.filter((item): item is string => typeof item === "string")
      : []
    if (contents.some((item) => item.startsWith(OLD_CONTENT_PREFIX))) {
      await updateProductsWorkflow(container).run({
        input: {
          products: [
            {
              id: product.id,
              metadata: {
                ...product.metadata,
                contents: contents.map((item) =>
                  item.startsWith(OLD_CONTENT_PREFIX) ? NEW_CONTENT_LINE : item,
                ),
              },
            },
          ],
        },
      })
      productsUpdated += 1
    }
  }

  logger.info(
    `Tin + refill label: updated ${optionValuesUpdated} option values, ${variantsUpdated} variants, ${productsUpdated} products.`,
  )
}
