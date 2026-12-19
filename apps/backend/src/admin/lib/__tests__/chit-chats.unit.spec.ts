import {
  clampQuantity,
  defaultQuantities,
  errorText,
  findRate,
  formatCad,
  hasErrors,
  selectedItems,
  toParcel,
  totalWeightGrams,
  validateQuoteForm,
  type ChitChatsItem,
  type ParcelForm,
} from "../chit-chats"

const items: ChitChatsItem[] = [
  { id: "a", title: "Matcha", sku: "M1", quantity: 3, weight_g: 120 },
  { id: "b", title: "Whisk", sku: "W1", quantity: 2, weight_g: null },
  { id: "c", title: "Bowl", sku: null, quantity: 1, weight_g: 400 },
]

const form: ParcelForm = {
  package_type: "parcel",
  weight_g: "500",
  length_cm: "20",
  width_cm: "15",
  height_cm: "10",
}

describe("formatCad", () => {
  it.each([
    ["13.59", "CA$13.59"],
    ["13.5", "CA$13.50"],
    [7, "CA$7.00"],
    [null, "-"],
    [undefined, "-"],
    ["", "-"],
    ["abc", "-"],
  ])("formats %s", (input, expected) => {
    expect(formatCad(input)).toBe(expected)
  })
})

describe("totalWeightGrams", () => {
  it("sums weight times quantity and skips unknown weights", () => {
    expect(totalWeightGrams(items, { a: 2, b: 5, c: 1 })).toBe(640)
  })

  it("treats missing quantities as zero", () => {
    expect(totalWeightGrams(items, {})).toBe(0)
  })
})

describe("quantities", () => {
  it("defaults to everything remaining", () => {
    expect(defaultQuantities(items)).toEqual({ a: 3, b: 2, c: 1 })
  })

  it("keeps only items above zero", () => {
    expect(selectedItems(items, { a: 0, b: 2, c: 1 })).toEqual([
      { id: "b", quantity: 2 },
      { id: "c", quantity: 1 },
    ])
  })

  it.each([
    ["2", 3, 2],
    ["9", 3, 3],
    ["-1", 3, 0],
    ["", 3, 0],
    ["abc", 3, 0],
    ["1.9", 3, 1],
  ])("clamps %s to %s", (value, max, expected) => {
    expect(clampQuantity(value, max)).toBe(expected)
  })
})

describe("validateQuoteForm", () => {
  it("accepts a complete form", () => {
    expect(hasErrors(validateQuoteForm([{ id: "a", quantity: 1 }], form))).toBe(false)
  })

  it("requires an item", () => {
    expect(validateQuoteForm([], form).items).toBeDefined()
  })

  it("requires weight and every dimension above zero", () => {
    const errors = validateQuoteForm([{ id: "a", quantity: 1 }], {
      ...form,
      weight_g: "0",
      length_cm: "",
      width_cm: "-2",
      height_cm: "x",
    })
    expect(Object.keys(errors).sort()).toEqual([
      "height_cm",
      "length_cm",
      "weight_g",
      "width_cm",
    ])
  })
})

describe("toParcel", () => {
  it("converts text to numbers and rounds grams", () => {
    expect(toParcel({ ...form, weight_g: "499.6", length_cm: "20.5" })).toEqual({
      package_type: "parcel",
      weight_g: 500,
      length_cm: 20.5,
      width_cm: 15,
      height_cm: 10,
    })
  })
})

describe("findRate and errorText", () => {
  it("finds a rate by postage type", () => {
    const rate = {
      postage_type: "chit_chats_select",
      description: "Select",
      delivery_time: "3 to 5 days",
      tracking: "full",
      amount_cad: "9.00",
      tariff_cad: null,
    }
    expect(findRate([rate], "chit_chats_select")).toBe(rate)
    expect(findRate([rate], "other")).toBeUndefined()
  })

  it("uses the server message or a fallback", () => {
    expect(errorText(new Error("Rate changed"))).toBe("Rate changed")
    expect(errorText(new Error(" "))).toMatch(/try again/)
    expect(errorText("boom")).toMatch(/try again/)
  })
})
