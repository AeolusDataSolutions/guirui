import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules, ProductStatus } from "@medusajs/framework/utils"
import {
  createProductsWorkflow,
  createPromotionsWorkflow,
  createShippingProfilesWorkflow,
  createStockLocationsWorkflow,
  updatePriceListPricesWorkflow,
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"
import releaseRetailLineupV3 from "../../src/migration-scripts/release-2026-12-02-retail-lineup-v3"
import releaseWholesaleQuantityBreaks from "../../src/migration-scripts/release-2026-12-04-wholesale-quantity-breaks"
import releaseEmberWholesalePrice from "../../src/migration-scripts/release-2026-12-08-ember-wholesale-price"
import { EMBER_SKU } from "../../src/scripts/ember-reprice"
import { setupWholesale } from "../../src/scripts/wholesale-setup"

jest.setTimeout(120 * 1000)

const legacyHandles = [
  "01-mist-matcha", "02-dew-matcha", "03-grove-matcha", "04-ridge-matcha",
  "05-summit-matcha", "06-ember-hojicha", "fanjingshan-flight",
  "whisk-and-bowl-set", "ritual-starter", "tin-and-refill",
]

medusaIntegrationTestRunner({
  testSuite: ({ getContainer }) => {
    const query = () => getContainer().resolve(ContainerRegistrationKeys.QUERY)
    let priceListId: string

    beforeAll(async () => {
      const container = getContainer()
      const { data: [store] } = await query().graph({
        entity: "store", fields: ["default_sales_channel_id"],
      })
      const { data: [existingProfile] } = await query().graph({
        entity: "shipping_profile", fields: ["id"], filters: { type: "default" },
      })
      const profile = existingProfile ?? (await createShippingProfilesWorkflow(container).run({
        input: { data: [{ name: "Default shipping profile", type: "default" }] },
      })).result[0]
      await createStockLocationsWorkflow(container).run({
        input: { locations: [{ name: "North America Warehouse" }] },
      })
      const { result: products } = await createProductsWorkflow(container).run({
        input: {
          products: legacyHandles.map((handle) => ({
            handle,
            title: handle,
            status: ProductStatus.PUBLISHED,
            shipping_profile_id: profile.id,
            sales_channels: [{ id: store.default_sales_channel_id! }],
            options: [{ title: "Format", values: ["30g Tin"] }],
            variants: [{
              title: "30g Tin",
              options: { Format: "30g Tin" },
              manage_inventory: false,
              prices: [{ currency_code: "usd", amount: 30 }],
            }],
          })),
        },
      })
      const rule = {
        attribute: "items.variant_id",
        operator: "in" as const,
        values: [products[0].variants[0].id],
      }
      await createPromotionsWorkflow(container).run({
        input: {
          promotionsData: [{
            code: "TRIO",
            type: "buyget",
            status: "active",
            is_automatic: true,
            application_method: {
              type: "percentage", target_type: "items", allocation: "each", value: 50,
              max_quantity: 1, buy_rules_min_quantity: 2, apply_to_quantity: 1,
              buy_rules: [rule], target_rules: [rule],
            },
          }],
        },
      })

      await container.resolve(Modules.PRODUCT).createProductCategories(
        ["matcha", "hojicha", "teaware", "sets"].map((handle) => ({ name: handle, handle, is_active: true })),
      )
      priceListId = (await setupWholesale(container)).priceListId
    })

    const readEmber = async () => {
      const { data: [variant] } = await query().graph({
        entity: "product_variant",
        fields: ["id", "price_set.id"],
        filters: { sku: EMBER_SKU },
      })
      const prices = await getContainer().resolve(Modules.PRICING).listPrices(
        { price_set_id: [variant.price_set!.id] },
        { relations: ["price_list", "price_rules"], take: null },
      )
      const summarize = (rows: typeof prices) => rows
        .map(({ id, currency_code, amount, min_quantity, max_quantity }) =>
          [id, currency_code, Number(amount), min_quantity ?? "", max_quantity ?? ""].join(":"))
        .sort()
      return {
        variantId: variant.id,
        list: prices.filter(({ price_list }) => price_list?.id === priceListId),
        base: prices.filter(({ price_list }) => !price_list?.id),
        listSummary: summarize(prices.filter(({ price_list }) => price_list?.id === priceListId)),
        baseSummary: summarize(prices.filter(({ price_list }) => !price_list?.id)),
      }
    }

    const ladder = (ember: Awaited<ReturnType<typeof readEmber>>) =>
      Object.fromEntries(ember.list.map(({ currency_code, amount, min_quantity }) =>
        [`${currency_code}:${min_quantity ?? 1}`, Number(amount)]))

    it("reprices Ember, leaves hand-edited rows alone and is idempotent", async () => {
      const args = { container: getContainer() }
      await releaseRetailLineupV3(args)
      await releaseWholesaleQuantityBreaks(args)

      // Put Ember back to the prices existing databases hold.
      const fresh = await readEmber()
      const oldLadder: Record<string, number> = {
        "usd:1": 115, "usd:5": 109, "usd:10": 104,
        "cad:1": 160, "cad:5": 152, "cad:10": 144,
      }
      await updatePriceListPricesWorkflow(args.container).run({
        input: {
          data: [{
            id: priceListId,
            prices: fresh.list.map(({ id, currency_code, min_quantity, max_quantity }) => ({
              id,
              variant_id: fresh.variantId,
              currency_code,
              amount: oldLadder[`${currency_code}:${min_quantity ?? 1}`],
              min_quantity: min_quantity == null ? undefined : Number(min_quantity),
              max_quantity: max_quantity == null ? undefined : Number(max_quantity),
            })),
          }],
        },
      })
      const oldBase: Record<string, number> = { usd: 230, cad: 320 }
      await updateProductVariantsWorkflow(args.container).run({
        input: {
          product_variants: [{
            id: fresh.variantId,
            prices: fresh.base.map(({ id, currency_code, min_quantity, max_quantity }) => ({
              id,
              currency_code,
              amount: oldBase[currency_code!],
              min_quantity: min_quantity == null ? undefined : Number(min_quantity),
              max_quantity: max_quantity == null ? undefined : Number(max_quantity),
            })),
          }],
        },
      })
      const handEdited = fresh.list.find(
        ({ currency_code, min_quantity }) => currency_code === "usd" && min_quantity === 10,
      )!
      await updatePriceListPricesWorkflow(args.container).run({
        input: {
          data: [{
            id: priceListId,
            prices: [{
              id: handEdited.id,
              variant_id: fresh.variantId,
              currency_code: "usd",
              amount: 100,
              min_quantity: 10,
            }],
          }],
        },
      })

      const before = await readEmber()
      expect(ladder(before)).toEqual({ ...oldLadder, "usd:10": 100 })
      expect(before.base.map(({ currency_code, amount }) => [currency_code, Number(amount)]).sort())
        .toEqual([["cad", 320], ["usd", 230]])

      await releaseEmberWholesalePrice(args)
      const after = await readEmber()
      expect(ladder(after)).toEqual({
        "usd:1": 139, "usd:5": 132, "usd:10": 100,
        "cad:1": 195, "cad:5": 185, "cad:10": 176,
      })
      expect(after.base.map(({ currency_code, amount }) => [currency_code, Number(amount)]).sort())
        .toEqual([["cad", 390], ["usd", 278]])

      await releaseEmberWholesalePrice(args)
      const again = await readEmber()
      expect(again.listSummary).toEqual(after.listSummary)
      expect(again.baseSummary).toEqual(after.baseSummary)
    })
  },
})
