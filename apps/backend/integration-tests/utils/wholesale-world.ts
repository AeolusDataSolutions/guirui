import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { setupWholesale } from "../../src/scripts/wholesale-setup"
import { generatePublishableKey, generateStoreHeaders } from "./store"

/** Axios request config as used by the integration test api client. */
type RequestConfig = { headers: Record<string, string> }

export const WHOLESALE_PRICE = 73.17
export const RETAIL_PRICE = 100
export const DEFAULT_BUYER_EMAIL = "buyer@example.com"

export type WholesaleWorld = {
  regionId: string
  retail: { channelId: string; headers: RequestConfig; variantId: string }
  wholesale: {
    channelId: string
    groupId: string
    priceListId: string
    headers: RequestConfig
    variantId: string
    shippingOptionId: string
  }
}

type World = {
  api: any
  adminHeaders: RequestConfig
  container: MedusaContainer
}

const withBearer = (headers: RequestConfig, token: string): RequestConfig => ({
  headers: { ...headers.headers, Authorization: `Bearer ${token}` },
})

async function createProduct({
  api,
  adminHeaders,
  channelId,
  shippingProfileId,
  handle,
}: World & {
  channelId: string
  shippingProfileId: string
  handle: string
}): Promise<string> {
  const { product } = (
    await api.post(
      "/admin/products",
      {
        title: handle,
        handle,
        status: "published",
        shipping_profile_id: shippingProfileId,
        sales_channels: [{ id: channelId }],
        options: [{ title: "size", values: ["large"] }],
        variants: [
          {
            title: `${handle} variant`,
            sku: `${handle}-sku`,
            manage_inventory: false,
            options: { size: "large" },
            prices: [{ currency_code: "usd", amount: RETAIL_PRICE }],
          },
        ],
      },
      adminHeaders,
    )
  ).data
  return product.variants[0].id
}

/**
 * Builds a USD region with a flat shipping option, a retail channel and key,
 * the real wholesale setup (channel, key, approved group, price list) and one
 * product per channel with an MSRP of 100. The wholesale product also carries
 * a 73.17 price on the wholesale price list. The caller creates the admin
 * user first (createAdminUser) and passes its headers.
 */
export async function buildWholesaleWorld({
  api,
  adminHeaders,
  container,
}: World): Promise<WholesaleWorld> {
  const region = (
    await api.post(
      "/admin/regions",
      {
        name: "United States",
        currency_code: "usd",
        countries: ["us"],
        payment_providers: ["pp_system_default"],
      },
      adminHeaders,
    )
  ).data.region

  const shippingProfile = (
    await api.post(
      "/admin/shipping-profiles",
      { name: "Default shipping profile", type: "default" },
      adminHeaders,
    )
  ).data.shipping_profile

  const location = (
    await api.post(
      "/admin/stock-locations",
      { name: "North America Warehouse" },
      adminHeaders,
    )
  ).data.stock_location

  await api.post(
    `/admin/stock-locations/${location.id}/fulfillment-sets?fields=*fulfillment_sets`,
    { name: "North America delivery", type: "shipping" },
    adminHeaders,
  )
  const fulfillmentSet = (
    await api.get(
      `/admin/stock-locations/${location.id}?fields=*fulfillment_sets`,
      adminHeaders,
    )
  ).data.stock_location.fulfillment_sets[0]

  await api.post(
    `/admin/fulfillment-sets/${fulfillmentSet.id}/service-zones`,
    {
      name: "United States",
      geo_zones: [{ type: "country", country_code: "us" }],
    },
    adminHeaders,
  )
  const serviceZone = (
    await api.get(
      `/admin/stock-locations/${location.id}?fields=*fulfillment_sets.service_zones`,
      adminHeaders,
    )
  ).data.stock_location.fulfillment_sets[0].service_zones[0]

  await api.post(
    `/admin/stock-locations/${location.id}/fulfillment-providers`,
    { add: ["manual_manual"] },
    adminHeaders,
  )

  const shippingOption = (
    await api.post(
      "/admin/shipping-options",
      {
        name: "Flat rate",
        service_zone_id: serviceZone.id,
        shipping_profile_id: shippingProfile.id,
        provider_id: "manual_manual",
        price_type: "flat",
        type: { label: "Flat", description: "Flat rate", code: "flat" },
        prices: [{ currency_code: "usd", amount: 0 }],
      },
      adminHeaders,
    )
  ).data.shipping_option

  const retailChannel = (
    await api.post(
      "/admin/sales-channels",
      { name: "Retail" },
      adminHeaders,
    )
  ).data.sales_channel
  await api.post(
    `/admin/stock-locations/${location.id}/sales-channels`,
    { add: [retailChannel.id] },
    adminHeaders,
  )
  const retailKey = await generatePublishableKey(container)
  await api.post(
    `/admin/api-keys/${retailKey.id}/sales-channels`,
    { add: [retailChannel.id] },
    adminHeaders,
  )

  const setup = await setupWholesale(container)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [wholesaleKey],
  } = await query.graph({
    entity: "api_key",
    fields: ["id", "token"],
    filters: { id: setup.publishableKeyId },
  })

  const retailVariantId = await createProduct({
    api,
    adminHeaders,
    container,
    channelId: retailChannel.id,
    shippingProfileId: shippingProfile.id,
    handle: "retail-matcha",
  })
  const wholesaleVariantId = await createProduct({
    api,
    adminHeaders,
    container,
    channelId: setup.salesChannelId,
    shippingProfileId: shippingProfile.id,
    handle: "wholesale-matcha",
  })

  await api.post(
    `/admin/price-lists/${setup.priceListId}/prices/batch`,
    {
      create: [
        {
          variant_id: wholesaleVariantId,
          currency_code: "usd",
          amount: WHOLESALE_PRICE,
        },
      ],
    },
    adminHeaders,
  )

  return {
    regionId: region.id,
    retail: {
      channelId: retailChannel.id,
      headers: generateStoreHeaders({ publishableKey: retailKey }),
      variantId: retailVariantId,
    },
    wholesale: {
      channelId: setup.salesChannelId,
      groupId: setup.customerGroupId,
      priceListId: setup.priceListId,
      headers: generateStoreHeaders({
        publishableKey: wholesaleKey as any,
      }),
      variantId: wholesaleVariantId,
      shippingOptionId: shippingOption.id,
    },
  }
}

