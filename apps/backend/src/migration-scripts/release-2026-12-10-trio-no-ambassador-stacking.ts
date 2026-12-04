import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
  RuleType,
} from "@medusajs/framework/utils"
import { createPromotionRulesWorkflow } from "@medusajs/medusa/core-flows"
import { lacksNoAmbassadorRule, NO_AMBASSADOR_CODE_RULE } from "../utils/ambassador"

/**
 * Release 2026-12-10: TRIO no longer applies while an ambassador code is on
 * the cart (owner decision). Adds the `ambassador_code ne true` rule that the
 * set-promotion-context hook feeds. Does nothing when TRIO is missing or
 * already has the rule, so it is safe to rerun.
 */
export default async function releaseTrioNoAmbassadorStacking({
  container,
}: {
  container: MedusaContainer
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const promotionModule = container.resolve(Modules.PROMOTION)

  const [trio] = await promotionModule.listPromotions(
    { code: "TRIO" },
    { relations: ["rules"] },
  )
  if (!trio) {
    logger.warn("TRIO ambassador rule: no TRIO promotion, nothing to do.")
    return
  }
  if (!lacksNoAmbassadorRule(trio.rules)) {
    logger.info("TRIO ambassador rule: TRIO already has it, nothing to do.")
    return
  }

  await createPromotionRulesWorkflow(container).run({
    input: {
      rule_type: RuleType.RULES,
      data: { id: trio.id, rules: [NO_AMBASSADOR_CODE_RULE] },
    },
  })
  logger.info("TRIO ambassador rule: added, TRIO now skips carts with an ambassador code.")
}
