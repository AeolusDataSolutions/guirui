import { z } from "@medusajs/framework/zod"
import {
  AMBASSADOR_APPLICATION_STATUSES,
  AMBASSADOR_CODE_PATTERN,
  AMBASSADOR_COUNTRIES,
  AMBASSADOR_STATUSES,
  PAYOUT_CURRENCIES,
} from "./constants"
import { isRealDate, PERIOD_PATTERN } from "./report"

const email = z.string().trim().toLowerCase().email().max(254)

export const AmbassadorCode = z
  .string()
  .trim()
  .transform((value) => value.toUpperCase())
  .refine((value) => AMBASSADOR_CODE_PATTERN.test(value), {
    message:
      "Code must be 3 to 32 characters: letters, digits, _ or -, starting with a letter or digit",
  })

export const Period = z
  .string()
  .regex(PERIOD_PATTERN, "Period must look like YYYY-MM")

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must look like YYYY-MM-DD")
  .refine(isRealDate, { message: "Not a real date" })

export const AdminCreateAmbassador = z.object({
  name: z.string().trim().min(1).max(120),
  email,
  country: z.enum(AMBASSADOR_COUNTRIES),
  code: AmbassadorCode,
  payout_email: email.optional(),
  notes: z.string().trim().max(2000).optional(),
})
export type AdminCreateAmbassadorType = z.infer<typeof AdminCreateAmbassador>

export const AdminUpdateAmbassador = z
  .object({
    notes: z.string().trim().max(2000).nullable().optional(),
    payout_email: email.nullable().optional(),
    status: z.enum(AMBASSADOR_STATUSES).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Send at least one of notes, payout_email or status",
  })
export type AdminUpdateAmbassadorType = z.infer<typeof AdminUpdateAmbassador>

const Paging = {
  limit: z.coerce.number().int().min(1).max(200).default(50),
  offset: z.coerce.number().int().min(0).default(0),
}

export const AdminListAmbassadorsQuery = z.object({
  status: z.enum(AMBASSADOR_STATUSES).optional(),
  ...Paging,
})
export type AdminListAmbassadorsQueryType = z.infer<typeof AdminListAmbassadorsQuery>

export const AdminListAmbassadorApplicationsQuery = z.object({
  status: z.enum(AMBASSADOR_APPLICATION_STATUSES).optional(),
  ...Paging,
})
export type AdminListAmbassadorApplicationsQueryType = z.infer<
  typeof AdminListAmbassadorApplicationsQuery
>

export const AdminUpdateAmbassadorApplication = z.object({
  status: z.enum(AMBASSADOR_APPLICATION_STATUSES),
  notify: z.boolean().optional(),
})
export type AdminUpdateAmbassadorApplicationType = z.infer<
  typeof AdminUpdateAmbassadorApplication
>

export const AdminAmbassadorReportQuery = z
  .object({ period: Period.optional(), as_of: isoDate.optional() })
  .refine((value) => !(value.period && value.as_of), {
    message: "Send period or as_of, not both",
  })
export type AdminAmbassadorReportQueryType = z.infer<typeof AdminAmbassadorReportQuery>

export const AdminCreateAmbassadorPayout = z.object({
  period: Period,
  amount: z
    .number()
    .positive()
    .max(1_000_000)
    .refine((value) => Math.round(value * 100) / 100 === value, {
      message: "Amount can have at most 2 decimal places",
    }),
  currency_code: z
    .string()
    .trim()
    .toLowerCase()
    .refine((value) => (PAYOUT_CURRENCIES as readonly string[]).includes(value), {
      message: `Currency must be one of ${PAYOUT_CURRENCIES.join(", ")}`,
    }),
  reference: z.string().trim().min(1).max(200).optional(),
})
export type AdminCreateAmbassadorPayoutType = z.infer<typeof AdminCreateAmbassadorPayout>
