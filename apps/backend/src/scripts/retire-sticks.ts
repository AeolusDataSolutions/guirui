export const TEA_HANDLES = ["ceremonial-matcha", "roasted-hojicha"]
export const STICKS_SKUS = ["GR-CM-S12", "GR-HJ-S12"]
export const STICKS_OPTION_VALUE = "12 Sticks"
export const STICKS_CONTENT_PREFIX = "12 Sticks:"
export const STICKS_IMAGE_FILE = "guirui-sticks-cutout.webp"

type Nullable<T> = T | null | undefined

export type ProductWithSticks = {
  id: string
  handle: string
  metadata?: Nullable<Record<string, unknown>>
  options?: Nullable<
    Nullable<{
      id: string
      title: string
      values?: Nullable<Nullable<{ id: string; value: string }>[]>
    }>[]
  >
  variants?: Nullable<Nullable<{ id: string; sku?: Nullable<string> }>[]>
  images?: Nullable<Nullable<{ id: string; url: string; rank?: Nullable<number> }>[]>
}

export type SubscriptionRef = {
  id: string
  status?: Nullable<string>
  variant_id?: Nullable<string>
}

export type StickRetirementPlan = {
  productId: string
  handle: string
  variantIds: string[]
  optionId?: string
  optionValueIds: string[]
  /** Images to keep; undefined when there is no sticks image to drop. */
  keepImages?: { id: string; url: string; rank?: number }[]
  /** New metadata.contents; undefined when it has no sticks line. */
  contents?: string[]
}

/** What to remove from each tea that still carries the 12 Sticks format. Empty once retired. */
export function planStickRetirement(products: ProductWithSticks[]): StickRetirementPlan[] {
  return products.flatMap((product) => {
    const variantIds = (product.variants ?? [])
      .filter((variant) => variant?.sku && STICKS_SKUS.includes(variant.sku))
      .map((variant) => variant!.id)
    const option = product.options?.find((candidate) =>
      candidate?.values?.some((value) => value?.value === STICKS_OPTION_VALUE))
    const optionValueIds = (option?.values ?? [])
      .filter((value) => value?.value === STICKS_OPTION_VALUE)
      .map((value) => value!.id)
    const images = (product.images ?? []).filter((image): image is NonNullable<typeof image> => Boolean(image))
    const keep = images.filter((image) => !image.url.endsWith(`/${STICKS_IMAGE_FILE}`))
    const contents = Array.isArray(product.metadata?.contents)
      ? product.metadata.contents.filter((item): item is string => typeof item === "string")
      : []
    const keptContents = contents.filter((item) => !item.startsWith(STICKS_CONTENT_PREFIX))

    const plan: StickRetirementPlan = {
      productId: product.id,
      handle: product.handle,
      variantIds,
      optionId: option?.id,
      optionValueIds,
      keepImages: keep.length < images.length
        ? keep.map(({ id, url, rank }) => ({ id, url, ...(rank == null ? {} : { rank }) }))
        : undefined,
      contents: keptContents.length < contents.length ? keptContents : undefined,
    }
    const hasWork = variantIds.length > 0 || optionValueIds.length > 0 ||
      plan.keepImages !== undefined || plan.contents !== undefined
    return hasWork ? [plan] : []
  })
}

/**
 * Subscriptions that still bill (anything not fully cancelled, so active, paused,
 * past due, or cancelling at the end of a period) on a variant about to go.
 */
export function blockingSubscriptions(
  subscriptions: SubscriptionRef[],
  variantIds: string[],
): SubscriptionRef[] {
  const ids = new Set(variantIds)
  return subscriptions.filter((subscription) =>
    Boolean(subscription.variant_id && ids.has(subscription.variant_id)) &&
    subscription.status !== "cancelled")
}
