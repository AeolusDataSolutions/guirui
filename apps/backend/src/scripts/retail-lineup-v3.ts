import type { ExecArgs } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  batchVariantImagesWorkflow,
  createAndLinkProductOptionsToProductWorkflow,
  createInventoryLevelsWorkflow,
  createPriceListPricesWorkflow,
  createProductsWorkflow,
  createProductVariantsWorkflow,
  updateProductsWorkflow,
  updatePromotionRulesWorkflow,
} from "@medusajs/medusa/core-flows"
import { WHOLESALE_CHANNEL_HANDLE, WHOLESALE_GROUP_HANDLE } from "../utils/wholesale"
import {
  LEGACY_RETAIL_HANDLES,
  RETAIL_CATALOG_V3,
  TRIO_TIN_SKUS,
  type CatalogPrices,
  type CatalogProduct,
} from "./retail-catalog-v3"
import { WHOLESALE_CATALOG } from "./wholesale-catalog"
import { priceListTargetsGroup, WHOLESALE_PRICE_LIST_TITLE } from "./wholesale-setup"

type ExistingProduct = { id: string; handle: string; status: string }

export function planRetailLineupV3(products: ExistingProduct[]) {
  const existing = new Set(products.map((product) => product.handle))
  return {
    retailToCreate: RETAIL_CATALOG_V3.filter((product) => !existing.has(product.handle)),
    wholesaleToCreate: WHOLESALE_CATALOG.filter((product) => !existing.has(product.handle)),
    legacyToDraft: products.filter(
      (product) => LEGACY_RETAIL_HANDLES.includes(product.handle) &&
        product.status !== ProductStatus.DRAFT,
    ),
  }
}

type CatalogVariant = CatalogProduct["variants"][number]
type ExistingOptionsAndVariants = {
  id: string
  handle: string
  options?: ({ id: string; title: string; values?: ({ value: string } | null)[] | null } | null)[] | null
  variants?: ({ sku?: string | null } | null)[] | null
}

export type MissingVariantsPlan = {
  productId: string
  handle: string
  optionId: string
  /** Option values the product doesn't offer yet; linked before the variants are created. */
  optionValuesToAdd: string[]
  variants: CatalogVariant[]
}

/**
 * Catalog variants missing from products that already exist, such as a format
 * added after launch. Products still to be created get every variant anyway.
 */
export function planMissingVariants(
  catalog: CatalogProduct[],
  products: ExistingOptionsAndVariants[],
): MissingVariantsPlan[] {
  return catalog.flatMap((entry) => {
    const product = products.find(({ handle }) => handle === entry.handle)
    if (!product) return []
    const skus = new Set((product.variants ?? []).map((variant) => variant?.sku))
    const variants = entry.variants.filter(({ sku }) => !skus.has(sku))
    if (variants.length === 0) return []
    const option = product.options?.find((candidate) => candidate?.title === entry.optionTitle)
    if (!option) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `${entry.handle} has no "${entry.optionTitle}" option to add ${variants.map(({ sku }) => sku).join(", ")} under.`,
      )
    }
    const values = new Set((option.values ?? []).map((value) => value?.value))
    return [{
      productId: product.id,
      handle: product.handle,
      optionId: option.id,
      optionValuesToAdd: variants.map(({ title }) => title).filter((title) => !values.has(title)),
      variants,
    }]
  })
}

function currencyPrices(prices: CatalogPrices) {
  return [
    { currency_code: "usd", amount: prices.usd },
    { currency_code: "cad", amount: prices.cad },
  ]
}

type WholesaleVariant = { id: string; priceSetId: string }
type ListedPrice = {
  price_set_id?: string | null
  currency_code?: string | null
  min_quantity?: unknown
  max_quantity?: unknown
  price_rules?: unknown[] | null
}

/** True for a price with no quantity range, or for the first step of a ladder. */
const coversOneUnit = ({ min_quantity }: ListedPrice) =>
  min_quantity == null || Number(min_quantity) <= 1

