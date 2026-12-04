import {
  batchVariantImagesWorkflow,
  createCollectionsWorkflow,
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  createPromotionsWorkflow,
  createRegionsWorkflow,
  createShippingOptionsWorkflow,
  createTaxRegionsWorkflow,
  deleteRegionsWorkflow,
  updateProductsWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  ContainerRegistrationKeys,
  MedusaError,
  ModuleRegistrationName,
  ProductStatus,
} from "@medusajs/framework/utils"
import type {
  CreateProductWorkflowInputDTO,
  ExecArgs,
} from "@medusajs/framework/types"
import {
  FLIGHT,
  FORMAT_POUCH,
  FORMAT_TIN,
  FREE_SHIPPING_THRESHOLD,
  GRADES,
  GRAMS_PER_SERVING,
  RITUAL_STARTER,
  WHISK_BOWL_SET,
  bundlePrice,
  gradeImages,
  gradePouchImages,
  gradeTinImages,
  sku,
} from "./guirui-catalog"
import { storePaymentProviders } from "./payment-providers"
import { NO_AMBASSADOR_CODE_RULE } from "../utils/ambassador"
import {
  FREE_SHIPPING_ATTRIBUTE,
  FREE_SHIPPING_ELIGIBLE,
  FREE_STANDARD_OPTION,
} from "../utils/retail-free-shipping"

/**
 * Standard shipping. Free shipping is a second option (see
 * freeStandardShippingOption), not a price here: a price rule on `item_total`
 * would count tax.
 */
export const standardShippingPrices = [
  { currency_code: "usd", amount: 5 },
  { currency_code: "cad", amount: 7 },
]

/** What every storefront shipping option has. */
export const storeShippingRules = [
  { attribute: "enabled_in_store", value: "true", operator: "eq" as const },
  { attribute: "is_return", value: "false", operator: "eq" as const },
]

/** Standard shipping is hidden from the carts that ship free. */
export const standardShippingRules = [
  ...storeShippingRules,
  {
    attribute: FREE_SHIPPING_ATTRIBUTE,
    value: [FREE_SHIPPING_ELIGIBLE],
    operator: "nin" as const,
  },
]

/** Shown in place of standard shipping to carts that ship free. */
export const freeStandardShippingOption = (
  serviceZoneId: string,
  shippingProfileId: string,
) => ({
  name: FREE_STANDARD_OPTION.name,
  price_type: "flat" as const,
  provider_id: "manual_manual",
  service_zone_id: serviceZoneId,
  shipping_profile_id: shippingProfileId,
  type: { ...FREE_STANDARD_OPTION.type },
  prices: [
    { currency_code: "usd", amount: 0 },
    { currency_code: "cad", amount: 0 },
  ],
  rules: [
    ...storeShippingRules,
    {
      attribute: FREE_SHIPPING_ATTRIBUTE,
      value: FREE_SHIPPING_ELIGIBLE,
      operator: "eq" as const,
    },
  ],
})

/** Handles from earlier catalog versions, unpublished on every run. */
const LEGACY_HANDLES = [
  "qiancha-1-ceremonial-matcha",
  "handcrafted-ceramic-chawan",
  "bamboo-chasen-whisk-set",
  "ceremonial-matcha-ritual-kit",
  "t-shirt",
  "sweatshirt",
  "sweatpants",
  "shorts",
]

const RITUAL_STARTER_HANDLE = "ritual-starter"
const TIN_AND_REFILL_HANDLE = "tin-and-refill"

const PROMO_TRIO = "TRIO"

