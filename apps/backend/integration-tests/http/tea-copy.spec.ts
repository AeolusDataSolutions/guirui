import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, ProductStatus } from "@medusajs/framework/utils"
import { createProductsWorkflow, updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import releaseTeaCopy from "../../src/migration-scripts/release-2026-12-03-tea-copy"

jest.setTimeout(120 * 1000)

const PREVIOUS =
  "Slow-roasted green tea with a toasty, caramel-sweet finish. Try it in an evening latte."

medusaIntegrationTestRunner({
  testSuite: ({ getContainer }) => {
    it("updates the hojicha copy and keeps text edited in the admin", async () => {
      const container = getContainer()
      const args = { container }
      const read = async () => {
        const { data: [product] } = await container
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({
            entity: "product",
            fields: ["description", "variants.sku", "variants.metadata"],
            filters: { handle: "roasted-hojicha" },
          })
        return {
          description: product?.description,
          metadata: Object.fromEntries(
            (product?.variants ?? []).map((variant) => [variant?.sku, variant?.metadata]),
          ),
        }
      }

      await releaseTeaCopy(args)
      expect(await read()).toEqual({ description: undefined, metadata: {} })

      const { result: [product] } = await createProductsWorkflow(container).run({
        input: {
          products: [{
            handle: "roasted-hojicha",
            title: "Roasted Hojicha",
            description: PREVIOUS,
            status: ProductStatus.PUBLISHED,
            options: [{ title: "Format", values: ["30g Refillable Tin", "30g Refill"] }],
            variants: [
              {
                title: "30g Refillable Tin", sku: "GR-HJ-T30", options: { Format: "30g Refillable Tin" },
                metadata: { net_grams: 30, format: "tin" },
              },
              {
                title: "30g Refill", sku: "GR-HJ-R30", options: { Format: "30g Refill" },
                metadata: { net_grams: 30, packaging: "Edited in the admin." },
              },
            ],
          }],
        },
      })

      await releaseTeaCopy(args)
      const updated = await read()
      expect(updated.description).toBe("Slow-roasted green tea with a toasty, caramel-sweet finish.")
      expect(updated.metadata["GR-HJ-T30"]).toEqual({
        net_grams: 30, format: "tin", packaging: expect.stringContaining("stainless steel"),
      })
      expect(updated.metadata["GR-HJ-R30"]).toEqual({
        net_grams: 30, packaging: "Edited in the admin.",
      })

      await updateProductsWorkflow(container).run({
        input: { products: [{ id: product.id, description: "Edited in the admin." }] },
      })
      await releaseTeaCopy(args)
      expect(await read()).toEqual({ ...updated, description: "Edited in the admin." })
    })
  },
})