/** Registers an emailpass identity with no customer yet. Counts as one auth request. */
export async function registerIdentity({
  api,
  email = DEFAULT_BUYER_EMAIL,
}: {
  api: any
  email?: string
}): Promise<string> {
  return (
    await api.post("/auth/customer/emailpass/register", {
      email,
      password: "password",
    })
  ).data.token
}

/**
 * Registers a buyer the way the storefront does: identity, customer record,
 * then a fresh login token that carries the customer as actor. Two auth
 * requests. The customer is created through the key in `headers`.
 */
export async function registerBuyer({
  api,
  headers,
  email = DEFAULT_BUYER_EMAIL,
}: {
  api: any
  headers: RequestConfig
  email?: string
}): Promise<{ customerId: string; token: string }> {
  const registerToken = await registerIdentity({ api, email })
  const customer = (
    await api.post(
      "/store/customers",
      { email },
      withBearer(headers, registerToken),
    )
  ).data.customer
  const token = (
    await api.post("/auth/customer/emailpass", { email, password: "password" })
  ).data.token
  return { customerId: customer.id, token }
}

export const buildApplication = (
  email: string = DEFAULT_BUYER_EMAIL,
  overrides: { customer?: object; company?: object; [key: string]: unknown } = {},
) => {
  const { customer, company, ...rest } = overrides
  return {
    customer: {
      email,
      first_name: "Ada",
      last_name: "Buyer",
      phone: "+12065550100",
      ...customer,
    },
    company: {
      name: "Test Cafe",
      business_type: "cafe",
      country: "us",
      address: "1 Main St",
      city: "Seattle",
      state: "WA",
      zip: "98101",
      phone: "+12065550101",
      website_or_social: "https://testcafe.example.com",
      expected_monthly_volume: "5 kg",
      ...company,
    },
    ...rest,
  }
}

/**
 * Submits the wholesale application. `overrides.customer` and
 * `overrides.company` merge into the defaults; other keys (for example
 * resale_certificate) are added to the body. Rejects on a 4xx like api.post.
 */
export async function applyForWholesale({
  api,
  headers,
  token,
  email = DEFAULT_BUYER_EMAIL,
  overrides = {},
}: {
  api: any
  headers: RequestConfig
  token: string
  email?: string
  overrides?: { customer?: object; company?: object; [key: string]: unknown }
}) {
  return api.post(
    "/store/wholesale/applications",
    buildApplication(email, overrides),
    withBearer(headers, token),
  )
}

export const pdfCertificate = (size = 64) => ({
  filename: "resale certificate.pdf",
  mime_type: "application/pdf",
  content_base64: Buffer.concat([
    Buffer.from("%PDF-1.4\n"),
    Buffer.alloc(size, 0x20),
  ]).toString("base64"),
})