export default async function seedGuiruiMatcha({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const fulfillmentModuleService = container.resolve(
    ModuleRegistrationName.FULFILLMENT,
  )

  logger.info("==> Seeding Guirui Matcha catalog (USD & CAD)...")

  // 1. Prerequisites created by the initial data seed
  const { data: salesChannels } = await query.graph({
    entity: "sales_channel",
    fields: ["id", "name"],
  })
  const { data: shippingProfiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
  })
  const { data: stockLocations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "name"],
  })
  const { data: stores } = await query.graph({
    entity: "store",
    fields: ["id"],
  })

  const salesChannel = salesChannels[0]
  const shippingProfile = shippingProfiles[0]
  const stockLocation = stockLocations[0]
  const store = stores[0]

  if (!salesChannel || !shippingProfile || !stockLocation || !store) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Required prerequisite (salesChannel, shippingProfile, stockLocation, store) missing.",
    )
  }

  // 2. Store currencies: USD (default) and CAD
  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: store.id },
      update: {
        supported_currencies: [
          { currency_code: "usd", is_default: true },
          { currency_code: "cad", is_default: false },
        ],
      },
    },
  })

  // 3. North American regions; remove the starter's Europe region if present
  const { data: existingRegions } = await query.graph({
    entity: "region",
    fields: ["id", "name", "currency_code", "countries.iso_2"],
  })

  const obsoleteRegions = existingRegions.filter(
    (r) => r.currency_code === "eur" || r.name === "Europe",
  )
  if (obsoleteRegions.length > 0) {
    logger.info(`Deleting ${obsoleteRegions.length} obsolete EUR region(s)...`)
    await deleteRegionsWorkflow(container).run({
      input: { ids: obsoleteRegions.map((r) => r.id) },
    })
  }

  const { data: paymentProviders } = await query.graph({
    entity: "payment_provider",
    fields: ["id"],
  })
  const regionPaymentProviders = storePaymentProviders(
    paymentProviders.map((p) => p.id)
  )

  const hasCountry = (code: string) =>
    existingRegions.some(
      (r) =>
        !obsoleteRegions.includes(r) &&
        r.countries?.some((c) => c?.iso_2 === code),
    )

  const regionsToCreate = [
    { name: "United States", currency_code: "usd", countries: ["us"] },
    { name: "Canada", currency_code: "cad", countries: ["ca"] },
  ]
    .filter((r) => !hasCountry(r.countries[0]))
    .map((r) => ({ ...r, payment_providers: regionPaymentProviders }))

  if (regionsToCreate.length > 0) {
    await createRegionsWorkflow(container).run({
      input: { regions: regionsToCreate },
    })
  }

  // 4. Tax regions
  const { data: existingTaxRegions } = await query.graph({
    entity: "tax_region",
    fields: ["id", "country_code"],
  })
  const existingTaxCodes = new Set(
    existingTaxRegions.map((tr) => tr.country_code),
  )
  const missingTaxCodes = ["us", "ca"].filter((c) => !existingTaxCodes.has(c))
  if (missingTaxCodes.length > 0) {
    await createTaxRegionsWorkflow(container).run({
      input: missingTaxCodes.map((country_code) => ({
        country_code,
        provider_id: "tp_system",
      })),
    })
  }

  // 5. Shipping zone for databases created before the US/CA initial seed
  const { data: fulfillmentSets } = await query.graph({
    entity: "fulfillment_set",
    fields: ["id", "service_zones.id", "service_zones.geo_zones.country_code"],
  })

  const fulfillmentSet = fulfillmentSets[0]
  if (fulfillmentSet) {
    const zoneCountries = new Set(
      fulfillmentSet.service_zones?.flatMap(
        (sz) => sz?.geo_zones?.map((gz) => gz?.country_code) ?? [],
      ) ?? [],
    )

    if (!zoneCountries.has("us") || !zoneCountries.has("ca")) {
      logger.info("Adding North America service zone and shipping options...")
      const zone = await fulfillmentModuleService.createServiceZones({
        fulfillment_set_id: fulfillmentSet.id,
        name: "North America (US & CA)",
        geo_zones: [
          { country_code: "us", type: "country" },
          { country_code: "ca", type: "country" },
        ],
      })

      await createShippingOptionsWorkflow(container).run({
        input: [
          {
            name: "Standard Shipping",
            price_type: "flat",
            provider_id: "manual_manual",
            service_zone_id: zone.id,
            shipping_profile_id: shippingProfile.id,
            type: {
              label: "Standard",
              description: `3-5 business days. Free over $${FREE_SHIPPING_THRESHOLD.usd} USD / $${FREE_SHIPPING_THRESHOLD.cad} CAD, before tax.`,
              code: "standard",
            },
            prices: standardShippingPrices,
            rules: standardShippingRules,
          },
          freeStandardShippingOption(zone.id, shippingProfile.id),
          {
            name: "Express Shipping",
            price_type: "flat",
            provider_id: "manual_manual",
            service_zone_id: zone.id,
            shipping_profile_id: shippingProfile.id,
            type: {
              label: "Express",
              description: "1-2 business days.",
              code: "express",
            },
            prices: [
              { currency_code: "usd", amount: 15 },
              { currency_code: "cad", amount: 20 },
            ],
            rules: storeShippingRules,
          },
        ],
      })
    }
  }

  // 6. Reconcile existing products without deleting anything. Deleting fails
  // when open orders hold reservations on a product's stock, and it would also
  // throw away edits made in Medusa Admin. So: current products are left as
  // they are, earlier catalog versions are unpublished (and renamed if their
  // handle is needed), and only what is missing gets created.
  const currentHandles = [
    ...GRADES.map((g) => g.handle),
    FLIGHT.handle,
    WHISK_BOWL_SET.handle,
    RITUAL_STARTER_HANDLE,
    TIN_AND_REFILL_HANDLE,
  ]

  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "variants.sku"],
  })
  const isCurrentVersion = (p: (typeof existingProducts)[number]) =>
    !!p.variants?.some((v) => v?.sku?.startsWith("GR-"))

  const toArchive = existingProducts.filter(
    (p) =>
      LEGACY_HANDLES.includes(p.handle) ||
      (currentHandles.includes(p.handle) && !isCurrentVersion(p)),
  )
  if (toArchive.length > 0) {
    logger.info(
      `Unpublishing ${toArchive.length} product(s) from earlier catalog versions...`,
    )
    await updateProductsWorkflow(container).run({
      input: {
        products: toArchive.map((p) => ({
          id: p.id,
          status: ProductStatus.DRAFT,
          // Free the handle for the new product; keep it otherwise.
          handle: currentHandles.includes(p.handle)
            ? `${p.handle}-legacy-${p.id.slice(-6).toLowerCase()}`
            : p.handle,
        })),
      },
    })
  }

  const existingCurrent = new Set(
    existingProducts
      .filter((p) => currentHandles.includes(p.handle) && isCurrentVersion(p))
      .map((p) => p.handle),
  )
  const isMissing = (handle: string) => !existingCurrent.has(handle)

  // 7. Collections and categories
  const collectionDefs = [
    { title: "The Ladder", handle: "the-ladder" },
    { title: "Sets & Teaware", handle: "sets" },
  ]
  const categoryDefs = [
    { name: "Matcha", handle: "matcha" },
    { name: "Hojicha", handle: "hojicha" },
    { name: "Teaware", handle: "teaware" },
    { name: "Sets", handle: "sets" },
  ]

  const { data: existingCollections } = await query.graph({
    entity: "product_collection",
    fields: ["id", "handle"],
  })
  const missingCollections = collectionDefs.filter(
    (c) => !existingCollections.some((e) => e.handle === c.handle),
  )
  if (missingCollections.length > 0) {
    await createCollectionsWorkflow(container).run({
      input: { collections: missingCollections },
    })
  }

  const { data: existingCategories } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle"],
  })
  const missingCategories = categoryDefs.filter(
    (c) => !existingCategories.some((e) => e.handle === c.handle),
  )
  if (missingCategories.length > 0) {
    await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: missingCategories.map((c) => ({
          ...c,
          is_active: true,
        })),
      },
    })
  }

  const { data: collections } = await query.graph({
    entity: "product_collection",
    fields: ["id", "handle"],
  })
  const { data: categories } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle"],
  })
  const collectionId = (handle: string) =>
    collections.find((c) => c.handle === handle)?.id
  const categoryId = (handle: string) =>
    categories.find((c) => c.handle === handle)?.id as string

  const common = {
    status: ProductStatus.PUBLISHED,
    shipping_profile_id: shippingProfile.id,
    sales_channels: [{ id: salesChannel.id }],
  }

  const createMissingProducts = async (
    products: CreateProductWorkflowInputDTO[],
  ) => {
    const missing = products.filter((p) => isMissing(p.handle as string))
    if (missing.length > 0) {
      await createProductsWorkflow(container).run({
        input: { products: missing },
      })
      logger.info(`Created ${missing.map((p) => p.handle).join(", ")}`)
    }
  }

  // 8. The ladder: five matcha grades and one hojicha, each in tin and pouch
  await createMissingProducts(
    GRADES.map((grade) => {
      const images = gradeImages(grade)
      return {
        ...common,
        title: grade.title,
        handle: grade.handle,
        subtitle: grade.subtitle,
        description: grade.description,
        thumbnail: images[0],
        images: images.map((url) => ({ url })),
        weight: 30,
        collection_id: collectionId("the-ladder"),
        category_ids: [
          categoryId(grade.kind === "matcha" ? "matcha" : "hojicha"),
        ],
        metadata: {
          grade_level: grade.level,
          grade_name: grade.name,
          fr_name: grade.frName,
          kind: grade.kind,
          use: grade.use,
          tasting_notes: grade.tastingNotes,
          taste: grade.taste,
          origin: "Fanjing Mountain, Tongren, Guizhou, China",
          grams_per_serving: GRAMS_PER_SERVING,
        },
        options: [
          {
            title: "Format",
            values: [FORMAT_TIN, FORMAT_POUCH],
            is_exclusive: true,
          },
        ],
        variants: [
          {
            title: FORMAT_TIN,
            sku: sku(grade, FORMAT_TIN),
            weight: 30,
            manage_inventory: true,
            options: { Format: FORMAT_TIN },
            metadata: { net_grams: 30, servings: 30 / GRAMS_PER_SERVING },
            prices: [
              { currency_code: "usd", amount: grade.tinPrice.usd },
              { currency_code: "cad", amount: grade.tinPrice.cad },
            ],
          },
          {
            title: FORMAT_POUCH,
            sku: sku(grade, FORMAT_POUCH),
            weight: 100,
            manage_inventory: true,
            options: { Format: FORMAT_POUCH },
            metadata: { net_grams: 100, servings: 100 / GRAMS_PER_SERVING },
            prices: [
              { currency_code: "usd", amount: grade.pouchPrice.usd },
              { currency_code: "cad", amount: grade.pouchPrice.cad },
            ],
          },
        ],
      }
    }),
  )

  // Associate variant images for the ladder grades
  for (const grade of GRADES) {
    const {
      data: [product],
    } = await query.graph({
      entity: "product",
      fields: [
        "id",
        "images.id",
        "images.url",
        "variants.id",
        "variants.title",
        "variants.images.id",
      ],
      filters: { handle: grade.handle },
    })
    if (!product) continue

    const tinUrls = gradeTinImages(grade)
    const pouchUrls = gradePouchImages(grade)
    const tinVariant = product.variants?.find((v) => v.title === FORMAT_TIN)
    const pouchVariant = product.variants?.find((v) => v.title === FORMAT_POUCH)

    const tinImageIds = (product.images || [])
      .filter((img) => tinUrls.includes(img.url))
      .map((img) => img.id)
    const pouchImageIds = (product.images || [])
      .filter((img) => pouchUrls.includes(img.url))
      .map((img) => img.id)

    if (tinVariant && tinImageIds.length > 0) {
      await batchVariantImagesWorkflow(container).run({
        input: { variant_id: tinVariant.id, add: tinImageIds },
      })
    }
    if (pouchVariant && pouchImageIds.length > 0) {
      await batchVariantImagesWorkflow(container).run({
        input: { variant_id: pouchVariant.id, add: pouchImageIds },
      })
    }
  }

  // 9. The Flight sample box and the Whisk & Bowl Set
  await createMissingProducts([
    {
      ...common,
      title: FLIGHT.title,
      handle: FLIGHT.handle,
      subtitle: FLIGHT.subtitle,
      description: FLIGHT.description,
      thumbnail: FLIGHT.images[0],
      images: FLIGHT.images.map((url) => ({ url })),
      weight: FLIGHT.weightGrams,
      collection_id: collectionId("sets"),
      category_ids: [categoryId("sets"), categoryId("matcha")],
      metadata: {
        kind: "flight",
        contents: GRADES.map((g) => `${g.title} (20g)`),
        grams_per_serving: GRAMS_PER_SERVING,
      },
      options: [
        { title: "Format", values: ["Box of 6 × 20g"], is_exclusive: true },
      ],
      variants: [
        {
          title: "Box of 6 × 20g",
          sku: FLIGHT.sku,
          manage_inventory: true,
          options: { Format: "Box of 6 × 20g" },
          metadata: { net_grams: 120, servings: 120 / GRAMS_PER_SERVING },
          prices: [
            { currency_code: "usd", amount: FLIGHT.price.usd },
            { currency_code: "cad", amount: FLIGHT.price.cad },
          ],
        },
      ],
    },
    {
      ...common,
      title: WHISK_BOWL_SET.title,
      handle: WHISK_BOWL_SET.handle,
      subtitle: WHISK_BOWL_SET.subtitle,
      description: WHISK_BOWL_SET.description,
      thumbnail: WHISK_BOWL_SET.images[0],
      images: WHISK_BOWL_SET.images.map((url) => ({ url })),
      weight: WHISK_BOWL_SET.weightGrams,
      collection_id: collectionId("sets"),
      category_ids: [categoryId("teaware")],
      metadata: {
        kind: "teaware",
        contents: [
          "Stoneware chawan (bowl)",
          "100-prong bamboo chasen (whisk)",
        ],
        care: "Rinse with warm water only. Dry the whisk upright.",
      },
      options: [{ title: "Format", values: ["Set"], is_exclusive: true }],
      variants: [
        {
          title: "Set",
          sku: WHISK_BOWL_SET.sku,
          manage_inventory: true,
          options: { Format: "Set" },
          prices: [
            { currency_code: "usd", amount: WHISK_BOWL_SET.price.usd },
            { currency_code: "cad", amount: WHISK_BOWL_SET.price.cad },
          ],
        },
      ],
    },
  ])

  // 10. Stock every component SKU before building kits on top of them
  await stockUnstockedItems(container, stockLocation.id)

  const componentSkus = [
    ...GRADES.flatMap((g) => [sku(g, FORMAT_TIN), sku(g, FORMAT_POUCH)]),
    FLIGHT.sku,
    WHISK_BOWL_SET.sku,
  ]
  const { data: componentVariants } = await query.graph({
    entity: "product_variant",
    fields: ["id", "sku", "inventory_items.inventory_item_id"],
    filters: { sku: componentSkus },
  })
  const variantBySku = new Map(componentVariants.map((v) => [v.sku, v]))
  const inventoryItemId = (variantSku: string) => {
    const id =
      variantBySku.get(variantSku)?.inventory_items?.[0]?.inventory_item_id
    if (!id) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Inventory item for ${variantSku} not found`,
      )
    }
    return id
  }

  // 11. Bundles as inventory kits: one variant per grade, no new physical SKUs
  const gradeOptionValues = GRADES.map((g) => g.title)

  await createMissingProducts([
    {
      ...common,
      title: "Ritual Starter",
      handle: RITUAL_STARTER_HANDLE,
      subtitle: "Any 30g tin + the Whisk & Bowl Set",
      description:
        "Everything you need to start a daily matcha ritual: a 30g tin of the grade you choose, plus our stoneware chawan and 100-prong bamboo whisk. Saves 10% against buying them separately.",
      thumbnail: RITUAL_STARTER.images[0],
      images: RITUAL_STARTER.images.map((url) => ({ url })),
      collection_id: collectionId("sets"),
      category_ids: [categoryId("sets")],
      metadata: { kind: "bundle", bundle: "ritual-starter" },
      options: [
        { title: "Grade", values: gradeOptionValues, is_exclusive: true },
      ],
      variants: GRADES.map((grade) => ({
        title: `${grade.title} + Whisk & Bowl Set`,
        sku: `GR-KIT-RS-${grade.code}`,
        manage_inventory: true,
        options: { Grade: grade.title },
        metadata: { grade_level: grade.level, grade_handle: grade.handle },
        inventory_items: [
          {
            inventory_item_id: inventoryItemId(sku(grade, FORMAT_TIN)),
            required_quantity: 1,
          },
          {
            inventory_item_id: inventoryItemId(WHISK_BOWL_SET.sku),
            required_quantity: 1,
          },
        ],
        prices: [
          {
            currency_code: "usd",
            amount: bundlePrice(grade.tinPrice.usd, WHISK_BOWL_SET.price.usd),
          },
          {
            currency_code: "cad",
            amount: bundlePrice(grade.tinPrice.cad, WHISK_BOWL_SET.price.cad),
          },
        ],
      })),
    },
    {
      ...common,
      title: "Tin + Refill",
      handle: TIN_AND_REFILL_HANDLE,
      subtitle: "A 30g tin and a 100g refill pouch of the same grade",
      description:
        "Keep the tin, refill it from the pouch. 130g of your grade for about 65 bowls, at 10% less than buying them separately.",
      thumbnail: gradeImages(GRADES[1])[0],
      images: [gradeImages(GRADES[1])[0]].map((url) => ({ url })),
      collection_id: collectionId("sets"),
      category_ids: [categoryId("sets")],
      metadata: { kind: "bundle", bundle: "tin-and-refill" },
      options: [
        { title: "Grade", values: gradeOptionValues, is_exclusive: true },
      ],
      variants: GRADES.map((grade) => ({
        title: `${grade.title} Tin + Refill`,
        sku: `GR-KIT-TR-${grade.code}`,
        manage_inventory: true,
        options: { Grade: grade.title },
        metadata: {
          grade_level: grade.level,
          grade_handle: grade.handle,
          net_grams: 130,
          servings: 130 / GRAMS_PER_SERVING,
        },
        inventory_items: [
          {
            inventory_item_id: inventoryItemId(sku(grade, FORMAT_TIN)),
            required_quantity: 1,
          },
          {
            inventory_item_id: inventoryItemId(sku(grade, FORMAT_POUCH)),
            required_quantity: 1,
          },
        ],
        prices: [
          {
            currency_code: "usd",
            amount: bundlePrice(grade.tinPrice.usd, grade.pouchPrice.usd),
          },
          {
            currency_code: "cad",
            amount: bundlePrice(grade.tinPrice.cad, grade.pouchPrice.cad),
          },
        ],
      })),
    },
  ])

  // 12. Mix and match: buy any two tins, the third is half price
  const tinVariantIds = GRADES.map(
    (g) => variantBySku.get(sku(g, FORMAT_TIN))!.id,
  )
  const tinRule = {
    attribute: "items.variant_id",
    operator: "in" as const,
    values: tinVariantIds,
  }

  const { data: existingPromotions } = await query.graph({
    entity: "promotion",
    fields: ["id"],
    filters: { code: [PROMO_TRIO] },
  })

  if (existingPromotions.length === 0) {
    await createPromotionsWorkflow(container).run({
      input: {
        promotionsData: [
          {
            code: PROMO_TRIO,
            type: "buyget",
            status: "active",
            is_automatic: true,
            // Not stackable with ambassador codes (see set-promotion-context).
            rules: [NO_AMBASSADOR_CODE_RULE],
            application_method: {
              type: "percentage",
              target_type: "items",
              allocation: "each",
              value: 50,
              max_quantity: 1,
              buy_rules_min_quantity: 2,
              apply_to_quantity: 1,
              buy_rules: [tinRule],
              target_rules: [tinRule],
            },
          },
        ],
      },
    })
  }

  logger.info(
    `==> Catalog ready: ${GRADES.length + 2} products, ${componentSkus.length} SKUs, 2 bundle kits, ${PROMO_TRIO} promotion.`,
  )
}

async function stockUnstockedItems(
  container: ExecArgs["container"],
  locationId: string,
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: items } = await query.graph({
    entity: "inventory_item",
    fields: ["id"],
  })
  const { data: levels } = await query.graph({
    entity: "inventory_level",
    fields: ["inventory_item_id"],
    filters: { location_id: locationId },
  })
  const stocked = new Set(levels.map((l) => l.inventory_item_id))
  const unstocked = items.filter((i) => !stocked.has(i.id))

  if (unstocked.length > 0) {
    await createInventoryLevelsWorkflow(container).run({
      input: {
        inventory_levels: unstocked.map((item) => ({
          location_id: locationId,
          stocked_quantity: 1000,
          inventory_item_id: item.id,
        })),
      },
    })
  }
}
