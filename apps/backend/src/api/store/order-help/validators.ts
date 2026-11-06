import { z } from "@medusajs/framework/zod"
import {
  ORDER_HELP_MAX_ITEMS,
  ORDER_HELP_MAX_PHOTO_BYTES,
  ORDER_HELP_MAX_PHOTOS,
  ORDER_HELP_PHOTO_MIME_TYPES,
} from "../../../utils/order-help-input"

/** Base64 length of the largest allowed photo, including padding. */
const MAX_PHOTO_BASE64_LENGTH = Math.ceil(ORDER_HELP_MAX_PHOTO_BYTES / 3) * 4

export const ORDER_HELP_REASONS = ["damaged", "wrong_item", "lost", "other"] as const

export const StoreOrderHelp = z
  .object({
    token: z.string().min(1).max(2000).optional(),
    order_id: z.string().min(1).max(64).optional(),
    reason: z.enum(ORDER_HELP_REASONS),
    item_ids: z.array(z.string().min(1).max(64)).min(1).max(ORDER_HELP_MAX_ITEMS),
    note: z.string().trim().min(1).max(2000),
    photos: z
      .array(
        z.object({
          filename: z.string().min(1).max(120),
          mime_type: z.enum(ORDER_HELP_PHOTO_MIME_TYPES),
          content_base64: z.string().min(1).max(MAX_PHOTO_BASE64_LENGTH),
        })
      )
      .max(ORDER_HELP_MAX_PHOTOS)
      .optional(),
  })
  .refine((value) => Boolean(value.token) || Boolean(value.order_id), {
    message: "Provide a help link token, or an order_id when signed in",
  })

export type StoreOrderHelpType = z.infer<typeof StoreOrderHelp>
