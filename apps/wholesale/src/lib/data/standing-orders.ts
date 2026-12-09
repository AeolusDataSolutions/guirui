"use server"

import { sdk } from "@/lib/config"
import { updateCart } from "@/lib/data/cart"
import { getAuthHeaders } from "@/lib/data/cookies"
import { pricedFetchOptions } from "@/lib/data/fetch-options"
import { isSampleProduct } from "@/lib/util/samples"
import {
  buyerMessage,
  choiceToMetadata,
  draftProblem,
  REPEAT_DAYS,
  REPEAT_WEEKS,
  shownTotal,
  standingOrderForOrder,
  toAddressInput,
  variantLabel,
  type DraftLine,
  type RepeatChoice,
  type RepeatDay,
  type RepeatWeeks,
} from "@/lib/util/standing-order"
import type {
  CatalogVariant,
  StandingOrder,
  StandingOrderEstimate,
} from "@/types/standing-order"
import { FetchError } from "@medusajs/js-sdk"
import type { HttpTypes } from "@medusajs/types"

const isValidChoice = (choice: RepeatChoice): boolean =>
  REPEAT_WEEKS.some((weeks) => weeks === choice.weeks) &&
  REPEAT_DAYS.some((day) => day === choice.day)

/**
 * Stores the buyer's "repeat this order" choice on the cart, or removes it with
 * null. Medusa merges cart metadata by key, so the cart's other keys stay.
 * Call this only once the buyer has agreed to the terms.
 */
export async function saveRepeatChoice(choice: RepeatChoice | null) {
  if (choice && !isValidChoice(choice)) {
    throw new Error("Choose a cadence and a ship day that are offered.")
  }

  await updateCart({ metadata: choiceToMetadata(choice) })
}

/**
 * Totals and prices are the buyer's own, so none of these reads is cached or
 * tagged (see `pricedFetchOptions`). The page is refreshed after each change.
 */

/** `message` is the backend's own words when they are written for buyers, else null. */
export type ActionResult<T = StandingOrder> =
  | { ok: true; data: T }
  | { ok: false; message: string | null }

const ID = /^[A-Za-z0-9_]{1,100}$/
const PAYMENT_METHOD_ID = /^pm_[A-Za-z0-9_]{1,200}$/

const invalid: ActionResult<never> = { ok: false, message: null }

async function attempt<T>(work: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await work() }
  } catch (error) {
    if (error instanceof FetchError) {
      return { ok: false, message: buyerMessage(error.status, error.message) }
    }
    return invalid
  }
}

async function post<T>(path: string, body?: Record<string, unknown>): Promise<T> {
  return sdk.client.fetch<T>(`/store/standing-orders${path}`, {
    method: "POST",
    body,
    headers: { ...(await getAuthHeaders()) },
  })
}

const changed = async (path: string, body?: Record<string, unknown>) =>
  (await post<{ standing_order: StandingOrder }>(path, body)).standing_order

/** The buyer's standing orders, newest first. */
export async function listStandingOrders(): Promise<StandingOrder[]> {
  return sdk.client
    .fetch<{ standing_orders: StandingOrder[] }>("/store/standing-orders", {
      headers: { ...(await getAuthHeaders()) },
      ...pricedFetchOptions,
    })
    .then(({ standing_orders }) => standing_orders)
}

/** One standing order with its runs, or null when it is not the buyer's. */
export async function retrieveStandingOrder(id: string): Promise<StandingOrder | null> {
  if (!ID.test(id)) return null
  return sdk.client
    .fetch<{ standing_order: StandingOrder }>(`/store/standing-orders/${id}`, {
      headers: { ...(await getAuthHeaders()) },
      ...pricedFetchOptions,
    })
    .then(({ standing_order }) => standing_order)
    .catch((error: unknown) => {
      if (error instanceof FetchError && error.status === 404) return null
      throw error
    })
}

/** Whether the buyer has any, so the account menu can keep Standing orders while the switch is off. */
export async function hasStandingOrders(): Promise<boolean> {
  return listStandingOrders()
    .then((orders) => orders.length > 0)
    .catch(() => false)
}

const CONFIRMATION_POLL_ATTEMPTS = 6
const CONFIRMATION_POLL_DELAY_MS = 500

/**
 * Finds the standing order created from a wholesale order. When `waitForCreation`
 * is true (just after checkout with a repeat choice), retries briefly while the
 * async `order.placed` subscriber finishes verifying the card and creating it.
 */
export async function findStandingOrderForOrder(
  orderId: string,
  options?: { waitForCreation?: boolean }
): Promise<StandingOrder | null> {
  if (!ID.test(orderId)) return null

  const lookup = () =>
    listStandingOrders()
      .then((orders) => standingOrderForOrder(orders, orderId))
      .catch(() => null)

  const initial = await lookup()
  if (initial || !options?.waitForCreation) {
    return initial
  }

  for (let attempt = 0; attempt < CONFIRMATION_POLL_ATTEMPTS; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, CONFIRMATION_POLL_DELAY_MS))
    const found = await lookup()
    if (found) {
      return found
    }
  }

  return null
}

