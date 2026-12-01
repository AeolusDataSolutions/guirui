import { firstSentence, toRange } from "../wholesale-range"

describe("firstSentence", () => {
  it("keeps the first sentence of the first paragraph", () => {
    expect(firstSentence("Deep umami, 5.5 µm. First harvest.\n\nGrown on the farm.")).toBe(
      "Deep umami, 5.5 µm.",
    )
  })

  it("keeps a paragraph that has no full stop", () => {
    expect(firstSentence("Deep umami\nSecond line.")).toBe("Deep umami")
  })

  it.each([null, undefined, "", "  \n "])("is null for %j", (value) => {
    expect(firstSentence(value)).toBeNull()
  })
})

describe("toRange", () => {
  it("returns only the public fields, ordered by title", () => {
    const products = [
      { title: "02 Dew", handle: "dew", metadata: { cost: 1 }, variants: [{ sku: "X" }] },
      {
        title: "01 Mist",
        handle: "mist",
        subtitle: " Baking ",
        description: "Bright. Robust.",
        thumbnail: "https://example.com/mist.webp",
      },
    ]

    expect(toRange(products)).toEqual([
      {
        title: "01 Mist",
        handle: "mist",
        use: "Baking",
        summary: "Bright.",
        image: "https://example.com/mist.webp",
      },
      { title: "02 Dew", handle: "dew", use: null, summary: null, image: null },
    ])
  })

  it("leaves out free samples", () => {
    expect(
      toRange([{ title: "Free samples", handle: "samples", metadata: { kind: "sample" } }]),
    ).toEqual([])
  })

  it("leaves out products without a title or handle", () => {
    expect(toRange([{ title: "Mist" }, { handle: "dew" }])).toEqual([])
  })
})
