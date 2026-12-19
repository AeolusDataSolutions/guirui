import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { readChitChatsConfig, requireEnabled } from "../../../modules/chit-chats/config"
import type { OrderFacts } from "../../../modules/chit-chats/order-facts"
import {
  assertShippableOrder,
  selectLines,
  singleProfile,
} from "../../../modules/chit-chats/payload"
import {
  CHIT_CHATS_PROVIDER_ID,
  type SelectedItem,
} from "../../../modules/chit-chats/types"

export type PrepareChitChatsLabelInput = {
  order: OrderFacts
  items: SelectedItem[]
}

/**
 * Runs inside the order lock, on facts read after the lock was taken: the
 * chosen units must still be unfulfilled and share one shipping profile.
 * Returns the staff Chit Chats option for that profile.
 */
export const prepareChitChatsLabelStep = createStep(
  "prepare-chit-chats-label",
  async ({ order, items }: PrepareChitChatsLabelInput, { container }) => {
    requireEnabled(readChitChatsConfig())
    assertShippableOrder(order)
    const profileId = singleProfile(selectLines(order, items))
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data: options } = await query.graph({
      entity: "shipping_option",
      fields: ["id"],
      filters: { provider_id: CHIT_CHATS_PROVIDER_ID, shipping_profile_id: profileId },
    })
    const [option] = [...options].sort((a, b) => String(a.id).localeCompare(String(b.id)))
    if (!option) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        "There is no Chit Chats shipping option for this shipping profile. Run the Chit Chats release script.",
      )
    }
    return new StepResponse({ shipping_option_id: String(option.id) })
  },
)
