import type { MedusaContainer } from "@medusajs/framework/types"
import releaseWholesaleFreeShipping from "../../src/migration-scripts/release-2026-12-05-wholesale-free-shipping"
import releaseWholesaleShippingPolicy from "../../src/migration-scripts/release-2026-12-09-wholesale-shipping-policy"

/**
 * Gives the world's flat shipping option the prices of the live standard
 * option: US$5 / C$7, free at an item total of US$60 / C$80. With
 * `afterFreeShippingRelease` it then runs release 2026-12-05 too, which leaves
 * the channel-wide free price the policy release has to replace.
 */
export async function useLiveShippingPrices({
  api,
  adminHeaders,
  container,
  shippingOptionId,
  afterFreeShippingRelease = false,
}: {
  api: any
  adminHeaders: any
  container: MedusaContainer
  shippingOptionId: string
  afterFreeShippingRelease?: boolean
}) {
  const option = (
    await api.get(`/admin/shipping-options/${shippingOptionId}?fields=*prices`, adminHeaders)
  ).data.shipping_option
  await api.post(
    `/admin/shipping-options/${option.id}`,
    {
      prices: [
        ...option.prices.map(({ id }) => ({ id, amount: 5, currency_code: "usd" })),
        { currency_code: "cad", amount: 7 },
        {
          currency_code: "usd",
          amount: 0,
          rules: [{ attribute: "item_total", operator: "gte", value: 60 }],
        },
        {
          currency_code: "cad",
          amount: 0,
          rules: [{ attribute: "item_total", operator: "gte", value: 80 }],
        },
      ],
    },
    adminHeaders,
  )
  if (afterFreeShippingRelease) {
    await releaseWholesaleFreeShipping({ container })
  }
}

export const applyShippingPolicy = (container: MedusaContainer) =>
  releaseWholesaleShippingPolicy({ container })
