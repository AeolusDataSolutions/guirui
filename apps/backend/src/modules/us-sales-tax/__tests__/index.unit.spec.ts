import provider from "../index"
import { UsSalesTaxProvider } from "../service"

describe("us-sales-tax module provider export", () => {
  it("exports the provider service the tax module loader registers", () => {
    expect(provider.services).toEqual([UsSalesTaxProvider])
  })

  it("registers under the identifier the tax region provider id is built from", () => {
    expect(UsSalesTaxProvider.identifier).toBe("us-sales-tax")
    // The tax module registers `tp_<identifier>_<id>`; medusa-config.ts uses id "main".
    expect(`tp_${UsSalesTaxProvider.identifier}_main`).toBe("tp_us-sales-tax_main")
  })
})
