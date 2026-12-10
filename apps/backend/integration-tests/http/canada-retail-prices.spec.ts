import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, ProductStatus } from "@medusajs/framework/utils"
import { createProductsWorkflow, createShippingProfilesWorkflow } from "@medusajs/medusa/core-flows"
import releaseCanadaRetailPrices from "../../src/migration-scripts/release-2026-12-15-canada-retail-prices"

jest.setTimeout(120 * 1000)

type Price = { currency_code: string; amount: number; min_quantity?: number }

medusaIntegrationTestRunner({
  testSuite: ({ getContainer }) => {
    const query = () => getContainer().resolve(ContainerRegistrationKeys.QUERY)

    const createProducts = async () => {
      const container = getContainer()
      const { data: [existing] } = await query().graph({
        entity: "shipping_profile", fields: ["id"], filters: { type: "default" },
      })
      const profile = existing ?? (await createShippingProfilesWorkflow(container).run({
        input: { data: [{ name: "Default shipping profile", type: "default" }] },
      })).result[0]
      const product = (handle: string, sku: string, prices: Price[]) => ({
        handle,
        title: handle,
        status: ProductStatus.PUBLISHED,
        shipping_profile_id: profile.id,
        options: [{ title: "Format", values: ["Default"] }],
        variants: [{ title: "Default", sku, options: { Format: "Default" }, manage_inventory: false, prices }],
      })
      await createProductsWorkflow(container).run({
        input: {
          products: [
            product("ceremonial-tin", "GR-CM-T30", [
              { currency_code: "usd", amount: 38 }, { currency_code: "cad", amount: 52 },
            ]),
            // An admin already moved this one, so the release must leave it.
            product("ceremonial-refill", "GR-CM-R30", [
              { currency_code: "usd", amount: 28 }, { currency_code: "cad", amount: 37 },
            ]),
            product("ritual-set", "GR-SET-RP", [
              { currency_code: "usd", amount: 79 },
              { currency_code: "cad", amount: 109 },
              { currency_code: "cad", amount: 85, min_quantity: 10 },
            ]),
          ],
        },
      })
    }

    const readPrices = async () => {
      const { data } = await query().graph({
        entity: "product_variant",
        fields: ["sku", "price_set.prices.id", "price_set.prices.currency_code", "price_set.prices.amount", "price_set.prices.min_quantity"],
        filters: { sku: ["GR-CM-T30", "GR-CM-R30", "GR-SET-RP"] },
      })
      return Object.fromEntries(data.map((variant) => [
        variant.sku,
        (variant.price_set?.prices ?? [])
          .map((price) => [price!.id, price!.currency_code, Number(price!.amount), price!.min_quantity == null ? null : Number(price!.min_quantity)] as const)
          .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
      ]))
    }

    const summary = (prices: Awaited<ReturnType<typeof readPrices>>) => Object.fromEntries(
      Object.entries(prices).map(([sku, rows]: [string, ReadonlyArray<readonly [unknown, string, number, number | null]>]) => [sku, rows.map(([, currency, amount, min]) => `${currency}:${amount}:${min ?? ""}`).sort()]),
    )

    describe("release 2026-12-15 Canada retail prices", () => {
      it("lowers only CAD base prices still at the old price, and is idempotent", async () => {
        await createProducts()
        await releaseCanadaRetailPrices({ container: getContainer() })

        const after = await readPrices()
        expect(summary(after)).toEqual({
          "GR-CM-T30": ["cad:45:", "usd:38:"],
          "GR-CM-R30": ["cad:37:", "usd:28:"],
          "GR-SET-RP": ["cad:85:10", "cad:99:", "usd:79:"],
        })

        await releaseCanadaRetailPrices({ container: getContainer() })
        expect(await readPrices()).toEqual(after)
      })
    })
  },
})
