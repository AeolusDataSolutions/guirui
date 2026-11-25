import { MedusaError } from "@medusajs/framework/utils"
import { encodeStripeForm } from "../form-encode"

describe("encodeStripeForm", () => {
  it("encodes flat params in insertion order", () => {
    expect(encodeStripeForm({ a: "1", b: 2, c: true })).toBe("a=1&b=2&c=true")
  })

  it("encodes nested objects with bracket notation", () => {
    expect(encodeStripeForm({ a: { b: { c: "x" } } })).toBe("a[b][c]=x")
  })

  it("indexes arrays", () => {
    expect(encodeStripeForm({ expand: ["line_items", "tax_breakdown"] })).toBe(
      "expand[0]=line_items&expand[1]=tax_breakdown"
    )
  })

  it("encodes arrays of objects", () => {
    expect(
      encodeStripeForm({
        line_items: [{ amount: 1499, quantity: 1 }, { amount: 300 }],
      })
    ).toBe(
      "line_items[0][amount]=1499&line_items[0][quantity]=1&line_items[1][amount]=300"
    )
  })

  it("skips null and undefined values at every depth", () => {
    expect(
      encodeStripeForm({
        a: null,
        b: undefined,
        c: "x",
        d: { e: null, f: undefined },
        g: [undefined, "y"],
      })
    ).toBe("c=x&g[1]=y")
  })

  it("keeps zero, false and empty string", () => {
    expect(encodeStripeForm({ a: 0, b: false, c: "" })).toBe("a=0&b=false&c=")
  })

  it("URL-encodes values with special characters", () => {
    expect(encodeStripeForm({ a: "a b&c=d/e+f" })).toBe("a=a%20b%26c%3Dd%2Fe%2Bf")
    expect(encodeStripeForm({ city: "Montreal é" })).toBe("city=Montreal%20%C3%A9")
  })

  it("URL-encodes key segments but keeps the brackets literal", () => {
    expect(encodeStripeForm({ "a b": { "c&d": "x" } })).toBe("a%20b[c%26d]=x")
  })

  it("returns an empty string for empty or missing input", () => {
    expect(encodeStripeForm({})).toBe("")
    expect(encodeStripeForm(undefined)).toBe("")
    expect(encodeStripeForm(null)).toBe("")
  })

  it("throws a MedusaError for values it cannot encode", () => {
    expect(() => encodeStripeForm({ a: () => 1 })).toThrow(MedusaError)
    expect(() => encodeStripeForm({ a: Number.NaN })).toThrow(MedusaError)
    expect(() => encodeStripeForm("loose string")).toThrow(MedusaError)
  })

  it("does not mutate its input", () => {
    const input = { a: { b: ["x", { c: 1 }] } }
    const snapshot = JSON.parse(JSON.stringify(input))
    encodeStripeForm(input)
    expect(input).toEqual(snapshot)
  })
})
