import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createPromotionsWorkflow } from "@medusajs/medusa/core-flows"
import { SAMPLE_BOX_SKU } from "./wholesale-sample-box"

/**
 * Creates a one-time 100%-off coupon code targeting a single sample box unit
 * (GR-SAMPLE-BOX). Run with:
 *   SAMPLE_BOX_COUPON_CODE=MYCODE pnpm exec medusa exec ./src/scripts/create-sample-box-coupon.ts
 */
export default async function createSampleBoxCoupon({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const code = (process.env.SAMPLE_BOX_COUPON_CODE || "TEST-SAMPLE-FREE")
    .trim()
    .toUpperCase()

  const { data: existing } = await query.graph({
    entity: "promotion",
    fields: ["id", "code"],
    filters: { code: [code] },
  })
  if (existing.length > 0) {
    logger.info(`Sample box coupon already exists: ${code}`)
    return
  }

  const {
    data: [variant],
  } = await query.graph({
    entity: "product_variant",
    fields: ["id", "sku"],
    filters: { sku: SAMPLE_BOX_SKU },
  })
  if (!variant) {
    throw new Error(`Sample box variant (${SAMPLE_BOX_SKU}) not found.`)
  }

  await createPromotionsWorkflow(container).run({
    input: {
      promotionsData: [
        {
          code,
          type: "standard",
          status: "active",
          is_automatic: false,
          limit: 1,
          application_method: {
            type: "percentage",
            target_type: "items",
            allocation: "each",
            value: 100,
            max_quantity: 1,
            target_rules: [
              {
                attribute: "items.variant_id",
                operator: "in",
                values: [variant.id],
              },
            ],
          },
          metadata: {
            purpose: "one-time-free-sample-box",
            sku: SAMPLE_BOX_SKU,
          },
        },
      ],
    },
  })

  logger.info(`Created one-time sample box coupon: ${code} (variant ${variant.id})`)
}
