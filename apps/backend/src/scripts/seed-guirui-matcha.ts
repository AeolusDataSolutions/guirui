import {
  createCollectionsWorkflow,
  createInventoryLevelsWorkflow,
  createProductCategoriesWorkflow,
  createProductOptionsWorkflow,
  createProductsWorkflow,
  deleteProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  ContainerRegistrationKeys,
  MedusaError,
  ProductStatus,
} from "@medusajs/framework/utils"
import type { ExecArgs } from "@medusajs/framework/types"

export default async function seedGuiruiMatcha({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  logger.info("==> Starting Guirui Matcha catalog seeding...")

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
    fields: ["id"],
  })
  const { data: stores } = await query.graph({
    entity: "store",
    fields: ["id", "supported_currencies.currency_code"],
  })

  const salesChannel = salesChannels[0]
  const shippingProfile = shippingProfiles[0]
  const stockLocation = stockLocations[0]

  if (!salesChannel || !shippingProfile || !stockLocation) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Required prerequisite (salesChannel, shippingProfile, stockLocation) missing."
    )
  }

  // 2. Remove old demo clothing products if they exist
  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
  })

  const demoClothingHandles = ["t-shirt", "sweatshirt", "sweatpants", "shorts"]
  const productsToDelete = existingProducts.filter((p) =>
    demoClothingHandles.includes(p.handle)
  )

  if (productsToDelete.length > 0) {
    logger.info(`Deleting ${productsToDelete.length} obsolete demo clothing product(s)...`)
    await deleteProductsWorkflow(container).run({
      input: {
        ids: productsToDelete.map((p) => p.id),
      },
    })
  }

  // 3. Create or fetch Collections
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

  // 4. Create or fetch Categories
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

  // 5. Shared Product Option: Packaging / Size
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

  // 6. Guirui Matcha Catalog Definitions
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
      priceEur: 14,
      priceUsd: 15,
      sku: "GUI-SAMPLE-01",
      optionValue: "20g Sample Pouch",
      metadata: {
        sample_number: "01",
        french_name: "Brume",
        grade: "Ceremonial Grade A",
        harvest: "First Flush (Spring)",
        cultivar: "Qiancha 1 (黔茶1号)",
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
      priceEur: 16,
      priceUsd: 18,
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
      priceEur: 14,
      priceUsd: 15,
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
      priceEur: 12,
      priceUsd: 14,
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
      priceEur: 22,
      priceUsd: 24,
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
      subtitle: "黔茶1号 · High Mountain Ceremonial Grade A · 30g Sealed Tin",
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
      priceEur: 28,
      priceUsd: 32,
      sku: "GUI-TIN-30G",
      optionValue: "30g Sealed Tin",
      metadata: {
        grade: "Ceremonial Grade A",
        cultivar: "Qiancha 1 (黔茶1号)",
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
        "Single-ingredient roasted green tea powder (焙茶粉). Slow-roasted at high temperature over porcelain cylinders to produce a nutty, caramel, and smoky aroma with low caffeine. Perfect for afternoon hojicha lattes, gelato, and artisanal baking.",
      weight: 20,
      collection_id: hojichaCol?.id,
      category_ids: [hojichaCat?.id].filter(Boolean) as string[],
      thumbnail: `${baseUrl}/images/products/06-ember-front.png`,
      images: [
        { url: `${baseUrl}/images/products/06-ember-front.png` },
        { url: `${baseUrl}/images/products/matcha-shared-back.png` },
      ],
      priceEur: 12,
      priceUsd: 14,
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
      priceEur: 34,
      priceUsd: 38,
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
        "Hand-split 100-prong golden bamboo whisk (Chasen / 茶筅) paired with a traditional curved bamboo scoop (Chashaku / 茶杓). Flexible, fine tines produce a velvety, lump-free crema in seconds.",
      weight: 80,
      collection_id: teawareCol?.id,
      category_ids: [teawareCat?.id].filter(Boolean) as string[],
      thumbnail: `${baseUrl}/images/products/bamboo-chasen.webp`,
      images: [{ url: `${baseUrl}/images/products/bamboo-chasen.webp` }],
      priceEur: 22,
      priceUsd: 25,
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
      priceEur: 68,
      priceUsd: 75,
      sku: "GUI-KIT-RITUAL",
      optionValue: "Standard Set",
      metadata: {
        box_contents:
          "1x Qiancha 1 Ceremonial Tin (30g), 1x Artisan Ceramic Chawan, 1x 100-prong Bamboo Chasen, 1x Bamboo Chashaku",
      },
    },
  ]

  // 7. Upsert Products
  const { data: currentProducts } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
  })

  const currentHandles = new Set(currentProducts.map((p) => p.handle))
  const newProducts = matchaProducts.filter((p) => !currentHandles.has(p.handle))

  if (newProducts.length > 0) {
    logger.info(`Creating ${newProducts.length} Guirui Matcha & Teaware product(s)...`)

    for (const prod of newProducts) {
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
                    { amount: prod.priceEur, currency_code: "eur" },
                    { amount: prod.priceUsd, currency_code: "usd" },
                  ],
                },
              ],
            },
          ],
        },
      })
      logger.info(`✓ Created product: ${prod.title}`)
    }
  } else {
    logger.info("All Guirui Matcha products already exist.")
  }

  // 8. Re-index inventory levels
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

  logger.info("==> Successfully seeded Guirui Matcha & Teaware catalog!")
}
