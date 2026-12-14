import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  createAndLinkProductOptionsToProductWorkflow,
  deleteProductVariantsWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  blockingSubscriptions,
  planStickRetirement,
  TEA_HANDLES,
  type ProductWithSticks,
  type SubscriptionRef,
} from "../scripts/retire-sticks"

/**
 * Release 2026-12-14: retire the 12 Sticks format (GR-CM-S12, GR-HJ-S12) because
 * the packaging is not recyclable. Deletes the variants (their inventory items go
 * with them), drops the "12 Sticks" option value, the sticks cut-out image and the
 * sticks line in metadata.contents. Past orders keep their line-item snapshots.
 *
 * If any subscription that is not cancelled still points at a sticks variant, the
 * release warns and changes nothing, so it never breaks a deploy; cancel or move
 * those subscriptions, then rerun the release. Safe to run again.
 */
export default async function retireSticks({ container }: { container: MedusaContainer }) {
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
      "images.id",
      "images.url",
      "images.rank",
    ],
    filters: { handle: TEA_HANDLES },
  })

  const plans = planStickRetirement(products as unknown as ProductWithSticks[])
  if (plans.length === 0) {
    logger.info("Retire sticks: nothing to do.")
    return
  }

  const variantIds = plans.flatMap((plan) => plan.variantIds)
  if (variantIds.length > 0) {
    const { data: subscriptions } = await query.graph({
      entity: "subscription",
      fields: ["id", "status", "variant_id"],
      filters: { variant_id: variantIds },
    })
    const blocking = blockingSubscriptions(subscriptions as SubscriptionRef[], variantIds)
    if (blocking.length > 0) {
      const byStatus = blocking.reduce<Record<string, number>>((counts, { status }) => ({
        ...counts,
        [status ?? "unknown"]: (counts[status ?? "unknown"] ?? 0) + 1,
      }), {})
      logger.warn(
        `Retire sticks: SKIPPED. ${blocking.length} subscription(s) that are not cancelled still use a 12 Sticks variant (${JSON.stringify(byStatus)}; ids ${blocking.map(({ id }) => id).join(", ")}). Cancel or move them, then rerun this release.`,
      )
      return
    }
  }

  for (const plan of plans) {
    if (plan.variantIds.length > 0) {
      await deleteProductVariantsWorkflow(container).run({ input: { ids: plan.variantIds } })
    }
    if (plan.optionId && plan.optionValueIds.length > 0) {
      await createAndLinkProductOptionsToProductWorkflow(container).run({
        input: {
          product_id: plan.productId,
          update: [{ product_option_id: plan.optionId, remove: plan.optionValueIds }],
        },
      })
    }
    if (plan.keepImages || plan.contents) {
      const product = products.find(({ id }) => id === plan.productId)
      await updateProductsWorkflow(container).run({
        input: {
          products: [{
            id: plan.productId,
            ...(plan.keepImages ? { images: plan.keepImages } : {}),
            ...(plan.contents
              ? { metadata: { ...product?.metadata, contents: plan.contents } }
              : {}),
          }],
        },
      })
    }
    logger.info(
      `Retire sticks: ${plan.handle}: removed ${plan.variantIds.length} variants, ${plan.optionValueIds.length} option values.`,
    )
  }
}
