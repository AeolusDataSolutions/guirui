export type GlossaryCategory =
  | "Tea & Harvest"
  | "Craft & Milling"
  | "Brewing"
  | "Teaware"

export type GlossaryTerm = {
  id: string
  term: string
  reading?: string
  category: GlossaryCategory
  definition: string
  relatedHref?: string
  relatedLabel?: string
}

export const GLOSSARY_TERMS: readonly GlossaryTerm[] = [
  {
    id: "astringency",
    term: "Astringency",
    category: "Tea & Harvest",
    definition:
      "A brisk, drying sensation on the tongue caused by tea catechins. Shade-growing reduces astringency by slowing catechin formation, while cooler brewing water (around 75°C) keeps it gentle in the bowl.",
    relatedHref: "/journal/why-does-matcha-taste-bitter",
    relatedLabel: "Why matcha tastes bitter",
  },
  {
    id: "camellia-sinensis",
    term: "Camellia sinensis",
    reading: "茶树",
    category: "Tea & Harvest",
    definition:
      "The evergreen tea plant whose leaves are used to make green tea, matcha, hojicha, oolong, and black tea. Small-leaf varieties (Camellia sinensis var. sinensis) are favoured for matcha because their leaves develop high umami and mild sweetness under shade.",
    relatedHref: "/journal/tea-species-for-matcha-camellia-sinensis",
    relatedLabel: "What tea species make matcha",
  },
  {
    id: "ceremonial-matcha",
    term: "Ceremonial matcha",
    category: "Tea & Harvest",
    definition:
      "An informal trade term for vibrant, finely milled first-harvest matcha intended to be whisked straight with water as usucha or koicha. There is no legal standard behind the label, so harvest season, particle size, and origin matter more than the word on the tin.",
    relatedHref: "/journal/how-matcha-is-graded",
    relatedLabel: "How matcha is graded",
  },
  {
    id: "chashaku",
    term: "Chashaku",
    reading: "茶杓",
    category: "Teaware",
    definition:
      "A slender, steam-bent bamboo scoop used to portion powdered tea into a bowl. One heaped chashaku holds roughly 1 to 1.5 grams of sifted matcha, so everyday usucha uses about one generous scoop (2 g).",
    relatedHref: "/journal/essential-matcha-tools-guide",
    relatedLabel: "Essential matcha tools",
  },
  {
    id: "chasen",
    term: "Chasen",
    reading: "茶筅",
    category: "Teaware",
    definition:
      "A hand-split bamboo whisk carved from a single piece of cured bamboo with 48 to 120 fine prongs. Its flexible tines suspend matcha powder in water and trap air into microfoam.",
    relatedHref: "/journal/how-to-choose-a-matcha-whisk-chasen",
    relatedLabel: "How to choose a chasen",
  },
  {
    id: "chawan",
    term: "Chawan",
    reading: "茶碗",
    category: "Teaware",
    definition:
      "A wide, sturdy tea bowl designed for whisking powdered tea. A broad, gently curved floor gives the bamboo whisk room to move back and forth without hitting steep walls.",
    relatedHref: "/journal/how-to-choose-a-chawan",
    relatedLabel: "How to choose a chawan",
  },
  {
    id: "cold-whisk",
    term: "Cold-whisked matcha",
    category: "Brewing",
    definition:
      "Whisking sifted matcha directly in cold water or cold milk rather than starting with hot water. It produces a crisp, light-bodied drink with softer bitterness and requires thorough sifting so the powder disperses smoothly.",
    relatedHref: "/brew/cold-whisked-matcha",
    relatedLabel: "Cold-whisked matcha recipe",
  },
  {
    id: "cultivar",
    term: "Cultivar",
    category: "Tea & Harvest",
    definition:
      "A named, propagated variety of Camellia sinensis selected for specific leaf colour, harvest timing, aroma, and umami balance. Single-cultivar matcha highlights one distinct flavour profile, while blends balance multiple harvests or cultivars.",
    relatedHref: "/journal/matcha-cultivars-explained",
    relatedLabel: "Matcha cultivars explained",
  },
  {
    id: "diancha",
    term: "Diancha",
    reading: "点茶",
    category: "Tea & Harvest",
    definition:
      "The Song-dynasty Chinese method of grinding steamed tea into fine powder and whisking it with hot water in a dark-glazed bowl until crowned with white foam. Introduced to Japan in 1191, diancha is the direct ancestor of modern matcha.",
    relatedHref: "/journal/whisked-tea-song-china",
    relatedLabel: "Whisked tea in Song China",
  },
  {
    id: "fanjingshan",
    term: "Fanjing Mountain",
    reading: "梵净山 · Fanjingshan",
    category: "Tea & Harvest",
    definition:
      "A mist-wrapped mountain range in Guizhou, southwest China, designated a UNESCO Biosphere Reserve in 1986 and a UNESCO World Heritage Site in 2018. Guirui Matcha is grown inside this protected mountain environment.",
    relatedHref: "/origin",
    relatedLabel: "Our origin on Fanjing Mountain",
  },
  {
    id: "first-harvest",
    term: "First harvest",
    reading: "春茶 / Ichibancha",
    category: "Tea & Harvest",
    definition:
      "The year's opening spring flush of young tea shoots, richest in sweet amino acids stored over winter. First-harvest leaves yield the smoothest, most rounded ceremonial matcha.",
    relatedHref: "/journal/first-harvest-vs-second-harvest-matcha",
    relatedLabel: "First vs. second harvest matcha",
  },
  {
    id: "funmatsu-cha",
    term: "Funmatsu-cha",
    reading: "粉末茶",
    category: "Craft & Milling",
    definition:
      "Powdered unshaded green tea (such as ground sencha) used as an everyday dissolved tea rather than whisked matcha. Because the leaves are not shaded or deveined, funmatsu-cha tastes sharper, coarser, and more yellow-green.",
    relatedHref: "/journal/matcha-vs-green-tea-powder",
    relatedLabel: "Matcha vs. green tea powder",
  },
  {
    id: "gogumi",
    term: "Gogumi",
    reading: "合組",
    category: "Craft & Milling",
    definition:
      "Traditional tea blending by a tea master, combining tencha from different cultivars, gardens, or lots to achieve a consistent year-round house flavour.",
    relatedHref: "/journal/single-origin-vs-blended-matcha",
    relatedLabel: "Single-origin vs. blended matcha",
  },
  {
    id: "guizhou-matcha",
    term: "Guizhou matcha",
    reading: "贵州抹茶",
    category: "Tea & Harvest",
    definition:
      "Shaded, finely milled powdered green tea grown in Guizhou province in southwest China, where high elevation, frequent mist, and mineral mountain soil suit tender spring leaves.",
    relatedHref: "/journal/guizhou-matcha-old-tea-province",
    relatedLabel: "Guizhou matcha story",
  },
  {
    id: "hojicha",
    term: "Hojicha",
    reading: "焙じ茶",
    category: "Tea & Harvest",
    definition:
      "Roasted green tea leaves, ground into a fine powder for whisking. Darker roasts lean caramel and cocoa; lighter roasts keep a brighter golden-green hue and preserve the fresh green tea character alongside gentle toasted-grain warmth.",
    relatedHref: "/journal/what-is-hojicha",
    relatedLabel: "What is hojicha",
  },
  {
    id: "ichibancha",
    term: "Ichibancha",
    reading: "一番茶",
    category: "Tea & Harvest",
    definition:
      "The Japanese term for the first spring harvest of tea leaves, prized for delicate texture, vibrant colour, and savoury umami sweetness.",
    relatedHref: "/journal/first-harvest-vs-second-harvest-matcha",
    relatedLabel: "First vs. second harvest matcha",
  },
  {
    id: "jian-ware",
    term: "Jian ware",
    reading: "建盏 · Tenmoku",
    category: "Teaware",
    definition:
      "Dark iron-glazed stoneware tea bowls crafted in Fujian during the Song dynasty. Their deep black and hare's-fur glazes were prized for showing off the bright foam of whisked diancha.",
    relatedHref: "/journal/history-of-the-chawan",
    relatedLabel: "History of the chawan",
  },
  {
    id: "katakuchi",
    term: "Katakuchi",
    reading: "片口",
    category: "Teaware",
    definition:
      "A matcha bowl shaped with a pinched pouring spout on one rim. It gives you the wide whisking floor of a chawan while making it clean and easy to pour whisked shots over ice or milk.",
    relatedHref: "/journal/spouted-katakuchi-vs-traditional-chawan",
    relatedLabel: "Spouted bowl vs. traditional chawan",
  },
  {
    id: "koicha",
    term: "Koicha",
    reading: "濃茶",
    category: "Brewing",
    definition:
      "Thick ceremonial tea made with double the matcha (4 g) and half the water (30–40 ml at 70°C), kneaded slowly with a whisk rather than beaten into foam.",
    relatedHref: "/brew/koicha",
    relatedLabel: "How to make koicha",
  },
  {
    id: "kusenaoshi",
    term: "Kusenaoshi",
    reading: "くせ直し",
    category: "Teaware",
    definition:
      "A ceramic whisk stand shaped to support a damp bamboo chasen upright as it air-dries, keeping its outer tines curved inward and preventing moisture from pooling inside the handle.",
    relatedHref: "/journal/how-to-clean-and-maintain-a-matcha-whisk",
    relatedLabel: "How to maintain a whisk",
  },
  {
    id: "l-theanine",
    term: "L-theanine",
    category: "Tea & Harvest",
    definition:
      "A natural amino acid abundant in shade-grown spring tea leaves that gives fine matcha its savoury broth-like umami and soft sweetness.",
    relatedHref: "/journal/why-shade-growing-matters-for-matcha",
    relatedLabel: "Why shade-growing matters",
  },
  {
    id: "microfoam",
    term: "Microfoam",
    category: "Brewing",
    definition:
      "The tight, velvety layer of tiny bubbles across the surface of a well-whisked bowl of usucha, formed by brisk W-shaped wrist strokes followed by a slow finishing swirl.",
    relatedHref: "/journal/w-and-m-whisking-motion-for-microfoam",
    relatedLabel: "W and M whisking motion",
  },
  {
    id: "micron",
    term: "Micron (µm)",
    category: "Craft & Milling",
    definition:
      "One thousandth of a millimetre, used to measure how finely matcha powder is milled. Ceremonial grades are typically milled to 5–15 µm so the particles stay suspended on the palate without feeling gritty.",
    relatedHref: "/journal/stone-milling-vs-fine-milling-matcha",
    relatedLabel: "Stone milling vs. fine milling",
  },
  {
    id: "shading",
    term: "Shading",
    category: "Craft & Milling",
    definition:
      "Covering tea bushes with dark netting for weeks before harvest to reduce direct sunlight. In shade, the leaf boosts chlorophyll and preserves L-theanine rather than converting it into bitter catechins.",
    relatedHref: "/journal/why-shade-growing-matters-for-matcha",
    relatedLabel: "Why shade-growing matters",
  },
  {
    id: "single-origin",
    term: "Single-origin matcha",
    category: "Tea & Harvest",
    definition:
      "Matcha milled exclusively from leaves harvested in one defined tea garden or estate rather than pooled across regions, allowing soil, elevation, and local craft to show clearly in the cup.",
    relatedHref: "/journal/single-origin-vs-blended-matcha",
    relatedLabel: "Single-origin vs. blended matcha",
  },
  {
    id: "tencha",
    term: "Tencha",
    reading: "碾茶",
    category: "Craft & Milling",
    definition:
      "Shade-grown green tea leaves that have been steamed, air-dried without rolling, and stripped of stems and veins before milling. Tencha is the essential raw leaf from which true matcha is milled.",
    relatedHref: "/journal/what-is-tencha",
    relatedLabel: "What is tencha",
  },
  {
    id: "umami",
    term: "Umami",
    reading: "旨味",
    category: "Tea & Harvest",
    definition:
      "The savoury, brothy fifth taste prized in shade-grown spring matcha. Rich umami rounds out green tea's natural briskness and leaves a lingering sweetness.",
    relatedHref: "/journal/why-shade-growing-matters-for-matcha",
    relatedLabel: "Why shade-growing matters",
  },
  {
    id: "usucha",
    term: "Usucha",
    reading: "薄茶",
    category: "Brewing",
    definition:
      "The everyday bowl of thin matcha whisked with 2 g sifted powder and 70 ml of 75°C water for 15–20 seconds until bright, smooth, and topped with fine foam.",
    relatedHref: "/brew/usucha",
    relatedLabel: "How to make usucha",
  },
]
