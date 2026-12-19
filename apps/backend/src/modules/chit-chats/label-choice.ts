import { MedusaError } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import type { LabelChoice } from "./types"

export const LabelChoiceSchema = z.object({
  shipment_id: z.string().min(1).max(64),
  postage_type: z.string().min(1).max(100),
  expected_amount: z.string().regex(/^\d+(\.\d{1,2})?$/, "Use an amount like 12.34."),
  items: z
    .array(z.object({ id: z.string().min(1), quantity: z.number().int().positive() }))
    .min(1),
})

export const MISSING_CHOICE_MESSAGE =
  "Buy Chit Chats labels from the Chit Chats panel on the order page. The Fulfill dialog cannot choose a rate."

/** Reads additional_data.chit_chats, or refuses with a pointer to the widget. */
export function parseLabelChoice(additionalData: unknown): LabelChoice {
  const raw = (additionalData as { chit_chats?: unknown } | undefined)?.chit_chats
  const parsed = LabelChoiceSchema.safeParse(raw)
  if (!parsed.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, MISSING_CHOICE_MESSAGE)
  }
  return parsed.data
}
