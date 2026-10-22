import {
  createCollectionsWorkflow,
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductOptionsWorkflow,
  createProductsWorkflow,
  createRegionsWorkflow,
  createShippingOptionsWorkflow,
  createTaxRegionsWorkflow,
  deleteProductsWorkflow,
  deleteRegionsWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  ContainerRegistrationKeys,
  MedusaError,
  ModuleRegistrationName,
  ProductStatus,
} from "@medusajs/framework/utils"
import type { ExecArgs } from "@medusajs/framework/types"

export default async function seedGuiruiMatcha({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const fulfillmentModuleService = container.resolve(
    ModuleRegistrationName.FULFILLMENT
  )

  logger.info("==> Starting Guirui Matcha North American setup (USD & CAD)...")

  // 1. Fetch prerequisite entities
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
    fields: ["id", "supported_currencies.currency_code"],
  })

  const salesChannel = salesChannels[0]
  const shippingProfile = shippingProfiles[0]
  const stockLocation = stockLocations[0]
  const store = stores[0]

  if (!salesChannel || !shippingProfile || !stockLocation || !store) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Required prerequisite (salesChannel, shippingProfile, stockLocation, store) missing."
    )
  }

  // 2. Configure Store Supported Currencies: USD (default: true) & CAD (default: false)
  logger.info("Configuring store currencies: USD (default) and CAD...")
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

  // 3. Configure North American Regions (US & Canada) and purge obsolete EUR regions
  const { data: existingRegions } = await query.graph({
    entity: "region",
    fields: ["id", "name", "currency_code", "countries.iso_2"],
  })

  const obsoleteRegions = existingRegions.filter(
    (r) => r.currency_code === "eur" || r.name === "Europe"
  )
  if (obsoleteRegions.length > 0) {
    logger.info(`Deleting ${obsoleteRegions.length} obsolete EUR/Europe region(s)...`)
    await deleteRegionsWorkflow(container).run({
      input: { ids: obsoleteRegions.map((r) => r.id) },
    })
  }

  const { data: refreshedRegions } = await query.graph({
    entity: "region",
    fields: ["id", "name", "currency_code", "countries.iso_2"],
  })

  const { data: paymentProviders } = await query.graph({
    entity: "payment_provider",
    fields: ["id"],
  })
  const availablePaymentProviders = paymentProviders.map((p) => p.id)
  const regionPaymentProviders =
    availablePaymentProviders.length > 0
      ? availablePaymentProviders
      : ["pp_system_default"]

  const hasUsRegion = refreshedRegions.some((r) =>
    r.countries?.some((c) => c?.iso_2 === "us")
  )
  const hasCaRegion = refreshedRegions.some((r) =>
    r.countries?.some((c) => c?.iso_2 === "ca")
  )

  const newRegionsToCreate: any[] = []
  if (!hasUsRegion) {
    newRegionsToCreate.push({
      name: "United States",
      currency_code: "usd",
      countries: ["us"],
      payment_providers: regionPaymentProviders,
    })
  }
  if (!hasCaRegion) {
    newRegionsToCreate.push({
      name: "Canada",
      currency_code: "cad",
      countries: ["ca"],
      payment_providers: regionPaymentProviders,
    })
  }

  if (newRegionsToCreate.length > 0) {
    logger.info(`Creating ${newRegionsToCreate.length} North American region(s)...`)
    await createRegionsWorkflow(container).run({
      input: {
        regions: newRegionsToCreate,
      },
    })
  }

  // 4. Configure Tax Regions for US and Canada
  const { data: existingTaxRegions } = await query.graph({
    entity: "tax_region",
    fields: ["id", "country_code"],
  })
  const existingTaxCodes = new Set(existingTaxRegions.map((tr) => tr.country_code))
  const missingTaxCodes = ["us", "ca"].filter((c) => !existingTaxCodes.has(c))
  if (missingTaxCodes.length > 0) {
    logger.info(`Creating tax regions for ${missingTaxCodes.join(", ")}...`)
    await createTaxRegionsWorkflow(container).run({
      input: missingTaxCodes.map((country_code) => ({
        country_code,
        provider_id: "tp_system",
      })),
    })
  }

  // 5. Ensure Fulfillment Service Zones and Shipping Options for US & CA
  const { data: fulfillmentSets } = await query.graph({
    entity: "fulfillment_set",
    fields: [
      "id",
      "name",
      "service_zones.id",
      "service_zones.name",
      "service_zones.geo_zones.country_code",
    ],
  })

  let fulfillmentSet = fulfillmentSets[0]
  if (fulfillmentSet) {
    const existingGeoCountries = new Set(
      fulfillmentSet.service_zones?.flatMap(
        (sz: any) => sz.geo_zones?.map((gz: any) => gz.country_code) || []
      ) || []
    )

    if (!existingGeoCountries.has("us") || !existingGeoCountries.has("ca")) {
      logger.info("Adding North America service zone to fulfillment set...")
      const createdZone = await fulfillmentModuleService.createServiceZones({
        fulfillment_set_id: fulfillmentSet.id,
        name: "North America (US & CA)",
        geo_zones: [
          { country_code: "us", type: "country" },
          { country_code: "ca", type: "country" },
        ],
      })

      // Create Standard and Express Shipping Options for North America
      logger.info("Creating shipping options with USD and CAD pricing...")
      await createShippingOptionsWorkflow(container).run({
        input: [
          {
            name: "Standard Ground Delivery",
            price_type: "flat",
            provider_id: "manual_manual",
            service_zone_id: createdZone.id,
            shipping_profile_id: shippingProfile.id,
            type: {
              label: "Standard",
              description: "Cold-chain conscious packaging. 3-5 business days.",
              code: "standard",
            },
            prices: [
              { currency_code: "usd", amount: 5 },
              { currency_code: "cad", amount: 7 },
            ],
            rules: [
              { attribute: "enabled_in_store", value: "true", operator: "eq" },
              { attribute: "is_return", value: "false", operator: "eq" },
            ],
          },
          {
            name: "Express Priority Air",
            price_type: "flat",
            provider_id: "manual_manual",
            service_zone_id: createdZone.id,
            shipping_profile_id: shippingProfile.id,
            type: {
              label: "Express",
              description: "Priority insulated cold-pack air courier. 1-2 business days.",
              code: "express",
            },
            prices: [
              { currency_code: "usd", amount: 15 },
              { currency_code: "cad", amount: 20 },
            ],
            rules: [
              { attribute: "enabled_in_store", value: "true", operator: "eq" },
              { attribute: "is_return", value: "false", operator: "eq" },
            ],
          },
        ],
      })
    }
  }

  // 6. Remove existing products to re-seed cleanly with USD & CAD prices and zero Chinese characters
  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
  })

  const targetHandles = [
    "01-mist-matcha",
    "02-dew-matcha",
    "03-grove-matcha",
    "04-ridge-matcha",
    "05-summit-matcha",
    "qiancha-1-ceremonial-matcha",
    "06-ember-hojicha",
    "handcrafted-ceramic-chawan",
    "bamboo-chasen-whisk-set",
    "ceremonial-matcha-ritual-kit",
    "t-shirt",
    "sweatshirt",
    "sweatpants",
    "shorts",
  ]

  const productsToDelete = existingProducts.filter((p) =>
    targetHandles.includes(p.handle)
  )

  if (productsToDelete.length > 0) {
    logger.info(`Deleting ${productsToDelete.length} product(s) to refresh with USD/CAD pricing...`)
    await deleteProductsWorkflow(container).run({
      input: {
        ids: productsToDelete.map((p) => p.id),
      },
    })
  }

  // 7. Create or fetch Collections
  const targetCollections = [
    { title: "Matcha Samples (01–05 Discovery Series)", handle: "samples" },
    { title: "Ceremonial Grade Matcha", handle: "ceremonial" },
    { title: "Roasted Hojicha", handle: "hojicha" },
    { title: "Teaware & Accessories", handle: "teaware" },
  ]

  const { data: existingCollections } = await query.graph({
    entity: "product_collection",
    fields: ["id", "handle", "title"],
  })

  const missingCollections = targetCollections.filter(
    (tc) => !existingCollections.some((ec) => ec.handle === tc.handle)
  )

  if (missingCollections.length > 0) {
    await createCollectionsWorkflow(container).run({
      input: {
        collections: missingCollections.map((c) => ({
          title: c.title,
          handle: c.handle,
        })),
      },
    })
    logger.info(`Created ${missingCollections.length} new collection(s).`)
  }

  const { data: allCollections } = await query.graph({
    entity: "product_collection",
    fields: ["id", "handle", "title"],
  })

  const samplesCol = allCollections.find((c) => c.handle === "samples")
  const ceremonialCol = allCollections.find((c) => c.handle === "ceremonial")
  const hojichaCol = allCollections.find((c) => c.handle === "hojicha")
  const teawareCol = allCollections.find((c) => c.handle === "teaware")

  // 8. Create or fetch Categories
  const targetCategories = [
    { name: "Matcha Samples", handle: "matcha-samples" },
    { name: "Ceremonial Matcha", handle: "ceremonial-matcha" },
    { name: "Hojicha", handle: "hojicha" },
    { name: "Teaware & Accessories", handle: "accessories" },
  ]

  const { data: existingCategories } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle", "name"],
  })

  const missingCategories = targetCategories.filter(
    (tc) => !existingCategories.some((ec) => ec.handle === tc.handle)
  )

  if (missingCategories.length > 0) {
    await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: missingCategories.map((c) => ({
          name: c.name,
          handle: c.handle,
          is_active: true,
        })),
      },
    })
    logger.info(`Created ${missingCategories.length} new category/categories.`)
  }

  const { data: allCategories } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle", "name"],
  })

  const samplesCat = allCategories.find((c) => c.handle === "matcha-samples")
  const ceremonialCat = allCategories.find((c) => c.handle === "ceremonial-matcha")
  const hojichaCat = allCategories.find((c) => c.handle === "hojicha")
  const teawareCat = allCategories.find((c) => c.handle === "accessories")

  // 9. Shared Product Option: Packaging / Size
  const { data: existingOptions } = await query.graph({
    entity: "product_option",
    fields: ["id", "title"],
  })

  let packagingOption: any = existingOptions.find((o) => o.title === "Packaging")
  if (!packagingOption) {
    const { result } = await createProductOptionsWorkflow(container).run({
      input: {
        product_options: [
          {
            title: "Packaging",
            values: ["20g Sample Pouch", "30g Sealed Tin", "100g Barista Pouch", "Standard Set"],
          },
        ],
      },
    })
    packagingOption = result[0]
    logger.info("Created Packaging product option.")
  }

  // 10. Guirui Matcha Catalog Definitions (USD & CAD, Clean English/French/Japanese terminology)
  const baseUrl = "https://guiruimatcha.com"

  const matchaProducts = [
    {
      title: "01 Mist / Brume — Ceremonial Matcha (20g)",
      handle: "01-mist-matcha",
      subtitle: "Sample 01 · First Harvest · Fanjingshan Estate",
      description:
        "Delicate, floral, and naturally sweet with a pale jade hue. Grown in the mist-veiled high elevations of Mount Fanjingshan (1,000–1,200m), Guizhou. 20–25 days shade-grown, stone-milled to 1,500+ mesh. Single-ingredient pure green tea powder. Ideal for Usucha (thin tea) and daily mindful morning bowls.",
      weight: 20,
      collection_id: samplesCol?.id,
      category_ids: [samplesCat?.id, ceremonialCat?.id].filter(Boolean) as string[],
      thumbnail: `${baseUrl}/images/products/01-mist-front.png`,
      images: [
        { url: `${baseUrl}/images/products/01-mist-front.png` },
        { url: `${baseUrl}/images/products/matcha-shared-back.png` },
      ],
      priceUsd: 15,
      priceCad: 20,
      sku: "GUI-SAMPLE-01",
      optionValue: "20g Sample Pouch",
      metadata: {
        sample_number: "01",
        french_name: "Brume",
        grade: "Ceremonial Grade A",
        harvest: "First Flush (Spring)",
        cultivar: "Qiancha 1",
        origin: "Tongren, Guizhou, China",
        elevation: "1,000–1,200m",
        tasting_notes: "Spring meadow, delicate florals, sweet umami, zero astringency",
        net_wt: "20g (0.70 oz)",
      },
    },
    {
      title: "02 Dew / Rosée — Ceremonial Matcha (20g)",
      handle: "02-dew-matcha",
      subtitle: "Sample 02 · Vibrant & Umami-Forward · First Spring Harvest",
      description:
        "Bright, grassy, and crisp with an awakening burst of L-theanine umami. Hand-plucked tender spring shoots shaded under double-layer mats. Silky mouthfeel with a clean, refreshing mineral sweetness.",
      weight: 20,
      collection_id: samplesCol?.id,
      category_ids: [samplesCat?.id, ceremonialCat?.id].filter(Boolean) as string[],
      thumbnail: `${baseUrl}/images/products/02-dew-front.png`,
      images: [
        { url: `${baseUrl}/images/products/02-dew-front.png` },
        { url: `${baseUrl}/images/products/matcha-shared-back.png` },
      ],
      priceUsd: 18,
      priceCad: 24,
      sku: "GUI-SAMPLE-02",
      optionValue: "20g Sample Pouch",
      metadata: {
        sample_number: "02",
        french_name: "Rosée",
        grade: "Ceremonial Grade A",
        harvest: "First Flush (Spring)",
        cultivar: "Qiancha 1",
        origin: "Tongren, Guizhou, China",
        elevation: "1,000–1,200m",
        tasting_notes: "Morning dew, crisp greens, lively umami, silky texture",
        net_wt: "20g (0.70 oz)",
      },
    },
    {
      title: "03 Grove / Bosquet — Balanced Daily Matcha (20g)",
      handle: "03-grove-matcha",
      subtitle: "Sample 03 · Creamy & Vegetal · Daily Ritual Grade",
      description:
        "Deep emerald green, creamy, and round with toasted nori and steamed edamame notes. An exceptionally balanced profile designed for everyday morning bowl rituals or light oat milk lattes.",
      weight: 20,
      collection_id: samplesCol?.id,
      category_ids: [samplesCat?.id].filter(Boolean) as string[],
      thumbnail: `${baseUrl}/images/products/03-grove-front.png`,
      images: [
        { url: `${baseUrl}/images/products/03-grove-front.png` },
        { url: `${baseUrl}/images/products/matcha-shared-back.png` },
      ],
      priceUsd: 15,
      priceCad: 20,
      sku: "GUI-SAMPLE-03",
      optionValue: "20g Sample Pouch",
      metadata: {
        sample_number: "03",
        french_name: "Bosquet",
        grade: "Daily Ritual Grade",
        harvest: "Spring Harvest",
        cultivar: "Ecology Blend",
        origin: "Tongren, Guizhou, China",
        elevation: "1,000–1,200m",
        tasting_notes: "Steamed edamame, toasted nori, creamy body, mellow finish",
        net_wt: "20g (0.70 oz)",
      },
    },
    {
      title: "04 Ridge / Crête — Barista Cafe Matcha (20g)",
      handle: "04-ridge-matcha",
      subtitle: "Sample 04 · High Chlorophyll & Rich Body · Barista Grade",
      description:
        "Formulated specifically for specialty cafes and tea bars. Robust, rich, and high in chlorophyll, retaining an electric green color and punchy tea aroma through whole milk, oat milk, and ice without bitterness.",
      weight: 20,
      collection_id: samplesCol?.id,
      category_ids: [samplesCat?.id].filter(Boolean) as string[],
      thumbnail: `${baseUrl}/images/products/04-ridge-front.png`,
      images: [
        { url: `${baseUrl}/images/products/04-ridge-front.png` },
        { url: `${baseUrl}/images/products/matcha-shared-back.png` },
      ],
      priceUsd: 14,
      priceCad: 19,
      sku: "GUI-SAMPLE-04",
      optionValue: "20g Sample Pouch",
      metadata: {
        sample_number: "04",
        french_name: "Crête",
        grade: "Barista Premium Grade",
        harvest: "Spring/Early Summer",
        origin: "Tongren, Guizhou, China",
        elevation: "1,000–1,200m",
        tasting_notes: "Rich cocoa nibs, sweet grass, bold body, vibrant latte emulsion",
        net_wt: "20g (0.70 oz)",
      },
    },
    {
      title: "05 Summit / Sommet — Pinnacle Reserve Matcha (20g)",
      handle: "05-summit-matcha",
      subtitle: "Sample 05 · Single-Cultivar Reserve · Deep Umami & Cream",
      description:
        "The summit expression of Guirui’s ecological tea garden. Selected exclusively from the earliest single bud-and-leaf pluckings. Intense, velvety umami, zero bitterness, and an extraordinary lingering sweet aftertaste.",
      weight: 20,
      collection_id: samplesCol?.id,
      category_ids: [samplesCat?.id, ceremonialCat?.id].filter(Boolean) as string[],
      thumbnail: `${baseUrl}/images/products/05-summit-front.png`,
      images: [
        { url: `${baseUrl}/images/products/05-summit-front.png` },
        { url: `${baseUrl}/images/products/matcha-shared-back.png` },
      ],
      priceUsd: 24,
      priceCad: 32,
      sku: "GUI-SAMPLE-05",
      optionValue: "20g Sample Pouch",
      metadata: {
        sample_number: "05",
        french_name: "Sommet",
        grade: "Master Reserve Ceremonial",
        harvest: "First Pluck (Early Spring)",
        cultivar: "Qiancha 1 Heritage",
        origin: "Tongren, Guizhou, China",
        elevation: "1,200m Pinnacle",
        tasting_notes: "Concentrated umami, velvety cream, sweet pine, prolonged sweetness",
        net_wt: "20g (0.70 oz)",
      },
    },
    {
      title: "Qiancha No. 1 Ceremonial Reserve Matcha (30g Tin)",
      handle: "qiancha-1-ceremonial-matcha",
      subtitle: "Single-Cultivar Qiancha 1 · High Mountain Ceremonial Grade A · 30g Sealed Tin",
      description:
        "The flagship ceremonial matcha of Guirui Agricultural Estate. Shaded for 25 days in the pristine UNESCO biosphere of Mount Fanjingshan. Nitrogen-sealed in an airtight tin to protect vibrant chlorophyll and volatile aromatic esters. Hand-stone milled to perfection.",
      weight: 30,
      collection_id: ceremonialCol?.id,
      category_ids: [ceremonialCat?.id].filter(Boolean) as string[],
      thumbnail: `${baseUrl}/images/products/qiancha-ceremonial-tin.webp`,
      images: [
        { url: `${baseUrl}/images/products/qiancha-ceremonial-tin.webp` },
        { url: `${baseUrl}/images/products/matcha-shared-back.png` },
      ],
      priceUsd: 32,
      priceCad: 44,
      sku: "GUI-TIN-30G",
      optionValue: "30g Sealed Tin",
      metadata: {
        grade: "Ceremonial Grade A",
        cultivar: "Qiancha 1",
        origin: "Fanjingshan UNESCO Biosphere, Guizhou, China",
        packaging: "Gold-lined airtight metal tin with pull-tab seal",
        net_wt: "30g (1.06 oz)",
      },
    },
    {
      title: "06 Ember / Braise — Roasted Green Tea Powder (20g)",
      handle: "06-ember-hojicha",
      subtitle: "Sample 06 · High-Fire Roasted · Low Caffeine Hojicha",
      description:
        "Single-ingredient roasted green tea powder (Hojicha). Slow-roasted at high temperature over porcelain cylinders to produce a nutty, caramel, and smoky aroma with low caffeine. Perfect for afternoon hojicha lattes, gelato, and artisanal baking.",
      weight: 20,
      collection_id: hojichaCol?.id,
      category_ids: [hojichaCat?.id].filter(Boolean) as string[],
      thumbnail: `${baseUrl}/images/products/06-ember-front.png`,
      images: [
        { url: `${baseUrl}/images/products/06-ember-front.png` },
        { url: `${baseUrl}/images/products/matcha-shared-back.png` },
      ],
      priceUsd: 14,
      priceCad: 19,
      sku: "GUI-SAMPLE-06-HOJI",
      optionValue: "20g Sample Pouch",
      metadata: {
        sample_number: "06",
        french_name: "Braise",
        type: "Roasted Green Tea Powder (Hojicha)",
        roast_profile: "Medium-Dark Roast",
        origin: "Tongren, Guizhou, China",
        caffeine: "Naturally Low Caffeine",
        tasting_notes: "Toasted hazelnut, caramelized sugars, light woodsmoke",
        net_wt: "20g (0.70 oz)",
      },
    },
    {
      title: "Handcrafted Ceramic Chawan (Matcha Bowl)",
      handle: "handcrafted-ceramic-chawan",
      subtitle: "Artisan Glazed Stoneware · Wide Flat Base for Whisking",
      description:
        "Hand-thrown stoneware matcha bowl with a wide flat base and gentle curvature engineered for effortless whisking and rich microfoam. Food-safe, lead-free natural glaze with an earthy, organic tactile finish.",
      weight: 350,
      collection_id: teawareCol?.id,
      category_ids: [teawareCat?.id].filter(Boolean) as string[],
      thumbnail: `${baseUrl}/images/products/ceramic-chawan.webp`,
      images: [{ url: `${baseUrl}/images/products/ceramic-chawan.webp` }],
      priceUsd: 38,
      priceCad: 52,
      sku: "GUI-TEAW-CHAWAN",
      optionValue: "Standard Set",
      metadata: {
        material: "Stoneware Ceramic",
        diameter: "12.5 cm",
        height: "7.8 cm",
        capacity: "450 ml",
        care: "Hand wash only with warm water",
      },
    },
    {
      title: "Bamboo Chasen & Chashaku Whisk Set",
      handle: "bamboo-chasen-whisk-set",
      subtitle: "100-Prong Golden Bamboo Whisk + Carved Scoop",
      description:
        "Hand-split 100-prong golden bamboo whisk (Chasen) paired with a traditional curved bamboo scoop (Chashaku). Flexible, fine tines produce a velvety, lump-free crema in seconds.",
      weight: 80,
      collection_id: teawareCol?.id,
      category_ids: [teawareCat?.id].filter(Boolean) as string[],
      thumbnail: `${baseUrl}/images/products/bamboo-chasen.webp`,
      images: [{ url: `${baseUrl}/images/products/bamboo-chasen.webp` }],
      priceUsd: 25,
      priceCad: 34,
      sku: "GUI-TEAW-CHASEN",
      optionValue: "Standard Set",
      metadata: {
        material: "Natural White Bamboo",
        prongs: "100 Tines",
        includes: "1x Chasen Whisk, 1x Chashaku Bamboo Scoop",
        care: "Rinse under warm water, dry on ceramic whisk holder",
      },
    },
    {
      title: "The Guirui Ceremonial Matcha Ritual Kit",
      handle: "ceremonial-matcha-ritual-kit",
      subtitle: "Ceremonial Tin (30g) + Artisan Chawan + 100-Prong Chasen + Chashaku",
      description:
        "Everything needed to master the mindful art of Japanese tea ceremony at home. Includes our Qiancha No. 1 Ceremonial Tin (30g), Handcrafted Ceramic Chawan bowl, and 100-Prong Bamboo Chasen & Scoop in a presentation gift box.",
      weight: 550,
      collection_id: ceremonialCol?.id,
      category_ids: [ceremonialCat?.id, teawareCat?.id].filter(Boolean) as string[],
      thumbnail: `${baseUrl}/images/products/sample-flight-box.webp`,
      images: [
        { url: `${baseUrl}/images/products/sample-flight-box.webp` },
        { url: `${baseUrl}/images/products/qiancha-ceremonial-tin.webp` },
        { url: `${baseUrl}/images/products/ceramic-chawan.webp` },
        { url: `${baseUrl}/images/products/bamboo-chasen.webp` },
      ],
      priceUsd: 75,
      priceCad: 102,
      sku: "GUI-KIT-RITUAL",
      optionValue: "Standard Set",
      metadata: {
        box_contents:
          "1x Qiancha 1 Ceremonial Tin (30g), 1x Artisan Ceramic Chawan, 1x 100-prong Bamboo Chasen, 1x Bamboo Chashaku",
      },
    },
  ]

  // 11. Create Products with USD & CAD Prices
  logger.info(`Creating ${matchaProducts.length} Guirui Matcha & Teaware products with USD/CAD pricing...`)

  for (const prod of matchaProducts) {
    await createProductsWorkflow(container).run({
      input: {
        products: [
          {
            title: prod.title,
            handle: prod.handle,
            subtitle: prod.subtitle,
            description: prod.description,
            status: ProductStatus.PUBLISHED,
            thumbnail: prod.thumbnail,
            images: prod.images,
            weight: prod.weight,
            shipping_profile_id: shippingProfile.id,
            collection_id: prod.collection_id,
            category_ids: prod.category_ids,
            sales_channels: [{ id: salesChannel.id }],
            metadata: prod.metadata,
            options: [{ id: packagingOption!.id }],
            variants: [
              {
                title: prod.optionValue,
                sku: prod.sku,
                options: {
                  Packaging: prod.optionValue,
                },
                prices: [
                  { amount: prod.priceUsd, currency_code: "usd" },
                  { amount: prod.priceCad, currency_code: "cad" },
                ],
              },
            ],
          },
        ],
      },
    })
    logger.info(`✓ Created product: ${prod.title} ($${prod.priceUsd} USD / $${prod.priceCad} CAD)`)
  }

  // 12. Re-index inventory levels
  const { data: allInventoryItems } = await query.graph({
    entity: "inventory_item",
    fields: ["id"],
  })

  const { data: existingLevels } = await query.graph({
    entity: "inventory_level",
    fields: ["inventory_item_id"],
    filters: { location_id: stockLocation.id },
  })

  const stockedItemIds = new Set(existingLevels.map((l) => l.inventory_item_id))
  const unstockedItems = allInventoryItems.filter((i) => !stockedItemIds.has(i.id))

  if (unstockedItems.length > 0) {
    logger.info(`Stocking ${unstockedItems.length} unstocked inventory items...`)
    await createInventoryLevelsWorkflow(container).run({
      input: {
        inventory_levels: unstockedItems.map((item) => ({
          location_id: stockLocation.id,
          stocked_quantity: 100000,
          inventory_item_id: item.id,
        })),
      },
    })
  }

  logger.info("==> Successfully completed Guirui Matcha North American setup!")
}