/** What the next run would charge with these items. */
export async function estimateStandingOrder(
  id: string,
  items: DraftLine[]
): Promise<ActionResult<StandingOrderEstimate>> {
  if (!ID.test(id) || draftProblem(items) !== null) return invalid
  return attempt(() =>
    post<StandingOrderEstimate>(`/${id}/estimate`, {
      items: items.map(({ variant_id, quantity }) => ({ variant_id, quantity })),
    })
  )
}

/**
 * Saves new items with the total the buyer was shown for them (the estimate).
 * The backend refuses the save when its own total is now higher.
 */
export async function saveStandingOrderItems(
  id: string,
  items: DraftLine[],
  expectedTotal: number
): Promise<ActionResult> {
  const total = shownTotal(expectedTotal)
  if (!ID.test(id) || draftProblem(items) !== null || total === null) return invalid
  return attempt(() =>
    changed(`/${id}`, {
      items: items.map(({ variant_id, quantity }) => ({ variant_id, quantity })),
      expected_total: total,
    })
  )
}

export async function saveStandingOrderSchedule(
  id: string,
  schedule: { weeks: RepeatWeeks; day: RepeatDay }
): Promise<ActionResult> {
  const valid =
    REPEAT_WEEKS.some((weeks) => weeks === schedule.weeks) &&
    REPEAT_DAYS.some((day) => day === schedule.day)
  if (!ID.test(id) || !valid) return invalid
  return attempt(() => changed(`/${id}`, { weeks: schedule.weeks, day: schedule.day }))
}

export async function saveStandingOrderAddress(
  id: string,
  address: Record<string, unknown>
): Promise<ActionResult> {
  const input = toAddressInput(address)
  if (!ID.test(id) || !input) return invalid
  return attempt(() => changed(`/${id}`, { shipping_address: input }))
}

export type StandingOrderAction = "skip" | "pause" | "resume" | "cancel"

export async function runStandingOrderAction(
  id: string,
  action: StandingOrderAction
): Promise<ActionResult> {
  const known = ["skip", "pause", "resume", "cancel"].includes(action)
  if (!ID.test(id) || !known) return invalid
  return attempt(() => changed(`/${id}/${action}`))
}

/** Starts saving a new card: answers the client secret of a Stripe SetupIntent. */
export async function startCardSetup(id: string): Promise<ActionResult<string>> {
  if (!ID.test(id)) return invalid
  return attempt(async () => {
    const { client_secret } = await post<{ client_secret: string }>(`/${id}/setup-intent`)
    return client_secret
  })
}

/** Charges the standing order to a card the buyer has just saved. */
export async function replaceStandingOrderCard(
  id: string,
  paymentMethodId: string
): Promise<ActionResult> {
  if (!ID.test(id) || !PAYMENT_METHOD_ID.test(paymentMethodId)) return invalid
  return attempt(() => changed(`/${id}/payment-method`, { payment_method_id: paymentMethodId }))
}

const CATALOG_PAGE = 100
/** A bound on the loop below, not a limit anyone should reach. */
const MAX_CATALOG_PAGES = 30

/**
 * The variants of the wholesale catalog, every page of it: priced ones and the
 * sample box. The sample box is flagged: it can be named on a line but never
 * added or priced. Null when the catalog could not be read, so the page says so
 * instead of treating every line as unavailable.
 */
export async function listAddableVariants(regionId: string): Promise<CatalogVariant[] | null> {
  if (!ID.test(regionId)) return null
  const headers = { ...(await getAuthHeaders()) }
  const variants: CatalogVariant[] = []

  try {
    for (let page = 0; page < MAX_CATALOG_PAGES; page++) {
      const { products, count } = await sdk.client.fetch<{
        products: HttpTypes.StoreProduct[]
        count: number
      }>("/store/products", {
        query: {
          region_id: regionId,
          limit: CATALOG_PAGE,
          offset: page * CATALOG_PAGE,
          fields: "id,title,metadata,*variants,*variants.calculated_price",
        },
        headers,
        ...pricedFetchOptions,
      })
      for (const product of products) {
        for (const variant of product.variants ?? []) {
          if (isSampleProduct(product) || variant.calculated_price) {
            variants.push({
              variant_id: variant.id,
              label: variantLabel(product.title, variant.title),
              sample: isSampleProduct(product),
            })
          }
        }
      }
      if ((page + 1) * CATALOG_PAGE >= count || products.length === 0) return variants
    }
    return variants
  } catch {
    return null
  }
}
