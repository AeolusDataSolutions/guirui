import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules, ProductStatus } from "@medusajs/framework/utils"
import {
  createProductsWorkflow,
  createPromotionsWorkflow,
  createShippingProfilesWorkflow,
  createAndLinkProductOptionsToProductWorkflow,
  createStockLocationsWorkflow,
  deleteProductVariantsWorkflow,
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"
import releaseRetailLineupV3 from "../../src/migration-scripts/release-2026-12-02-retail-lineup-v3"
import releaseWholesaleQuantityBreaks from "../../src/migration-scripts/release-2026-12-04-wholesale-quantity-breaks"
import updateRitualSetPrices from "../../src/migration-scripts/release-2026-12-05-ritual-set-prices"
import releaseRefillCartridges from "../../src/migration-scripts/release-2026-12-07-refill-cartridges"
import { setupWholesale } from "../../src/scripts/wholesale-setup"

jest.setTimeout(120 * 1000)

const legacyHandles = [
  "01-mist-matcha", "02-dew-matcha", "03-grove-matcha", "04-ridge-matcha",
  "05-summit-matcha", "06-ember-hojicha", "fanjingshan-flight",
  "whisk-and-bowl-set", "ritual-starter", "tin-and-refill",
]
const retail = {
  "ceremonial-matcha": { "GR-CM-T30": [38, 52], "GR-CM-S12": [30, 42], "GR-CM-R30": [28, 39] },
  "roasted-hojicha": { "GR-HJ-T30": [22, 30], "GR-HJ-S12": [18, 25], "GR-HJ-R30": [18, 25] },
  "ritual-preparation-set": { "GR-SET-RP": [79, 109] },
  "bamboo-whisk": { "GR-WHISK": [24, 33] },
}
const wholesale = {
  "mist-matcha-1kg": { sku: "GR-M01-1KG", base: [230, 320], list: [115, 160] },
  "dew-matcha-1kg": { sku: "GR-M02-1KG", base: [298, 420], list: [149, 210] },
  "grove-matcha-1kg": { sku: "GR-M03-1KG", base: [390, 550], list: [195, 275] },
  "ridge-matcha-1kg": { sku: "GR-M04-1KG", base: [478, 670], list: [239, 335] },
  "summit-matcha-1kg": { sku: "GR-M05-1KG", base: [598, 840], list: [299, 420] },
  "ember-hojicha-1kg": { sku: "GR-E07-1KG", base: [278, 390], list: [139, 195] },
}

medusaIntegrationTestRunner({
  testSuite: ({ getContainer }) => {
    const query = () => getContainer().resolve(ContainerRegistrationKeys.QUERY)
    let retailChannelId: string
    let wholesaleChannelId: string
    let priceListId: string
    let warehouseId: string
    let profileId: string
    let legacyProducts: { id: string; handle: string }[]

    beforeAll(async () => {
      const container = getContainer()
      const { data: [store] } = await query().graph({
        entity: "store", fields: ["default_sales_channel_id"],
      })
      retailChannelId = store.default_sales_channel_id!

      const { data: [existingProfile] } = await query().graph({
        entity: "shipping_profile", fields: ["id"], filters: { type: "default" },
      })
      const profile = existingProfile ?? (await createShippingProfilesWorkflow(container).run({
        input: { data: [{ name: "Default shipping profile", type: "default" }] },
      })).result[0]
      profileId = profile.id
      const { result: [warehouse] } = await createStockLocationsWorkflow(container).run({
        input: { locations: [{ name: "North America Warehouse" }] },
      })
      warehouseId = warehouse.id

      const { result } = await createProductsWorkflow(container).run({
        input: {
          products: legacyHandles.map((handle) => ({
            handle,
            title: handle,
            status: ProductStatus.PUBLISHED,
            shipping_profile_id: profileId,
            sales_channels: [{ id: retailChannelId }],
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
      legacyProducts = result.map(({ id, handle }) => ({ id, handle }))
      const legacyTinId = result[0].variants[0].id
      const rule = { attribute: "items.variant_id", operator: "in" as const, values: [legacyTinId] }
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
      const setup = await setupWholesale(container)
      wholesaleChannelId = setup.salesChannelId
      priceListId = setup.priceListId
    })

    const readCatalog = async () => {
      const { data } = await query().graph({
        entity: "product",
        fields: [
          "id", "handle", "status", "metadata", "categories.handle", "sales_channels.id", "shipping_profile.id",
          "variants.id", "variants.sku", "variants.thumbnail", "variants.inventory_items.inventory_item_id",
          "variants.price_set.id", "variants.price_set.prices.id", "variants.price_set.prices.currency_code",
          "variants.price_set.prices.amount", "variants.price_set.prices.price_list.id",
        ],
        filters: { handle: [...legacyHandles, ...Object.keys(retail), ...Object.keys(wholesale)] },
      })
      return new Map(data.map((product) => [product.handle, product]))
    }

    it("migrates the catalog, inventory, pricing and TRIO and preserves them on rerun", async () => {
      const args = { container: getContainer() }
      await releaseRetailLineupV3(args)
      const catalog = await readCatalog()
      expect(catalog.size).toBe(20)

      const expectedPrices = ([usd, cad]: number[]) => ({ usd, cad })
      const readPrices = (
        variant: NonNullable<NonNullable<ReturnType<typeof catalog.get>>["variants"]>[number] | undefined,
        listId?: string,
      ) => Object.fromEntries((variant?.price_set?.prices ?? [])
        .filter((price) => price && (price.price_list?.id ?? undefined) === listId)
        .map((price) => [price!.currency_code, Number(price!.amount)]))

      const categoryHandles = (handle: string) =>
        (catalog.get(handle)?.categories ?? []).map((category) => category?.handle).sort()
      expect(categoryHandles("ceremonial-matcha")).toEqual(["matcha"])
      expect(categoryHandles("roasted-hojicha")).toEqual(["hojicha"])
      expect(categoryHandles("ritual-preparation-set")).toEqual(["sets", "teaware"])
      expect(categoryHandles("bamboo-whisk")).toEqual(["teaware"])
      for (const [handle, prices] of Object.entries(retail)) {
        const product = catalog.get(handle)!
        expect(product.status).toBe("published")
        expect(product.sales_channels?.map((channel) => channel?.id)).toEqual([retailChannelId])
        expect(product.shipping_profile?.id).toBe(profileId)
        expect(product.variants).toHaveLength(Object.keys(prices).length)
        for (const [sku, amounts] of Object.entries(prices)) {
          const variant = product.variants?.find((entry) => entry?.sku === sku)
          expect(variant?.price_set?.prices).toHaveLength(2)
          expect(readPrices(variant)).toEqual(expectedPrices(amounts))
          expect(readPrices(variant, priceListId)).toEqual({})
        }
      }
      const imageLinks = async () => {
        const { data } = await query().graph({
          entity: "product", fields: ["handle", "images.url", "images.variants.sku"],
          filters: { handle: ["ceremonial-matcha", "roasted-hojicha"] },
        })
        return Object.fromEntries(data.map(({ handle, images }) => [handle, (images ?? []).map((image) => [
          image!.url!.split("/").pop(),
          ((image as { variants?: { sku: string }[] }).variants ?? []).map(({ sku }) => sku),
        ])]))
      }
      const linked = await imageLinks()
      for (const [handle, tin, sticks, refill] of [
        ["ceremonial-matcha", "GR-CM-T30", "GR-CM-S12", "GR-CM-R30"],
        ["roasted-hojicha", "GR-HJ-T30", "GR-HJ-S12", "GR-HJ-R30"],
      ]) {
        expect(linked[handle]).toHaveLength(2)
        const [, tinImageSkus] = linked[handle].find(([file]) => file === "guirui-tin-and-refill-cutout.webp")!
        expect([...(tinImageSkus as string[])].sort()).toEqual([tin, refill].sort())
        expect(linked[handle]).toContainEqual(["guirui-sticks-cutout.webp", [sticks]])
      }
      for (const handle of ["ceremonial-matcha", "roasted-hojicha"]) {
        const sticks = catalog.get(handle)!.variants!.find((variant) => variant?.sku?.endsWith("S12"))
        expect(sticks?.thumbnail).toMatch(/guirui-sticks-cutout\.webp$/)
      }
      // Query doesn't return price-list prices through price_set.prices, so read
      // the list's prices from the pricing module.
      const listPrices = await getContainer().resolve(Modules.PRICING).listPrices(
        { price_list_id: [priceListId] },
      )
      expect(listPrices).toHaveLength(12)
      const listPricesFor = (priceSetId?: string) => Object.fromEntries(listPrices
        .filter((price) => price.price_set_id === priceSetId)
        .map((price) => [price.currency_code, Number(price.amount)]))
      for (const [handle, expected] of Object.entries(wholesale)) {
        const product = catalog.get(handle)!
        expect(product.status).toBe("published")
        expect(product.sales_channels?.map((channel) => channel?.id)).toEqual([wholesaleChannelId])
        expect(product.shipping_profile?.id).toBe(profileId)
        expect(product.metadata?.label).toBe("For cafés")
        expect(categoryHandles(handle)).toEqual([handle === "ember-hojicha-1kg" ? "hojicha" : "matcha"])
        expect(product.variants).toHaveLength(1)
        const [variant] = product.variants!
        expect(variant?.sku).toBe(expected.sku)
        expect(readPrices(variant)).toEqual(expectedPrices(expected.base))
        expect(listPricesFor(variant?.price_set?.id)).toEqual(expectedPrices(expected.list))
      }
      for (const { id, handle } of legacyProducts) {
        expect(catalog.get(handle)).toMatchObject({ id, status: "draft" })
      }

      const inventoryItemIds = [...Object.keys(retail), ...Object.keys(wholesale)].flatMap(
        (handle) => catalog.get(handle)!.variants!.map((variant) => {
          expect(variant?.inventory_items).toHaveLength(1)
          return variant!.inventory_items![0]!.inventory_item_id!
        }),
      )
      expect(new Set(inventoryItemIds).size).toBe(14)
      const { data: levels } = await query().graph({
        entity: "inventory_level",
        fields: ["inventory_item_id", "stocked_quantity"],
        filters: { inventory_item_id: inventoryItemIds, location_id: warehouseId },
      })
      expect(levels).toHaveLength(14)
      expect(levels.every((level) => Number(level.stocked_quantity) === 1000)).toBe(true)

      const [trio] = await getContainer().resolve(Modules.PROMOTION).listPromotions({ code: "TRIO" }, {
        relations: ["application_method.buy_rules.values", "application_method.target_rules.values"],
      })
      expect(trio).toMatchObject({
        status: "active", is_automatic: true, type: "buyget",
        application_method: { value: 50, buy_rules_min_quantity: 2, apply_to_quantity: 1 },
      })
      const tinIds = [
        catalog.get("ceremonial-matcha")!.variants!.find((variant) => variant?.sku === "GR-CM-T30")!.id,
        catalog.get("roasted-hojicha")!.variants!.find((variant) => variant?.sku === "GR-HJ-T30")!.id,
      ].sort()
      for (const rules of [trio.application_method?.buy_rules, trio.application_method?.target_rules]) {
        expect(rules).toHaveLength(1)
        expect(rules![0].values.map(({ value }) => value).sort()).toEqual(tinIds)
      }

      await releaseRetailLineupV3(args)
      expect(await imageLinks()).toEqual(linked)
      const snapshot = (products: typeof catalog) => [...products.values()]
        .flatMap((product) => [
          `${product.id}:${product.status}`,
          ...(product.variants ?? []).flatMap((variant) => [
            variant?.id,
            ...(variant?.price_set?.prices ?? []).map((price) => price?.id),
          ]),
        ]).sort()
      expect(snapshot(await readCatalog())).toEqual(snapshot(catalog))
      const listPricesAfterRerun = await getContainer().resolve(Modules.PRICING).listPrices(
        { price_list_id: [priceListId] },
      )
      expect(listPricesAfterRerun.map((price) => price.id).sort())
        .toEqual(listPrices.map((price) => price.id).sort())

      // The quantity breaks build on these prices. Running either release again
      // must not add or change a price.
      const readLadder = async () => {
        const prices = await getContainer().resolve(Modules.PRICING).listPrices(
          { price_list_id: [priceListId] },
          { take: 100 },
        )
        return prices
          .map(({ price_set_id, currency_code, amount, min_quantity, max_quantity }) =>
            [price_set_id, currency_code, Number(amount), min_quantity, max_quantity].join(":"))
          .sort()
      }
      await releaseWholesaleQuantityBreaks(args)
      const ladder = await readLadder()
      expect(ladder).toHaveLength(36)
      const mistSet = catalog.get("mist-matcha-1kg")!.variants![0]!.price_set!.id
      expect(ladder.filter((price) => price.startsWith(`${mistSet}:usd`))).toEqual([
        `${mistSet}:usd:104:10:`,
        `${mistSet}:usd:109:5:9`,
        `${mistSet}:usd:115:1:4`,
      ])

      await releaseWholesaleQuantityBreaks(args)
      await releaseRetailLineupV3(args)
      expect(await readLadder()).toEqual(ladder)

      const ritualVariant = catalog.get("ritual-preparation-set")!.variants![0]!
      await updateProductVariantsWorkflow(args.container).run({
        input: {
          product_variants: [{
            id: ritualVariant.id,
            prices: [
              { currency_code: "usd", amount: 72 },
              { currency_code: "cad", amount: 99 },
              { currency_code: "cad", amount: 85, min_quantity: 10 },
            ],
          }],
        },
      })
      const readRitualPrices = () => args.container.resolve(Modules.PRICING).listPrices({
        price_set_id: [ritualVariant.price_set!.id],
      }, { order: { id: "ASC" } })
      const oldPriceIds = (await readRitualPrices()).map(({ id }) => id)
      await updateRitualSetPrices(args)
      const updatedRitualPrices = await readRitualPrices()
      expect(updatedRitualPrices).toHaveLength(3)
      expect(updatedRitualPrices.map(({ id }) => id)).toEqual(oldPriceIds)
      expect(updatedRitualPrices.map(({ currency_code, amount, min_quantity }) =>
        [currency_code, Number(amount), min_quantity == null ? null : Number(min_quantity)],
      )).toEqual(expect.arrayContaining([["usd", 79, null], ["cad", 109, null], ["cad", 85, 10]]))
      await updateRitualSetPrices(args)
      expect(await readRitualPrices()).toEqual(updatedRitualPrices)
    })

    it("adds the refills to teas launched with two formats and reprices Ceremonial Matcha", async () => {
      const args = { container: getContainer() }
      await releaseRetailLineupV3(args)
      // Put the teas back the way production has them: no refill format, and
      // Ceremonial Matcha at its launch prices.
      const { data: teas } = await query().graph({
        entity: "product",
        fields: ["id", "handle", "options.id", "options.values.id", "options.values.value", "variants.id", "variants.sku"],
        filters: { handle: ["ceremonial-matcha", "roasted-hojicha"] },
      })
      const refillIds = teas.flatMap(({ variants }) =>
        (variants ?? []).filter((variant) => variant?.sku?.endsWith("R30")).map((variant) => variant!.id))
      expect(refillIds).toHaveLength(2)
      await deleteProductVariantsWorkflow(args.container).run({ input: { ids: refillIds } })
      for (const { id, options } of teas) {
        const [format] = options!
        await createAndLinkProductOptionsToProductWorkflow(args.container).run({
          input: {
            product_id: id,
            update: [{
              product_option_id: format!.id,
              remove: format!.values!.filter((value) => value?.value === "30g Refill").map((value) => value!.id),
            }],
          },
        })
      }
      const launchPrices = { "GR-CM-T30": [32, 44], "GR-CM-S12": [26, 36] }
      const matchaVariants = teas.find(({ handle }) => handle === "ceremonial-matcha")!.variants!
      await updateProductVariantsWorkflow(args.container).run({
        input: {
          product_variants: Object.entries(launchPrices).map(([sku, [usd, cad]]) => ({
            id: matchaVariants.find((variant) => variant?.sku === sku)!.id,
            prices: [{ currency_code: "usd", amount: usd }, { currency_code: "cad", amount: cad }],
          })),
        },
      })

      await releaseRefillCartridges(args)
      const catalog = await readCatalog()
      const prices = (handle: string) => Object.fromEntries((catalog.get(handle)!.variants ?? []).map((variant) => [
        variant!.sku,
        Object.fromEntries((variant!.price_set?.prices ?? [])
          .filter((price) => !price?.price_list?.id)
          .map((price) => [price!.currency_code, Number(price!.amount)])),
      ]))
      for (const handle of ["ceremonial-matcha", "roasted-hojicha"] as const) {
        expect(prices(handle)).toEqual(Object.fromEntries(Object.entries(retail[handle])
          .map(([sku, [usd, cad]]) => [sku, { usd, cad }])))
        const refill = catalog.get(handle)!.variants!.find((variant) => variant?.sku?.endsWith("R30"))
        expect(refill?.inventory_items).toHaveLength(1)
        expect(refill?.thumbnail).toMatch(/guirui-tin-and-refill-cutout\.webp$/)
      }

      const snapshot = [...catalog.values()].flatMap((product) => (product.variants ?? []).flatMap((variant) => [
        variant?.id, ...(variant?.price_set?.prices ?? []).map((price) => `${price?.id}:${price?.amount}`),
      ])).sort()
      await releaseRefillCartridges(args)
      expect([...(await readCatalog()).values()].flatMap((product) => (product.variants ?? []).flatMap((variant) => [
        variant?.id, ...(variant?.price_set?.prices ?? []).map((price) => `${price?.id}:${price?.amount}`),
      ])).sort()).toEqual(snapshot)
    })
  },
})
