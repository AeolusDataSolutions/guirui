/**
 * Brand facts and claims in one place, so copy stays consistent and the
 * organic claim can only appear when the certificate exists.
 *
 * See docs/brand-claims.md before adding any new claim.
 */

/**
 * Organic switch. Keep false until the USDA NOP / Canada COR certificate is
 * issued: in the US and Canada only certified operations may label or
 * represent products as organic. Flipping it needs a rebuild because these
 * are NEXT_PUBLIC_ variables.
 */
export const organic = {
  certified: process.env.NEXT_PUBLIC_ORGANIC_CERTIFIED === "true",
  certifier: process.env.NEXT_PUBLIC_ORGANIC_CERTIFIER || "",
  certificateId: process.env.NEXT_PUBLIC_ORGANIC_CERTIFICATE_ID || "",
}

/** "staging" turns off search indexing and shows a banner. */
export const isStaging = process.env.NEXT_PUBLIC_DEPLOY_ENV === "staging"

export const brand = {
  name: "Guirui Matcha",
  wordmarkPath: "/images/brand/guirui-wordmark.svg",
  domain: "guiruimatcha.com",
  email: "hello@guiruimatcha.com",
  wholesaleEmail: "cafes@guiruimatcha.com",
  legalName: "Guizhou Gui Rui Agricultural Development Co., Ltd.",
  importer: "Easterlies Trading LLC, California",
  /** The company customers buy from. */
  seller: {
    name: "Easterlies Trading LLC",
    /**
     * Street address shown on the Terms and Privacy pages and at checkout.
     * California (Bus. & Prof. Code 17538) and Ontario require it before payment;
     * a PO box is not enough. Blank until the owner confirms which to publish.
     */
    address: "",
  },
  position:
    "Rare matcha from a small, independent farm inside Fanjing Mountain, a UNESCO World Heritage Site in Guizhou, China.",
  tagline: "Home Grown.",
  farming: organic.certified
    ? "Certified organic, farmed by hand in small batches."
    : "Sustainably farmed by hand, in small batches.",
  /** Short label for proof strips and spec tables. */
  farmingShort: organic.certified ? "Certified Organic" : "Sustainably farmed",
  farmDescriptor: organic.certified
    ? "small, independent organic farm"
    : "small, independent farm",
}

export const fanjingshan = {
  name: "Fanjing Mountain",
  chineseName: "Fanjingshan",
  province: "Guizhou, China",
  heritageYear: 2018,
  biosphereYear: 1986,
  heritageLine: "UNESCO World Heritage Site since 2018",
}

/** Grams of powder in one serving, used for per-serving pricing. */
export const GRAMS_PER_SERVING = 2

export const photos = {
  teaGarden: "/images/guirui/tea-garden.webp",
  teaGardenAerial: "/images/guirui/tea-garden-aerial.webp",
  teaGardenMist: "/images/guirui/tea-garden-mist.webp",
  teaTreesInMist: "/images/guirui/tea-trees-in-mist.webp",
  threeHearts: "/images/guirui/three-hearts.webp",
  teaGardenLandscape: "/images/guirui/tea-garden-landscape.webp",
  teaGardenFarm: "/images/guirui/tea-garden-farm.webp",
  pickerStrawHat: "/images/guirui/picker-straw-hat.webp",
  pickersAmongRows: "/images/guirui/pickers-among-rows.webp",
  handsAmongTea: "/images/guirui/hands-among-tea.webp",
  basketYoungLeaves: "/images/guirui/basket-of-young-leaves.webp",
  basketLeaves: "/images/guirui/basket-of-leaves.webp",
  harvestLeaves: "/images/guirui/harvest-leaves-in-hand.webp",
  harvestPickers: "/images/guirui/harvest-tea-pickers.webp",
  shadedRows: "/images/guirui/tea-garden-shaded-rows.webp",
  leavesUnderNetting: "/images/guirui/tea-leaves-under-netting.webp",
  sifting: "/images/guirui/sifting.webp",
  whisking: "/images/guirui/whisking.webp",
  whiskInFoam: "/images/guirui/whisk-in-foam.webp",
  hojichaPowder: "/images/guirui/hojicha-powder.webp",
  icedLatte: "/images/guirui/iced-latte.webp",
  latteSwirl: "/images/guirui/matcha-latte-swirl.webp",
  caveOverlook: "/images/fanjingshan/cave-overlook.webp",
  summitTemple: "/images/fanjingshan/summit-temple.webp",
  cliffPavilion: "/images/fanjingshan/cliff-pavilion.webp",
  summitAerial: "/images/fanjingshan/summit-aerial.webp",
  redClouds: "/images/fanjingshan/red-clouds-golden-summit.webp",
  seaOfClouds: "/images/fanjingshan/sea-of-clouds.webp",
  twinPeaks: "/images/fanjingshan/twin-peaks-in-mist.webp",
}

/** Tea packaging materials. Claims here must pass docs/brand-claims.md (Packaging). */
export const packaging = {
  headline: "Keep the tin. Refill the tea.",
  summary:
    "Our tea packaging is made to be reused or recycled. The tin is stainless steel and made to keep. Each refill is an all-metal cartridge. Orders ship in a cardboard box with a cardboard insert and no plastic fill.",
  materials: [
    {
      part: "Refillable tin",
      material: "Stainless steel",
      disposal: "Keep it and refill it. If you ever retire it, take it to scrap-metal recycling.",
    },
    {
      part: "30 g refill cartridge",
      material: "Aluminium can, metal inner lid and aluminium foil seal",
      disposal: "Press the foil seal into the empty can, then recycle it with your metal cans.",
    },
    {
      part: "Shipping box and insert",
      material: "Cardboard box with a die-cut corrugated cardboard insert",
      disposal: "Flatten both and recycle them with cardboard.",
    },
  ],
  localNote: "Recycling rules vary by area, so check your local program.",
} as const
