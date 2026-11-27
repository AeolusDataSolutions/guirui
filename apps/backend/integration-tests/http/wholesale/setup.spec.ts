import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import { generatePublishableKey } from "../../utils/store"
import { setupWholesale } from "../../../src/scripts/wholesale-setup"

jest.setTimeout(120 * 1000)

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let retailChannelId: string
    let retailKeyId: string
    let first: Awaited<ReturnType<typeof setupWholesale>>

    const query = () =>
      getContainer().resolve(ContainerRegistrationKeys.QUERY)

    const wholesaleKeys = async (channelId: string) => {
      const { data } = await query().graph({
        entity: "api_key",
        fields: ["id", "type", "token", "sales_channels.id"],
        filters: { type: "publishable" },
      })
      return data.filter((key) =>
        (key.sales_channels ?? []).some((sc) => sc?.id === channelId),
      )
    }

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)

      await api.post(
        "/admin/stock-locations",
        { name: "North America Warehouse" },
        adminHeaders,
      )

      const salesChannelModule = container.resolve(Modules.SALES_CHANNEL)
      const retail = await salesChannelModule.createSalesChannels({
        name: "Default Sales Channel",
      })
      retailChannelId = retail.id
      const retailKey = await generatePublishableKey(container)
      retailKeyId = retailKey.id
      const link = container.resolve(ContainerRegistrationKeys.LINK)
      await link.create({
        [Modules.API_KEY]: { publishable_key_id: retailKey.id },
        [Modules.SALES_CHANNEL]: { sales_channel_id: retail.id },
      })

      first = await setupWholesale(container)
    })

    it("creates the channel, key, group and an empty price list once", async () => {
      expect([...first.created].sort()).toEqual([
        "channel",
        "group",
        "key",
        "price_list",
        "stock_location_link",
      ])

      const { data: channels } = await query().graph({
        entity: "sales_channel",
        fields: ["id", "name", "metadata", "stock_locations.name"],
        filters: { id: first.salesChannelId },
      })
      expect(channels[0]).toMatchObject({
        name: "Wholesale",
        metadata: { handle: "wholesale" },
      })
      expect(channels[0].stock_locations?.map((l) => l?.name)).toEqual([
        "North America Warehouse",
      ])

      const { data: groups } = await query().graph({
        entity: "customer_group",
        fields: ["id", "name", "metadata"],
        filters: { id: first.customerGroupId },
      })
      expect(groups[0]).toMatchObject({
        name: "Wholesale – approved",
        metadata: { handle: "wholesale-approved" },
      })

      const priceList = (
        await api.get(
          `/admin/price-lists/${first.priceListId}?fields=+rules,+prices.id`,
          adminHeaders,
        )
      ).data.price_list
      expect(priceList.status).toBe("active")
      expect(priceList.rules["customer.groups.id"]).toContain(
        first.customerGroupId,
      )
      expect(priceList.prices ?? []).toHaveLength(0)

      const keys = await wholesaleKeys(first.salesChannelId)
      expect(keys).toHaveLength(1)
      expect(keys[0].id).toEqual(first.publishableKeyId)
      expect(keys[0].sales_channels?.map((sc) => sc?.id)).toEqual([
        first.salesChannelId,
      ])
    })

    it("changes nothing on a second run", async () => {
      const again = await setupWholesale(getContainer())
      expect(again.created).toEqual([])
      expect(again).toMatchObject({
        salesChannelId: first.salesChannelId,
        publishableKeyId: first.publishableKeyId,
        customerGroupId: first.customerGroupId,
        priceListId: first.priceListId,
      })

      const { data: channels } = await query().graph({
        entity: "sales_channel",
        fields: ["id", "metadata"],
      })
      expect(
        channels.filter((c) => c.metadata?.handle === "wholesale"),
      ).toHaveLength(1)
      const { data: groups } = await query().graph({
        entity: "customer_group",
        fields: ["id", "metadata"],
      })
      expect(
        groups.filter((g) => g.metadata?.handle === "wholesale-approved"),
      ).toHaveLength(1)
      const { data: priceLists } = await query().graph({
        entity: "price_list",
        fields: ["id"],
      })
      expect(priceLists).toHaveLength(1)
      expect(await wholesaleKeys(first.salesChannelId)).toHaveLength(1)
    })

    it("leaves the retail sales channel and its key untouched", async () => {
      const { data: retail } = await query().graph({
        entity: "sales_channel",
        fields: ["id", "name", "metadata", "stock_locations.id"],
        filters: { id: retailChannelId },
      })
      expect(retail[0].name).toBe("Default Sales Channel")
      expect(retail[0].metadata?.handle).toBeUndefined()
      expect(retail[0].stock_locations).toHaveLength(0)

      const keys = await wholesaleKeys(retailChannelId)
      expect(keys.map((k) => k.id)).toEqual([retailKeyId])
      expect(keys[0].sales_channels?.map((sc) => sc?.id)).toEqual([
        retailChannelId,
      ])
    })

    it("sets the key token from WHOLESALE_PUBLISHABLE_KEY when it starts with pk_", async () => {
      const container = getContainer()
      // Unlink the wholesale key so the next run has to create a new one.
      await container.resolve(ContainerRegistrationKeys.LINK).dismiss({
        [Modules.API_KEY]: { publishable_key_id: first.publishableKeyId },
        [Modules.SALES_CHANNEL]: { sales_channel_id: first.salesChannelId },
      })

      process.env.WHOLESALE_PUBLISHABLE_KEY = "pk_test_wholesale"
      try {
        const rerun = await setupWholesale(container)
        expect(rerun.created).toEqual(["key"])
        const keys = await wholesaleKeys(first.salesChannelId)
        expect(keys).toHaveLength(1)
        expect(keys[0].id).toEqual(rerun.publishableKeyId)
        expect(keys[0].token).toBe("pk_test_wholesale")
      } finally {
        delete process.env.WHOLESALE_PUBLISHABLE_KEY
      }
    })
  },
})
