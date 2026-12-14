import { createRequire } from "module"
import path from "path"

/**
 * Reads the installed, pnpm-patched Reorder internals. The package publishes
 * compiled CommonJS without type declarations, so these narrow loaders keep
 * the dependency in one place for the mixed checkout.
 */
const requireFromHere = createRequire(__filename)
const packageDirectory = path.dirname(requireFromHere.resolve("@reorderjs/reorder/package.json"))

const load = (relativePath: string): Record<string, any> =>
  requireFromHere(path.join(packageDirectory, ".medusa/server/src", relativePath))

const pricing = load("workflows/steps/sync-subscription-cart-pricing.js")
const pricingWorkflow = load("workflows/sync-subscription-cart-pricing.js")
const effectiveConfig = load("modules/plan-offer/utils/effective-config.js")
const activityLog = load("modules/activity-log/utils/normalize-log-event.js")
const activityLogStep = load("workflows/steps/create-subscription-log-event.js")
const paymentMethods = load("modules/subscription/utils/payment-methods.js")
const renewal = load("workflows/ensure-next-renewal-cycle.js")

export type SubscriptionFrequencyConfig = {
  interval: "week" | "month" | "year"
  value: number
}

export type ProductSubscriptionConfig = {
  is_enabled: boolean
  allowed_frequencies: SubscriptionFrequencyConfig[]
  discount_per_frequency: Array<SubscriptionFrequencyConfig & { discount_type: string; discount_value: number }>
  rules?: { trial_enabled?: boolean; trial_days?: number } | null
}

export type RecurringVariant = {
  variant: { id: string; sku?: string | null; title?: string | null }
  starter: { id: string; sku?: string | null; title?: string | null } | null
}

export const syncSubscriptionCartPricingStep: any = pricing.syncSubscriptionCartPricingStep
export const syncSubscriptionCartPricingWorkflow: any = pricingWorkflow.syncSubscriptionCartPricingWorkflow
export const resolveProductSubscriptionConfig: (container: any, input: { product_id: string; variant_id: string; allow_starter?: boolean }) => Promise<ProductSubscriptionConfig> = effectiveConfig.resolveProductSubscriptionConfig
export const resolveRecurringVariant: (container: any, input: { product_id: string; variant_id: string }) => Promise<RecurringVariant> = effectiveConfig.resolveRecurringVariant
export const normalizeActivityLogEvent: (input: Record<string, unknown>) => Record<string, unknown> = activityLog.normalizeActivityLogEvent
export const persistSubscriptionLogEvent: (container: any, logEvent: Record<string, unknown>) => Promise<{ record: unknown; action: string }> = activityLogStep.persistSubscriptionLogEvent
export const sortPaymentMethodSummaries: <T extends { created_at?: number | null }>(summaries: T[]) => T[] = paymentMethods.sortPaymentMethodSummaries
export const toPaymentMethodSummary: (method: any, providerId: string) => { id: string; created_at?: number | null } = paymentMethods.toPaymentMethodSummary
export const ensureNextRenewalCycleWorkflow: any = renewal.ensureNextRenewalCycleWorkflow
