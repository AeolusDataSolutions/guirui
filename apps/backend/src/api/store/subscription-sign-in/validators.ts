import { z } from "@medusajs/framework/zod"

export const StoreSubscriptionSignInRequest = z.strictObject({
  email: z.email().max(254),
})

export const StoreSubscriptionSignInVerify = z.strictObject({
  email: z.email().max(254),
  code: z.string().regex(/^\d{6}$/, "The code must be six digits"),
})

export type StoreSubscriptionSignInRequestType = z.infer<
  typeof StoreSubscriptionSignInRequest
>

export type StoreSubscriptionSignInVerifyType = z.infer<
  typeof StoreSubscriptionSignInVerify
>
