import { z } from "@medusajs/framework/zod"
import { PARTNERSHIP_INQUIRY_STATUSES } from "./constants"

const Paging = {
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
}

export const AdminListPartnershipInquiriesQuery = z.object({
  status: z.enum(PARTNERSHIP_INQUIRY_STATUSES).optional(),
  ...Paging,
})
export type AdminListPartnershipInquiriesQueryType = z.infer<
  typeof AdminListPartnershipInquiriesQuery
>

export const AdminUpdatePartnershipInquiry = z.object({
  status: z.enum(PARTNERSHIP_INQUIRY_STATUSES),
})
export type AdminUpdatePartnershipInquiryType = z.infer<typeof AdminUpdatePartnershipInquiry>
