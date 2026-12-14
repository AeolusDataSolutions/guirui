import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, ProductStatus } from "@medusajs/framework/utils"
import { createProductsWorkflow, createShippingProfilesWorkflow } from "@medusajs/medusa/core-flows"
import retireSticks from "../../src/migration-scripts/release-2026-12-14-retire-sticks"

type SubscriptionService = {
  createSubscriptions: (input: Record<string, unknown>) => Promise<unknown>
}

jest.setTimeout(120 * 1000)

const TIN_IMAGE = "http://localhost:8000/images/products/guirui-tin-and-refill-cutout.webp"
const STICKS_IMAGE = "http://localhost:8000/images/products/guirui-sticks-cutout.webp"
const TIN = "Refillable Tin + 30g Refill"
const STICKS = "12 Sticks"
const REFILL = "30g Refill"

medusaIntegrationTestRunner({
  testSuite: ({ getContainer }) => {
    const query = () => getContainer().resolve(ContainerRegistrationKeys.QUERY)

    const readTea = async () => {
      const { data: [product] } = await query().graph({
        entity: "product",
        fields: [
          "id", "metadata", "options.values.value", "images.url",
          "variants.id", "variants.sku", "variants.inventory_items.inventory_item_id",
        ],
        filters: { handle: "ceremonial-matcha" },
      })
      return product
    }

    const createTea = async () => {
      const container = getContainer()
      const { data: [existing] } = await query().graph({
        entity: "shipping_profile", fields: ["id"], filters: { type: "default" },
      })
      const profile = existing ?? (await createShippingProfilesWorkflow(container).run({
        input: { data: [{ name: "Default shipping profile", type: "default" }] },
      })).result[0]
      const variant = (title: string, sku: string) => ({
        title, sku, options: { Format: title }, manage_inventory: true,
        prices: [{ currency_code: "usd", amount: 30 }],
      })
      const { result: [product] } = await createProductsWorkflow(container).run({
        input: {
          products: [{
            handle: "ceremonial-matcha",
            title: "Ceremonial Matcha",
            status: ProductStatus.PUBLISHED,
            shipping_profile_id: profile.id,
            metadata: {
              kind: "matcha",
              contents: [`${TIN}: steel tin`, `${STICKS}: 12 single-serve sticks`],
            },
            images: [{ url: TIN_IMAGE }, { url: STICKS_IMAGE }],
            options: [{ title: "Format", values: [TIN, STICKS, REFILL] }],
            variants: [
              variant(TIN, "GR-CM-T30"),
              variant(STICKS, "GR-CM-S12"),
              variant(REFILL, "GR-CM-R30"),
            ],
          }],
        },
      })
      return product
    }

    const startSubscription = async (variantId: string, productId: string, status: string) => {
      // Typed locally: the module's generated container types aren't present in CI.
      const subscriptions = getContainer().resolve<SubscriptionService>("subscription")
      await subscriptions.createSubscriptions({
        reference: `SUB-${status}`,
        status,
        customer_id: "cus_1",
        product_id: productId,
        variant_id: variantId,
        frequency_interval: "week",
        frequency_value: 4,
        started_at: new Date(),
        product_snapshot: { sku: "GR-CM-S12" },
        shipping_address: { country_code: "us" },
      })
    }

    it("retires the sticks, keeps the tin and refill, and is safe to rerun", async () => {
      const container = getContainer()
      const { id: productId } = await createTea()
      const before = await readTea()
      const keptVariantIds = before.variants!
        .filter((variant) => variant?.sku !== "GR-CM-S12").map((variant) => variant!.id)
      const sticksInventoryItem = before.variants!
        .find((variant) => variant?.sku === "GR-CM-S12")!.inventory_items![0]!.inventory_item_id!

      // A cancelled subscription on the sticks doesn't hold the release back.
      await startSubscription(
        before.variants!.find((variant) => variant?.sku === "GR-CM-S12")!.id, productId, "cancelled",
      )

      await retireSticks({ container })
      const after = await readTea()
      expect(after.variants!.map((variant) => variant?.sku).sort()).toEqual(["GR-CM-R30", "GR-CM-T30"])
      expect(after.variants!.map((variant) => variant!.id).sort()).toEqual([...keptVariantIds].sort())
      expect(after.options!.flatMap((option) => option!.values!.map((value) => value!.value)).sort())
        .toEqual([REFILL, TIN].sort())
      expect(after.images!.map((image) => image!.url)).toEqual([TIN_IMAGE])
      expect(after.metadata).toEqual({ kind: "matcha", contents: [`${TIN}: steel tin`] })

      const { data: items } = await query().graph({
        entity: "inventory_item", fields: ["id"], filters: { id: [sticksInventoryItem] },
      })
      expect(items).toEqual([])

      await retireSticks({ container })
      expect(await readTea()).toEqual(after)
    })

    it("skips and changes nothing while a subscription that is not cancelled uses the sticks", async () => {
      const { id: productId } = await createTea()
      const before = await readTea()
      const sticks = before.variants!.find((variant) => variant?.sku === "GR-CM-S12")!
      await startSubscription(sticks.id, productId, "paused")

      await retireSticks({ container: getContainer() })
      expect(await readTea()).toEqual(before)
    })
  },
})
