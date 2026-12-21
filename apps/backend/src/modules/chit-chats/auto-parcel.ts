import type { Parcel } from "./types"

/** Weight of the outer shipping box, added to the products inside it. */
export const OUTER_BOX_WEIGHT_G = 100

type Measures = {
  weight_g: number | null
  length_cm: number | null
  width_cm: number | null
  height_cm: number | null
}

/** One unfulfilled order line with the packed size of one unit. */
export type AutoParcelItem = {
  title: string
  quantity: number
  variant: Measures
  /** Used for any measure the variant leaves empty. */
  product: Measures
}

export type AutoParcelResult =
  | { ok: true; parcel: Parcel }
  | { ok: false; error: string }

const MEASURES = [
  ["weight_g", "weight"],
  ["length_cm", "length"],
  ["width_cm", "width"],
  ["height_cm", "height"],
] as const

const positive = (value: number | null | undefined): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0

type Resolved = { weight_g: number; length_cm: number; width_cm: number; height_cm: number }

function resolve(item: AutoParcelItem): Resolved | string {
  const missing: string[] = []
  const values: Partial<Resolved> = {}
  for (const [key, label] of MEASURES) {
    const value = positive(item.variant[key]) ? item.variant[key] : item.product[key]
    if (positive(value)) {
      values[key] = value
    } else {
      missing.push(label)
    }
  }
  return missing.length > 0
    ? `${item.title} has no ${missing.join(", ")} set on the variant or the product.`
    : (values as Resolved)
}

/**
 * The parcel for an order's unfulfilled items, from the products' own sizes:
 * weight is the sum plus the outer box; length and width are the largest
 * item's; height is every unit stacked. No guessing: an item with a missing
 * measure is an error that names the product.
 */
export function buildAutoParcel(items: readonly AutoParcelItem[]): AutoParcelResult {
  if (items.length === 0) {
    return { ok: false, error: "There are no items to pack." }
  }
  let weight = OUTER_BOX_WEIGHT_G
  let length = 0
  let width = 0
  let height = 0
  for (const item of items) {
    const resolved = resolve(item)
    if (typeof resolved === "string") {
      return { ok: false, error: resolved }
    }
    weight += resolved.weight_g * item.quantity
    length = Math.max(length, resolved.length_cm)
    width = Math.max(width, resolved.width_cm)
    height += resolved.height_cm * item.quantity
  }
  return {
    ok: true,
    parcel: {
      package_type: "parcel",
      weight_g: weight,
      length_cm: length,
      width_cm: width,
      height_cm: height,
    },
  }
}
