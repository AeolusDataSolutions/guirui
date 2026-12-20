import { existsSync } from "fs"
import path from "path"
import { SAMPLE_BOX } from "../wholesale-sample-box"
import { WHOLESALE_CATALOG } from "../wholesale-catalog"

const IMAGE_FOLDERS = ["storefront", "wholesale"].map((app) =>
  path.resolve(__dirname, "../../../..", app, "public"),
)

describe("SAMPLE_BOX", () => {
  it("is a normal priced wholesale box", () => {
    expect(SAMPLE_BOX.title).toBe("Sample box")
    expect(SAMPLE_BOX.metadata).not.toHaveProperty("kind")
    expect(SAMPLE_BOX.description).not.toMatch(/free/i)
    expect(SAMPLE_BOX.variants.map(({ sku, prices }) => [sku, prices])).toEqual([
      ["GR-SAMPLE-BOX", { usd: 59, cad: 83 }],
    ])
    expect(SAMPLE_BOX.wholesalePrices).toEqual({ usd: 59, cad: 83 })
    expect(SAMPLE_BOX.variants[0].metadata).toMatchObject({ net_grams: 120, servings: 60 })
  })

  it("names every wholesale tea and shows only the combined photo", () => {
    for (const { title } of WHOLESALE_CATALOG) {
      expect(SAMPLE_BOX.description).toContain(title.replace(/ · 1 kg$/, ""))
    }
    expect(SAMPLE_BOX.images).toHaveLength(1)
    expect(SAMPLE_BOX.thumbnail).toBe(SAMPLE_BOX.images[0])
  })

  it("uses images that both sites bundle", () => {
    for (const url of SAMPLE_BOX.images) {
      for (const folder of IMAGE_FOLDERS) {
        const file = path.join(folder, new URL(url).pathname)
        expect([file, existsSync(file)]).toEqual([file, true])
      }
    }
  })
})
