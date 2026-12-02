import { z } from "@medusajs/framework/zod"
import { CADENCES, SHIP_DAYS } from "../../../utils/standing-order/dates"

const MAX_LINES = 50
const MAX_QUANTITY = 200

const StandingOrderItem = z
  .object({
    variant_id: z.string().min(1).max(100),
    quantity: z.number().int().min(1).max(MAX_QUANTITY),
  })
  .strict()

const StandingOrderItems = z
  .array(StandingOrderItem)
  .min(1)
  .max(MAX_LINES)
  .refine(
    (items) => new Set(items.map(({ variant_id }) => variant_id)).size === items.length,
    { message: "Each variant may appear only once." },
  )

const Weeks = z
  .number()
  .int()
  .refine((value) => (CADENCES as readonly number[]).includes(value), {
    message: `Choose every ${CADENCES.join(", ")} weeks.`,
  })

const Day = z
  .number()
  .int()
  .refine((value) => (SHIP_DAYS as readonly number[]).includes(value), {
    message: "Choose Monday (1), Tuesday (2) or Wednesday (3).",
  })

const required = (max: number) => z.string().trim().min(1).max(max)
const optional = (max: number) => z.string().trim().max(max).nullish()

const ShippingAddress = z
  .object({
    first_name: required(100),
    last_name: required(100),
    company: optional(200),
    address_1: required(200),
    address_2: optional(200),
    city: required(100),
    province: optional(100),
    postal_code: required(20),
    country_code: z.string().trim().length(2),
    phone: optional(50),
  })
  .strict()

export type StoreChangeStandingOrderType = z.infer<typeof StoreChangeStandingOrder>
export const StoreChangeStandingOrder = z
  .object({
    items: StandingOrderItems.optional(),
    /** The total the buyer was shown for `items` (the estimate), in dollars. */
    expected_total: z.number().min(0).max(1_000_000).optional(),
    weeks: Weeks.optional(),
    day: Day.optional(),
    shipping_address: ShippingAddress.optional(),
  })
  .strict()
  .refine((body) => Object.values(body).some((value) => value !== undefined), {
    message: "Nothing to change.",
  })
  .refine((body) => (body.items === undefined) === (body.expected_total === undefined), {
    message: "Send new items with the total that was shown for them, and a total only with items.",
  })

export type StoreEstimateStandingOrderType = z.infer<typeof StoreEstimateStandingOrder>
export const StoreEstimateStandingOrder = z.object({ items: StandingOrderItems }).strict()

export type StoreChangeStandingOrderCardType = z.infer<typeof StoreChangeStandingOrderCard>
export const StoreChangeStandingOrderCard = z
  .object({ payment_method_id: z.string().min(1).max(255) })
  .strict()
