import type { MedusaContainer } from "@medusajs/framework/types"
import { addDays, todayIn } from "../../src/utils/standing-order/dates"
import { adminHeaders } from "./admin"
import { FakeStripe, installFakeStripe } from "./fake-stripe"
import { buildStandingOrderWorld, type StandingOrderWorld } from "./standing-order-world"
import { createApplicant, type Applicant } from "./wholesale-approval"

type Config = { headers: Record<string, string> }
type Answer = { status: number; data: any }

/** Today in Los Angeles, as the store routes see it, and dates from it. */
export const today = () => todayIn(new Date())
export const fromToday = (days: number) => addDays(today(), days)

/**
 * A standing order world for the store API: the approved buyer with a fake
 * Stripe customer, a second approved business, a business still pending, and a
 * sample box on the wholesale channel.
 */
export async function buildStoreWorld({ api, container }: { api: any; container: MedusaContainer }) {
  const s: StandingOrderWorld = await buildStandingOrderWorld({ api, adminHeaders, container })
  const stripe = new FakeStripe()
  await installFakeStripe(container, stripe, { regionId: s.w.regionId, customerId: s.buyer.customerId })

  const other: Applicant = await createApplicant({ api, world: s.w, email: "other-cafe@example.com" })
  await api.post(`/admin/companies/${other.companyId}/approve`, {}, adminHeaders)
  const pending: Applicant = await createApplicant({ api, world: s.w, email: "pending-cafe@example.com" })

  const profileId = (await api.get("/admin/shipping-profiles", adminHeaders)).data.shipping_profiles[0].id
  const { product } = (
    await api.post(
      "/admin/products",
      {
        title: "Sample box",
        handle: "sample-box",
        status: "published",
        metadata: { kind: "sample" },
        shipping_profile_id: profileId,
        sales_channels: [{ id: s.w.wholesale.channelId }],
        options: [{ title: "size", values: ["box"] }],
        variants: [
          {
            title: "Sample box",
            sku: "sample-box-sku",
            manage_inventory: false,
            options: { size: "box" },
            prices: [{ currency_code: "usd", amount: 0 }],
          },
        ],
      },
      adminHeaders,
    )
  ).data

  /** Calls the store API and returns the answer, whatever its status. */
  const call = async (
    method: "get" | "post",
    path: string,
    body: Record<string, unknown> = {},
    headers: Config = s.buyer.headers,
  ): Promise<Answer> => {
    const url = `/store/standing-orders${path}`
    const request = method === "get" ? api.get(url, headers) : api.post(url, body, headers)
    return request.catch((error: { response: Answer }) => error.response)
  }

  return {
    s,
    stripe,
    other,
    pending,
    sampleVariantId: product.variants[0].id as string,
    call,
    get: (path: string, headers?: Config) => call("get", path, {}, headers),
    post: (path: string, body?: Record<string, unknown>, headers?: Config) => call("post", path, body, headers),
  }
}

export type StoreWorld = Awaited<ReturnType<typeof buildStoreWorld>>