export function planWholesalePrices(
  variantsBySku: ReadonlyMap<string, WholesaleVariant>,
  listedPrices: (ListedPrice | null)[],
) {
  const existing = new Set(listedPrices
    .filter((price): price is ListedPrice => price != null &&
      coversOneUnit(price) && !price.price_rules?.length)
    .map((price) => `${price.price_set_id}:${price.currency_code}`))
  return WHOLESALE_CATALOG.flatMap((product) => {
    const { sku } = product.variants[0]
    const variant = variantsBySku.get(sku)
    if (!variant) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Wholesale variant ${sku} or its price set is missing.`,
      )
    }
    return currencyPrices(product.wholesalePrices)
      .filter((price) => !existing.has(`${variant.priceSetId}:${price.currency_code}`))
      .map((price) => ({ ...price, variant_id: variant.id }))
  })
}

type TrioRule = {
  id: string
  attribute?: string
  operator?: string
  values: { value?: string }[]
}

export function planTrioRuleUpdates(
  buyRules: TrioRule[],
  targetRules: TrioRule[],
  tinVariantIds: string[],
) {
  const newIds = new Set(tinVariantIds)
  return [buyRules, targetRules].flatMap((rules) => {
    const variantRules = rules.filter((rule) => rule.attribute === "items.variant_id")
    if (variantRules.length !== 1) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "TRIO must have one variant rule each for the buy and target items.",
      )
    }
    const [rule] = variantRules
    const currentIds = new Set(rule.values.map(({ value }) => value))
    const alreadyRetargeted = rule.operator === "in" &&
      currentIds.size === newIds.size &&
      tinVariantIds.every((id) => currentIds.has(id))
    return alreadyRetargeted ? [] : [{ id: rule.id, operator: "in" as const, values: tinVariantIds }]
  })
}

type ProductImageLinks = { id: string; url: string; variants?: ({ id: string } | null)[] | null }

/** Images that should belong to a variant but aren't linked to it yet. */
export function planVariantImages(
  variantId: string,
  urls: string[],
  images: ProductImageLinks[],
): string[] {
  return images
    .filter(({ url, variants }) =>
      urls.includes(url) && !variants?.some((variant) => variant?.id === variantId))
    .map(({ id }) => id)
}

/**
 * Existing v2 categories each new product belongs to. Retail and wholesale
 * share the categories; each site only lists products in its own channel.
 */
export const CATALOG_CATEGORY_HANDLES: Record<string, string[]> = {
  "ceremonial-matcha": ["matcha"],
  "roasted-hojicha": ["hojicha"],
  "ritual-preparation-set": ["teaware", "sets"],
  "bamboo-whisk": ["teaware"],
  "mist-matcha-1kg": ["matcha"],
  "dew-matcha-1kg": ["matcha"],
  "grove-matcha-1kg": ["matcha"],
  "ridge-matcha-1kg": ["matcha"],
  "summit-matcha-1kg": ["matcha"],
  "ember-hojicha-1kg": ["hojicha"],
}

export function categoryIdsFor(
  handle: string,
  categories: { id: string; handle: string }[],
): string[] {
  const wanted = CATALOG_CATEGORY_HANDLES[handle] ?? []
  return categories.filter((category) => wanted.includes(category.handle)).map(({ id }) => id)
}

export function productInput(
  product: CatalogProduct,
  channelId: string,
  profileId: string,
  categoryIds: string[] = [],
) {
  const { title, handle, subtitle, description, metadata, images, thumbnail, variants, optionTitle } =
    product
  return {
    ...(categoryIds.length > 0 ? { category_ids: categoryIds } : {}),
    title,
    handle,
    subtitle,
    description,
    metadata,
    thumbnail: thumbnail ?? images?.[0],
    images: images?.map((url) => ({ url })),
    status: ProductStatus.PUBLISHED,
    shipping_profile_id: profileId,
    sales_channels: [{ id: channelId }],
    options: [{ title: optionTitle, values: variants.map((variant) => variant.title) }],
    variants: variants.map((variant) => variantInput(variant, optionTitle)),
  }
}

/** Variant images are linked after creation, once the images have ids. */
function variantInput({ images: _variantImages, ...variant }: CatalogVariant, optionTitle: string) {
  return {
    ...variant,
    manage_inventory: true,
    options: { [optionTitle]: variant.title },
    prices: currencyPrices(variant.prices),
  }
}

async function addMissingVariants(
  container: ExecArgs["container"],
  plans: MissingVariantsPlan[],
) {
  for (const { productId, optionId, optionValuesToAdd } of plans) {
    if (optionValuesToAdd.length > 0) {
      await createAndLinkProductOptionsToProductWorkflow(container).run({
        input: {
          product_id: productId,
          update: [{
            product_option_id: optionId,
            add: optionValuesToAdd.map((value) => ({ value })),
          }],
        },
      })
    }
  }
  const productVariants = plans.flatMap(({ productId, handle, variants }) => {
    const { optionTitle } = RETAIL_CATALOG_V3.find((product) => product.handle === handle)!
    return variants.map((variant) => ({ ...variantInput(variant, optionTitle), product_id: productId }))
  })
  if (productVariants.length > 0) {
    await createProductVariantsWorkflow(container).run({
      input: { product_variants: productVariants },
    })
  }
  return productVariants.length
}

export async function applyRetailLineupV3(container: ExecArgs["container"]) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const promotionModule = container.resolve(Modules.PROMOTION)

  const [
    { data: stores },
    { data: channels },
    { data: profiles },
    { data: [warehouse] },
    { data: groups },
    { data: priceLists },
    [trio],
    { data: categories },
  ] = await Promise.all([
    query.graph({ entity: "store", fields: ["default_sales_channel_id"] }),
    query.graph({ entity: "sales_channel", fields: ["id", "name", "metadata"] }),
    query.graph({ entity: "shipping_profile", fields: ["id"], filters: { type: "default" } }),
    query.graph({
      entity: "stock_location", fields: ["id"], filters: { name: "North America Warehouse" },
    }),
    query.graph({ entity: "customer_group", fields: ["id", "metadata"] }),
    query.graph({
      entity: "price_list",
      fields: [
        "id", "price_list_rules.attribute", "price_list_rules.value",
        "prices.price_set_id", "prices.currency_code", "prices.min_quantity",
        "prices.max_quantity", "prices.price_rules.id",
      ],
      filters: { title: WHOLESALE_PRICE_LIST_TITLE },
    }),
    promotionModule.listPromotions({ code: "TRIO" }, {
      relations: ["application_method.buy_rules.values", "application_method.target_rules.values"],
    }),
    query.graph({ entity: "product_category", fields: ["id", "handle"] }),
  ])
  const retailChannels = channels.filter((channel) => channel.name === "Default Sales Channel")
  const retailChannel = retailChannels.find((channel) => channel.id === stores[0]?.default_sales_channel_id)
    ?? retailChannels[0]
  const wholesaleChannel = channels.find((channel) => channel.metadata?.handle === WHOLESALE_CHANNEL_HANDLE)
  const wholesaleGroup = groups.find((group) => group.metadata?.handle === WHOLESALE_GROUP_HANDLE)
  const priceList = wholesaleGroup && priceLists.find((list) => priceListTargetsGroup(list, wholesaleGroup.id))
  const [profile] = profiles
  if (!retailChannel || !wholesaleChannel || retailChannel.id === wholesaleChannel.id ||
    !profile || !warehouse || !priceList || !trio?.application_method) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Retail lineup v3 requires the retail and wholesale channels, a default shipping profile, the warehouse, the approved-buyer price list and TRIO.",
    )
  }

  const catalog = [...RETAIL_CATALOG_V3, ...WHOLESALE_CATALOG]
  const handles = catalog.map((product) => product.handle)
  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: [
      "id", "handle", "status",
      "options.id", "options.title", "options.values.value", "variants.sku",
    ],
    filters: { handle: [...handles, ...LEGACY_RETAIL_HANDLES] },
  })
  const plan = planRetailLineupV3(existingProducts)
  const missingVariants = planMissingVariants(
    RETAIL_CATALOG_V3,
    existingProducts as ExistingOptionsAndVariants[],
  )
  const toCreate = [
    ...plan.retailToCreate.map((product) => productInput(
      product, retailChannel.id, profile.id, categoryIdsFor(product.handle, categories),
    )),
    ...plan.wholesaleToCreate.map((product) => productInput(
      product, wholesaleChannel.id, profile.id, categoryIdsFor(product.handle, categories),
    )),
  ]
  if (toCreate.length > 0) {
    await createProductsWorkflow(container).run({ input: { products: toCreate } })
  }
  const addedVariants = await addMissingVariants(container, missingVariants)

  // Re-read linked records so a retry can finish pricing and stocking products
  // that were already created on an earlier run.
  const { data: products } = await query.graph({
    entity: "product",
    fields: [
      "handle", "sales_channels.id", "images.id", "images.url", "images.variants.id",
      "variants.id", "variants.sku",
      "variants.price_set.id", "variants.inventory_items.inventory_item_id",
    ],
    filters: { handle: handles },
  })
  const productsByHandle = new Map(products.map((product) => [product.handle, product]))
  type Variant = NonNullable<(typeof products)[number]["variants"]>[number]
  const variantsBySku = new Map<string, NonNullable<Variant>>()
  for (const product of catalog) {
    const variants = productsByHandle.get(product.handle)?.variants ?? []
    for (const { sku } of product.variants) {
      const variant = variants.find((entry) => entry?.sku === sku)
      if (!variant) {
        throw new MedusaError(
          MedusaError.Types.NOT_FOUND,
          `Expected variant ${sku} on ${product.handle}.`,
        )
      }
      variantsBySku.set(sku, variant)
    }
  }

  for (const product of catalog) {
    const images = (productsByHandle.get(product.handle)?.images ?? []) as ProductImageLinks[]
    for (const { sku, images: urls } of product.variants as CatalogProduct["variants"]) {
      const variantId = variantsBySku.get(sku)!.id
      const add = urls ? planVariantImages(variantId, urls, images) : []
      if (add.length > 0) {
        await batchVariantImagesWorkflow(container).run({ input: { variant_id: variantId, add } })
      }
    }
  }

  const wholesaleVariants = new Map<string, WholesaleVariant>()
  for (const { handle, variants: [{ sku }] } of WHOLESALE_CATALOG) {
    const channels = productsByHandle.get(handle)?.sales_channels
    if (channels?.length !== 1 || channels[0]?.id !== wholesaleChannel.id) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `${handle} must belong exclusively to the Wholesale sales channel.`,
      )
    }
    const variant = variantsBySku.get(sku)
    if (variant?.price_set?.id) {
      wholesaleVariants.set(sku, { id: variant.id, priceSetId: variant.price_set.id })
    }
  }
  const prices = planWholesalePrices(wholesaleVariants, priceList.prices ?? [])
  const tinVariantIds = TRIO_TIN_SKUS.map((sku) => variantsBySku.get(sku)!.id)
  const ruleUpdates = planTrioRuleUpdates(
    trio.application_method.buy_rules ?? [],
    trio.application_method.target_rules ?? [],
    tinVariantIds,
  )

  const inventoryItemIds = [...new Set([...variantsBySku.values()].flatMap(
    (variant) => (variant?.inventory_items ?? []).flatMap(
      (link) => link?.inventory_item_id ? [link.inventory_item_id] : [],
    ),
  ))]
  const { data: inventoryLevels } = await query.graph({
    entity: "inventory_level",
    fields: ["inventory_item_id"],
    filters: { location_id: warehouse.id, inventory_item_id: inventoryItemIds },
  })
  const stocked = new Set(inventoryLevels.map((level) => level.inventory_item_id))
  const unstocked = inventoryItemIds.filter((id) => !stocked.has(id))
  if (unstocked.length > 0) {
    await createInventoryLevelsWorkflow(container).run({
      input: {
        inventory_levels: unstocked.map((inventory_item_id) => ({
          inventory_item_id, location_id: warehouse.id, stocked_quantity: 1000,
        })),
      },
    })
  }
  if (prices.length > 0) {
    await createPriceListPricesWorkflow(container).run({
      input: { data: [{ id: priceList.id, prices }] },
    })
  }
  if (ruleUpdates.length > 0) {
    await updatePromotionRulesWorkflow(container).run({ input: { data: ruleUpdates } })
  }
  if (plan.legacyToDraft.length > 0) {
    await updateProductsWorkflow(container).run({
      input: {
        products: plan.legacyToDraft.map(({ id }) => ({ id, status: ProductStatus.DRAFT })),
      },
    })
  }

  logger.info(
    `Retail lineup v3: created ${toCreate.length} products and ${addedVariants} variants, stocked ${unstocked.length} items, added ${prices.length} wholesale prices, updated ${ruleUpdates.length} TRIO rules, drafted ${plan.legacyToDraft.length} legacy products.`,
  )
}

export default async function retailLineupV3({ container }: ExecArgs) {
  await applyRetailLineupV3(container)
}
