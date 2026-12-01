import { isSampleProduct, sampleProblem } from "../wholesale-samples"

const box = { variant_id: "box", quantity: 1 }

describe("isSampleProduct", () => {
  it("goes by the product's kind", () => {
    expect(isSampleProduct({ metadata: { kind: "sample" } })).toBe(true)
    for (const product of [{ metadata: { kind: "matcha" } }, { metadata: null }, {}, null, undefined]) {
      expect(isSampleProduct(product)).toBe(false)
    }
  })
})

describe("sampleProblem", () => {
  it("allows one box", () => {
    expect(sampleProblem([box], new Set())).toBeNull()
    expect(sampleProblem([], new Set(["box"]))).toBeNull()
  })

  it("refuses a second box, on one line or two", () => {
    const message = "The free sample box is limited to one per business."
    expect(sampleProblem([{ ...box, quantity: 2 }], new Set())).toBe(message)
    expect(sampleProblem([box, box], new Set())).toBe(message)
  })

  it("refuses a business that already ordered one", () => {
    expect(sampleProblem([box], new Set(["box"]))).toBe(
      "Your business has already ordered its free sample box.",
    )
  })
})
