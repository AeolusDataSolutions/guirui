import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createPromotionsWorkflow } from "@medusajs/medusa/core-flows"
import { CAFE_OFFER_MODULE } from "../../modules/cafe-offer"
import type CafeOfferModuleService from "../../modules/cafe-offer/service"
import { SAMPLE_BOX_SKU } from "../../scripts/wholesale-sample-box"
import {
  CAFE_OFFER_COMPANY_ATTRIBUTE,
  CAFE_OFFER_PURPOSE,
  generateCafeOfferCode,
} from "../../utils/cafe-offer"

export type IssueCafeOfferCodeInput = { offer_id: string; company_id: string }

/** Finds the sample box variant and picks the café's new code. */
const prepareCafeOfferCodeStep = createStep(
  "prepare-cafe-offer-code",
  async (_: void, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const {
      data: [variant],
    } = await query.graph({
      entity: "product_variant",
      fields: ["id"],
      filters: { sku: SAMPLE_BOX_SKU },
    })
    if (!variant) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Sample box variant (${SAMPLE_BOX_SKU}) not found.`,
      )
    }
    return new StepResponse({
      variantId: variant.id as string,
      code: generateCafeOfferCode(),
    })
  },
)

const saveCafeOfferCodeStep = createStep(
  "save-cafe-offer-code",
  async (
    input: { offer_id: string; promotion_id: string; promotion_code: string },
    { container },
  ) => {
    const offers = container.resolve<CafeOfferModuleService>(CAFE_OFFER_MODULE)
    await offers.updateCafeOffers({
      id: input.offer_id,
      promotion_id: input.promotion_id,
      promotion_code: input.promotion_code,
    })
    return new StepResponse(void 0, input.offer_id)
  },
  async (offerId: string | undefined, { container }) => {
    if (!offerId) return
    await container
      .resolve<CafeOfferModuleService>(CAFE_OFFER_MODULE)
      .updateCafeOffers({ id: offerId, promotion_id: null, promotion_code: null })
  },
)

/**
 * Gives an approved café its own one-time sample box code: 100% off one
 * sample box, shipping still charged (same shape as LEON-554's coupon). It is
 * automatic with a rule on the buyer's company, so it applies by itself to
 * that company's cart and to no one else's, even if the code is passed on.
 */
export const issueCafeOfferCodeWorkflow = createWorkflow(
  "issue-cafe-offer-code",
  function (input: IssueCafeOfferCodeInput) {
    const prepared = prepareCafeOfferCodeStep()

    const promotionsData = transform(
      { input, prepared },
      ({ input, prepared: { variantId, code } }) => [
        {
          code,
          type: "standard" as const,
          status: "active" as const,
          is_automatic: true,
          limit: 1,
          rules: [
            {
              attribute: CAFE_OFFER_COMPANY_ATTRIBUTE,
              operator: "eq" as const,
              values: [input.company_id],
            },
          ],
          application_method: {
            type: "percentage" as const,
            target_type: "items" as const,
            allocation: "each" as const,
            value: 100,
            max_quantity: 1,
            target_rules: [
              {
                attribute: "items.variant_id",
                operator: "in" as const,
                values: [variantId],
              },
            ],
          },
          metadata: {
            purpose: CAFE_OFFER_PURPOSE,
            sku: SAMPLE_BOX_SKU,
            cafe_offer_id: input.offer_id,
            company_id: input.company_id,
          },
        },
      ],
    )

    const promotions = createPromotionsWorkflow.runAsStep({
      input: { promotionsData },
    })

    const saved = transform({ input, promotions }, ({ input, promotions }) => ({
      offer_id: input.offer_id,
      promotion_id: promotions[0].id,
      promotion_code: promotions[0].code as string,
    }))
    saveCafeOfferCodeStep(saved)

    return new WorkflowResponse(saved)
  },
)
