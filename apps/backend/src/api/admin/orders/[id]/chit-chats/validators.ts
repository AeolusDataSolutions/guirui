import { z } from "@medusajs/framework/zod"
import { PACKAGE_TYPES } from "../../../../../modules/chit-chats/types"

const ItemSchema = z.object({
  id: z.string().min(1).max(64),
  quantity: z.number().int().positive().max(10_000),
})

const ParcelSchema = z.object({
  package_type: z.enum(PACKAGE_TYPES),
  weight_g: z.number().positive().max(70_000),
  length_cm: z.number().positive().max(300),
  width_cm: z.number().positive().max(300),
  height_cm: z.number().positive().max(300),
})

export const AdminChitChatsQuote = z.object({
  items: z.array(ItemSchema).min(1).max(100),
  parcel: ParcelSchema,
  replace_shipment_id: z.string().min(1).max(64).optional(),
})

export const AdminChitChatsBuy = z.object({
  shipment_id: z.string().min(1).max(64),
  postage_type: z.string().min(1).max(100),
  expected_amount: z.string().regex(/^\d{1,7}(\.\d{1,2})?$/, "Use an amount like 12.34."),
  items: z.array(ItemSchema).min(1).max(100),
})

export type AdminChitChatsQuoteType = z.infer<typeof AdminChitChatsQuote>
export type AdminChitChatsBuyType = z.infer<typeof AdminChitChatsBuy>
