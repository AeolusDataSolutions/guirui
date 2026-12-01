import { existsSync } from "fs"
import path from "path"
import { SAMPLE_BOX } from "../wholesale-sample-box"
import { WHOLESALE_CATALOG } from "../wholesale-catalog"

const IMAGE_FOLDERS = ["storefront", "wholesale"].map((app) =>
  path.resolve(__dirname, "../../../..", app, "public"),
)

describe("SAMPLE_BOX", () => {
  it("is a single free box", () => {
    expect(SAMPLE_BOX.variants.map(({ sku, prices }) => [sku, prices])).toEqual([
      ["GR-SAMPLE-BOX", { usd: 0, cad: 0 }],
    ])
    expect(SAMPLE_BOX.variants[0].metadata).toMatchObject({ net_grams: 120, servings: 60 })
  })

  it("names and shows every wholesale tea", () => {
    for (const { title } of WHOLESALE_CATALOG) {
      expect(SAMPLE_BOX.description).toContain(title.replace(/ · 1 kg$/, ""))
    }
    expect(SAMPLE_BOX.images).toHaveLength(WHOLESALE_CATALOG.length + 1)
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
