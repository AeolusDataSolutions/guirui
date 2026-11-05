import { MedusaContainer } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createPromotionsWorkflow } from "@medusajs/medusa/core-flows"

/**
 * Release 2026-11-05: Customer checkout coupon codes.
 *
 * Seeds initial store coupon codes for testing and promotional campaigns:
 * - WELCOME10: 10% off order
 * - MATCHA20: 20% off order
 * - TESTCOUPON: 15% off order
 */
export default async function releaseCouponCodes({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const couponsToSeed = [
    {
      code: "WELCOME10",
      type: "standard" as const,
      status: "active" as const,
      is_automatic: false,
      application_method: {
        type: "percentage" as const,
        target_type: "order" as const,
        allocation: "across" as const,
        value: 10,
        description: "10% off entire order",
      },
    },
    {
      code: "MATCHA20",
      type: "standard" as const,
      status: "active" as const,
      is_automatic: false,
      application_method: {
        type: "percentage" as const,
        target_type: "order" as const,
        allocation: "across" as const,
        value: 20,
        description: "20% off entire order",
      },
    },
    {
      code: "TESTCOUPON",
      type: "standard" as const,
      status: "active" as const,
      is_automatic: false,
      application_method: {
        type: "percentage" as const,
        target_type: "order" as const,
        allocation: "across" as const,
        value: 15,
        description: "15% off test coupon",
      },
    },
  ]

  const codes = couponsToSeed.map((c) => c.code)
  const { data: existingPromotions } = await query.graph({
    entity: "promotion",
    fields: ["id", "code"],
    filters: { code: codes },
  })

  const existingCodes = new Set(existingPromotions.map((p) => p.code))
  const missingCoupons = couponsToSeed.filter((c) => !existingCodes.has(c.code))

  if (missingCoupons.length === 0) {
    logger.info(`==> Coupon codes already present: ${codes.join(", ")}`)
    return
  }

  await createPromotionsWorkflow(container).run({
    input: {
      promotionsData: missingCoupons,
    },
  })

  logger.info(
    `==> Seeded ${missingCoupons.length} coupon codes: ${missingCoupons.map((c) => c.code).join(", ")}`
  )
}
