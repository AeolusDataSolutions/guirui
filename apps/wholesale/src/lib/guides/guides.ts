export type GuideBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "list"; items: string[] }
  | { type: "callout"; title: string; text: string }
  | { type: "table"; caption?: string; headers: string[]; rows: string[][] }
  | { type: "cta"; href: string; label: string }

export type GuideFaq = {
  q: string
  a: string
}

export type WholesaleGuide = {
  slug: string
  title: string
  dek: string
  metaDescription: string
  /** YYYY-MM-DD */
  publishedAt: string
  readMinutes: number
  hero: { src: string; alt: string }
  blocks: GuideBlock[]
  faq: GuideFaq[]
}

export const WHOLESALE_GUIDES: readonly WholesaleGuide[] = [
  {
    slug: "bulk-matcha-buying-guide-cafes",
    title: "Bulk matcha buying guide for cafés, bakeries and tea bars",
    dek: "What to evaluate before ordering 1 kg bags: harvest season, particle size, sample testing in your milk, and freshness planning.",
    metaDescription:
      "A practical bulk matcha buying guide for US and Canadian cafés: evaluate harvest season, micron size, 1 kg bag freshness, and sample testing.",
    publishedAt: "2026-12-02",
    readMinutes: 5,
    hero: {
      src: "/images/guides/bulk-matcha-buying-guide-cafes.webp",
      alt: "Song-style painting of mist-wrapped terraced tea gardens below Fanjing Mountain with woven baskets of spring tea leaves",
    },
    blocks: [
      {
        type: "p",
        text: "When you buy 1 kg bags for a café bar or bakery, generic grade labels like 'ceremonial AAA' tell you almost nothing about how the powder will taste inside 200 ml of cold oat milk. A tea that drinks smoothly in plain hot water can disappear behind sweetened plant milk, while a coarse summer leaf can leave a chalky, bitter tail that forces baristas to lean on vanilla syrup. At our family's tea garden on Fanjing Mountain in Guizhou, we grow, shade, pick, steam, dry, and mill our own tea, so we prefer to talk in plain specs: harvest season, particle size in microns, and how a bag behaves during a real morning rush.",
      },
      {
        type: "h2",
        text: "Harvest season and micron size",
      },
      {
        type: "p",
        text: "Two numbers explain most of what happens in the cup. First is the harvest. First-harvest spring leaves carry natural sweetness, rounded body, and a soft finish that holds up in straight water or unsweetened milk. Blends that draw from first or second harvests bring firmer structure and briskness, which helps the tea cut through heavy dairy, rich barista oat milks, and caramelised pastry glazes without vanishing.",
      },
      {
        type: "p",
        text: "Second is particle size. We mill by machine to specific micron ranges rather than guessing: 5–10 µm for our finest straight-tea grades, 10–15 µm for daily café milk service, and 15–25 µm for high-volume lattes and bakery work. Finer powders (5–15 µm) stay suspended longer in iced drinks and whisk into a tight, glossy microfoam with less effort. Coarser 15–25 µm milling is practical and economical when the powder is folded into buttercream, choux pastry, or syruped iced lattes.",
      },
      {
        type: "table",
        caption: "Wholesale matcha evaluation checklist",
        headers: ["Criterion", "What to check", "Why it matters on bar"],
        rows: [
          [
            "Harvest timing",
            "First harvest vs. first or second harvest",
            "First harvest brings soft sweetness; brisker harvests cut heavy milk cleanly",
          ],
          [
            "Particle size",
            "5–15 µm vs. 15–25 µm",
            "Finer powder suspends longer in iced drinks without settling or grit",
          ],
          [
            "Pack size",
            "1 kg foil-sealed bags",
            "Lets you open one active bar bag at a time and finish it while vivid",
          ],
          [
            "Sample tasting",
            "6 × 20 g test flight before 1 kg orders",
            "Lets your baristas test hot, iced, and straight bowls in-house",
          ],
        ],
      },
      {
        type: "h2",
        text: "Testing grades in your actual bar milk",
      },
      {
        type: "p",
        text: "Never choose a house matcha from a hot-water cupping alone if 85% of your tickets are iced oat lattes. Different milks buffer tea very differently: whole dairy softens astringency with butterfat, oat milk adds starch sweetness and body, and almond milk leaves tea edges exposed. Line up three or four grades side by side using the exact milk, ice ratio, water temperature (75°C), and house syrup you already pour. Taste each drink at first sip and again ten minutes later once the ice has melted slightly.",
      },
      {
        type: "h2",
        text: "1 kg bag rotation and bar storage",
      },
      {
        type: "p",
        text: "A 1 kg bag yields 333 drinks at a 3 g latte dose or 400 drinks at 2.5 g. If your café sells 25 to 35 matchas a day, one bag turns over in ten to fourteen days—right inside the window where colour and aroma stay bright. Keep unopened bags in a cool, dark pantry away from ovens and dishwashers. On bar, decant only a single day's service tin rather than scooping repeatedly from the main bag. Espresso steam, group-head heat, and direct window light are the fastest ways to clump open powder and dull its green hue, so keep the service tin lidded between tickets.",
      },
      {
        type: "h2",
        text: "Start with the 6 × 20 g sample box",
      },
      {
        type: "p",
        text: "Once your wholesale account is approved, you can order one free 6 × 20 g sample box (you pay shipping) to run an in-house tasting with your baristas and pastry team. Each box includes 20 g pouches of all five matcha grades—01 Mist through 05 Summit—plus our roasted hojicha, giving you enough tea to pull roughly six to eight test drinks per pouch before committing to 1 kg bags.",
      },
      { type: "cta", href: "/apply", label: "Apply for a wholesale account" },
    ],
    faq: [
      {
        q: "How many drinks does a 1 kg wholesale matcha bag serve?",
        a: "At 3 g per 12 oz iced latte, one 1 kg bag yields 333 drinks. At 2.5 g per 8 oz hot latte it yields 400 drinks, and at 2 g per straight usucha bowl it yields 500 servings.",
      },
      {
        q: "How should cafés store opened 1 kg matcha bags?",
        a: "Squeeze excess air out, seal the foil bag tightly, and keep it in a cool, dark cupboard away from espresso steam and sunlight. Scoop a single shift's portion into a lidded bar tin so the main bag stays closed.",
      },
      {
        q: "What is included in the wholesale sample box?",
        a: "Approved café, bakery, and tea bar accounts can order one free 6 × 20 g sample box (you pay shipping) containing 20 g each of 01 Mist, 02 Dew, 03 Grove, 04 Ridge, 05 Summit, and Roasted Hojicha.",
      },
    ],
  },
  {
    slug: "choosing-wholesale-matcha-grades-01-to-05",
    title: "Choosing between wholesale grades 01 Mist through 05 Summit",
    dek: "How harvest season and 5–25 µm milling map across lattes, iced pours, straight usucha, and bakery production.",
    metaDescription:
      "Compare Guirui wholesale matcha grades 01 Mist through 05 Summit by harvest season, particle size (5–25 µm), flavour profile, and café menu application.",
    publishedAt: "2026-10-28",
    readMinutes: 5,
    hero: {
      src: "/images/guides/choosing-wholesale-matcha-grades-01-to-05.webp",
      alt: "Song-style botanical study of three distinct tea twigs beside three porcelain tasting cups of jade-green matcha",
    },
    blocks: [
      {
        type: "p",
        text: "All five of our wholesale matchas—01 Mist through 05 Summit—are single-origin, single-cultivar tea grown and milled by our family on Fanjing Mountain in Guizhou. Because every grade comes from the same mountain garden rather than blended broker lots, the differences between 01 and 05 are clean and predictable: harvest timing and how finely the leaf is milled. Choosing the right grade is less about chasing the highest number and more about matching tea structure to what else is in the cup or mixing bowl.",
      },
      {
        type: "h2",
        text: "How the five grades taste and behave",
      },
      {
        type: "p",
        text: "01 Mist (first or second harvest, 15–25 µm) has an assertive, brisk tea backbone that stays unmistakably green and tea-forward inside sweetened iced lattes, vanilla or strawberry milk specials, whipped creams, and baked goods. 02 Dew (first or second harvest, 10–15 µm) is our everyday café workhorse: finer milling gives it a silkier suspension in cold milk, while balanced body and gentle natural sweetness work across both hot 8 oz lattes and 12 oz iced pours.",
      },
      {
        type: "p",
        text: "03 Grove (first harvest, 10–15 µm) is the same tea we tin for our retail Ceremonial Matcha. Picking only the spring harvest softens the edges, bringing creamy texture and clean umami that shines in unsweetened oat lattes and straight usucha bowls. 04 Ridge (first harvest, 5–10 µm) steps down to ultra-fine milling, producing thick microfoam, bright jade colour, and a lingering sweet finish built for dedicated tea bars. 05 Summit (first harvest, 5–10 µm) is our flagship spring selection, reserved for straight usucha, thick koicha service, and quiet tasting flights where nothing stands between the leaf and warm water.",
      },
      {
        type: "table",
        caption: "Guirui wholesale matcha grades 01–05",
        headers: ["Grade", "Harvest", "Particle size", "Flavour & menu role"],
        rows: [
          [
            "01 Mist",
            "First or second",
            "15–25 µm",
            "Brisk, structured; bakery production, syrups, and flavoured iced lattes",
          ],
          [
            "02 Dew",
            "First or second",
            "10–15 µm",
            "Balanced, smooth; house hot and iced café matcha lattes",
          ],
          [
            "03 Grove",
            "First harvest",
            "10–15 µm",
            "Creamy, soft finish; unsweetened lattes and straight usucha bowls",
          ],
          [
            "04 Ridge",
            "First harvest",
            "5–10 µm",
            "Silky, lingering sweetness; specialty tea bar usucha and pure iced bowls",
          ],
          [
            "05 Summit",
            "First harvest",
            "5–10 µm",
            "Deep, rounded; flagship tasting bowls and thick koicha service",
          ],
        ],
      },
      {
        type: "h2",
        text: "The two-bag house setup",
      },
      {
        type: "p",
        text: "Most coffee bars we partner with run a simple two-bag setup rather than stocking all five grades at once. They pour 02 Dew as the everyday latte base—where its 10–15 µm grind dissolves cleanly and keeps drink cost predictable—and keep a second 1 kg bag of 03 Grove or 04 Ridge on the bar for guests who order straight matcha with water, sparkling tonic, or unsweetened oat milk. If your café also runs an in-house bakery programme, pairing 01 Mist for pastry doughs and fillings with 02 Dew on espresso bar keeps food-cost math tidy without sacrificing latte texture.",
      },
      {
        type: "h2",
        text: "Bridging café pours and retail tins",
      },
      {
        type: "p",
        text: "Because 03 Grove is identical to our retail Ceremonial tin, cafés that serve 03 Grove on bar can also stock the retail tin on their shelf with a straightforward story: the tea guests just drank is the exact tea they can take home. Before locking in your menu, order our free 6 × 20 g sample box (you pay shipping) and taste 01 through 05 side by side in your own pitchers.",
      },
      { type: "cta", href: "/apply", label: "Apply to order a 6 × 20 g sample box" },
    ],
    faq: [
      {
        q: "Are all five wholesale matchas single origin?",
        a: "Yes. Every grade from 01 Mist through 05 Summit is single-origin, single-cultivar tea grown, shaded, picked, and milled by our family on Fanjing Mountain in Guizhou.",
      },
      {
        q: "Which grade should a high-volume coffee shop start with?",
        a: "Start with 02 Dew for your house hot and iced lattes. If you also serve straight matcha over water or unsweetened plant milk, add a bag of 03 Grove or 04 Ridge alongside it.",
      },
      {
        q: "Can 01 Mist be used for both drinks and baking?",
        a: "Yes. Its 15–25 µm milling and brisk first-or-second-harvest character hold up well in cookies, sponge cakes, pastry creams, and sweetened iced lattes.",
      },
    ],
  },
  {
    slug: "cafe-matcha-bar-workflow",
    title: "Café matcha workflow: batching concentrates vs. whisking to order",
    dek: "Two reliable bar setups that keep green colour vivid, eliminate clumps, and keep morning ticket times fast.",
    metaDescription:
      "Design a fast café matcha bar workflow: compare whisking to order vs. cold-batching concentrates for rush service without losing bright green colour.",
    publishedAt: "2026-09-23",
    readMinutes: 5,
    hero: {
      src: "/images/guides/cafe-matcha-bar-workflow.webp",
      alt: "Warm milk poured from a white porcelain ewer into bright jade-green whisked matcha",
    },
    blocks: [
      {
        type: "p",
        text: "Matcha tickets slow down a coffee bar for two avoidable reasons: baristas fighting dry clumps mid-rush, or pulling scalding water from the espresso group head because the kettle isn't set up. Once your station is arranged properly, a matcha latte takes no longer than pulling and steaming a flat white. Most busy cafés settle into one of two workflows depending on ticket volume and bar layout.",
      },
      {
        type: "h2",
        text: "Whisk-to-order vs. chilled morning concentrate",
      },
      {
        type: "p",
        text: "Whisking to order in a spouted katakuchi bowl gives the brightest aroma, freshest microfoam, and zero end-of-shift waste. Sift 2.5–3 g of matcha into the warm bowl, add 30 ml of 75°C water, and whisk briskly with a bamboo chasen (or a compact handheld aerator for high-speed bars) for 15–20 seconds before pouring over steamed or iced milk. Total bar time sits around 25–35 seconds.",
      },
      {
        type: "p",
        text: "If your morning rush stacks ten iced matcha tickets in five minutes, a chilled, unsweetened sifted paste concentrate cuts ticket time to 10–12 seconds. Whisk pre-sifted 10–15 µm matcha (such as 02 Dew or 03 Grove) with cold filtered water at a clean 1:10 ratio—for example, 30 g matcha to 300 ml water—in a squeeze bottle or sealed glass carafe. Shake gently before every pour, dose 30–33 ml per drink, and work strictly within a 3-hour discard window. Never sweeten the concentrate; sugar masks oxidation and speeds up dulling.",
      },
      {
        type: "table",
        caption: "Whisk-to-order vs. rush-hour concentrate",
        headers: ["Workflow", "Ticket speed", "Quality & waste control"],
        rows: [
          [
            "Whisk to order (katakuchi or aerator)",
            "25–35 seconds",
            "Peak aroma and microfoam; zero leftover waste",
          ],
          [
            "Chilled morning batch (unsweetened)",
            "10–12 seconds",
            "Fast pour during rush; shake gently per drink and discard after 3 hours",
          ],
        ],
      },
      {
        type: "h2",
        text: "Pre-sifting before open and 75°C water discipline",
      },
      {
        type: "p",
        text: "Fine tea powder picks up static and humidity overnight. The single best habit on a matcha bar is pre-sifting a shift's worth of powder through a fine mesh strainer into a dry, lidded service tin before doors open. Baristas then scoop directly onto the 0.1 g scale without stopping to tap a sifter while customers wait.",
      },
      {
        type: "p",
        text: "Just as important is water temperature. An espresso group head sits around 93°C, which scorches delicate green tea leaves, turns the liquor dull olive-brown, and pulls out sharp bitterness. Calibrate a dedicated gooseneck or variable-temperature kettle to 75°C, or keep a marked tempering pitcher next to the hot-water tap so every pour hits the bowl at 75°C.",
      },
      {
        type: "list",
        items: [
          "Pre-sift your service tin before opening so baristas never fight dry static clumps mid-rush.",
          "Keep kettle or batch water calibrated at 75°C—never pull 93°C espresso-group water straight onto matcha.",
          "Keep service tins closed between drinks and positioned away from steam wands so ambient moisture does not clump open powder.",
          "Rinse katakuchi bowls and bamboo whisks immediately after each pour so dried tea never cakes between bristles.",
        ],
      },
      { type: "cta", href: "/apply", label: "Open a wholesale account" },
    ],
    faq: [
      {
        q: "Why should cafés avoid pulling espresso-group water directly onto matcha?",
        a: "Group-head water sits near 92–95°C, which scorches green tea, turns bright jade into dull olive, and brings out harsh bitterness. Use a dedicated 75°C kettle or tempering pitcher.",
      },
      {
        q: "How long can an unsweetened matcha concentrate sit in the bar fridge?",
        a: "Mix small batches and keep a strict 3-hour discard window. Shake the bottle gently before every drink so settled powder stays evenly suspended.",
      },
      {
        q: "Can we use a handheld frother instead of a bamboo chasen during rush?",
        a: "Yes. Pre-sifted 10–15 µm powder disperses cleanly with a compact handheld aerator in a spouted pitcher, though a bamboo chasen still produces finer, creamier foam for straight bowls.",
      },
    ],
  },
  {
    slug: "calculating-matcha-cost-per-drink-1kg-yield",
    title: "Calculating matcha cost per drink: 1 kg bag yield guide",
    dek: "Exact serving counts and drink-cost math for 2 g, 2.5 g, 3 g, and 4 g café recipes across 1 kg wholesale bags.",
    metaDescription:
      "Calculate matcha cost per drink from 1 kg wholesale bags: see exact yields for 2 g, 2.5 g, 3 g, and 4 g café servings across lattes and straight bowls.",
    publishedAt: "2026-08-19",
    readMinutes: 4,
    hero: {
      src: "/images/guides/calculating-matcha-cost-per-drink-1kg-yield.webp",
      alt: "Song-style painting of a carved stone tea mill resting beside a clean dish of jade-green tea powder",
    },
    blocks: [
      {
        type: "p",
        text: "When café owners compare wholesale matcha prices per kilogram, it is easy to focus on the bag price and miss the math that actually hits the register: cost per cup. Unlike espresso—where you lose grams every morning dialing in burrs, purging stale grounds, and knocking wet pucks into the bin—nearly every gram inside a 1 kg foil bag of matcha goes straight into a customer's cup.",
      },
      {
        type: "h2",
        text: "Exact serving yields per 1 kg bag",
      },
      {
        type: "p",
        text: "Every 1 kg wholesale bag holds 1,000 grams. Divide 1,000 by your bar's standard recipe dose to see your exact cup count before milk and packaging. A 2 g dose for a straight usucha bowl yields 500 servings. A 2.5 g dose for a classic 8 oz hot latte yields 400 lattes. A 3 g dose for a 12 oz iced latte yields 333 drinks, and a 4 g dose for a large 16 oz iced pour or thick koicha bowl yields 250 servings.",
      },
      {
        type: "table",
        caption: "1 kg bag serving yields by bar dose",
        headers: ["Drink format", "Typical dose", "Drinks per 1 kg bag"],
        rows: [
          ["Straight usucha bowl", "2.0 g", "500 bowls"],
          ["Hot 8 oz latte", "2.5 g", "400 lattes"],
          ["Iced 12 oz latte", "3.0 g", "333 iced lattes"],
          ["Large 16 oz iced or koicha", "4.0 g", "250 servings"],
        ],
      },
      {
        type: "h2",
        text: "Why a 0.1 g bar scale protects your margin",
      },
      {
        type: "p",
        text: "Volumetric bamboo scoops (chashaku) and kitchen teaspoons look fast, but powder density shifts as soon as a bag is sifted or exposed to humid air. A barista eyeballing a heaped teaspoon often doses 3.6–4.0 g instead of 3.0 g—quietly cutting a 333-drink bag down to 250 drinks, a 25% drop in yield with zero extra revenue. Weighing every dose on a 0.1 g bar scale takes three seconds, keeps flavour consistent across shifts, and holds bar waste under 2%.",
      },
      {
        type: "h2",
        text: "Testing drink margins across grades",
      },
      {
        type: "p",
        text: "To price your menu honestly, add three numbers: your tea cost per dose (1 kg wholesale price divided by 333 or 400), your milk cost (dairy or barista oat), and your cup, lid, and house syrup. Stepping up from 01 Mist to 02 Dew or 03 Grove typically adds only a small fraction to the cost of a $6–$7 café latte, while noticeably improving colour and smoothness so customers reorder without needing extra syrup. When you test two grades side by side, track both gross margin per cup and how much sweetener your baristas actually need to reach a balanced drink.",
      },
      {
        type: "p",
        text: "If you run seasonal specials—such as a 16 oz iced strawberry matcha or a lightly sweetened matcha tonic—budget the 4 g dose (250 drinks per bag) into that recipe's costing sheet from day one rather than averaging it against hot 8 oz lattes. Once your wholesale account is approved, you can view tier pricing and test yields across grades with our free 6 × 20 g sample box (you pay shipping).",
      },
      { type: "cta", href: "/apply", label: "View wholesale 1 kg pricing" },
    ],
    faq: [
      {
        q: "How much waste should cafés budget for when whisking matcha?",
        a: "Pre-sifting into a lidded service tin and portioning with a 0.1 g bar scale keeps loss under 2%, far lower than espresso dial-in and purge waste.",
      },
      {
        q: "Why does a 1 kg bag yield more drinks than a 1 kg bag of coffee beans?",
        a: "Espresso uses 18–20 g per double shot plus daily grinder purge waste, yielding roughly 45–50 shots per kilogram. Matcha uses 2–4 g per drink with zero purge waste, yielding 250–500 drinks per kilogram.",
      },
      {
        q: "Should iced lattes use a larger dose than hot lattes?",
        a: "Usually yes. A 2.5 g dose holds cleanly in an 8 oz hot latte, while 12 oz iced drinks with melting ice and oat milk stay fuller and greener at 3 g (333 drinks per 1 kg bag).",
      },
    ],
  },
  {
    slug: "adding-roasted-hojicha-to-cafe-menu",
    title: "Adding roasted hojicha to your café menu: evening and seasonal drinks",
    dek: "Capture decaf-only afternoon and after-dinner guests with caramel-toasty roasted green tea lattes.",
    metaDescription:
      "Grow afternoon and evening café sales with 1 kg roasted hojicha powder: low-caffeine caramel lattes, simple 80°C bar prep, and pastry pairings.",
    publishedAt: "2026-07-15",
    readMinutes: 4,
    hero: {
      src: "/images/guides/adding-roasted-hojicha-to-cafe-menu.webp",
      alt: "A russet hojicha latte by a moon-gate window on an autumn evening",
    },
    blocks: [
      {
        type: "p",
        text: "Most coffee bars see the same quiet drop after 2 p.m.: guests walk in wanting something warm, comforting, and café-made, but skip espresso because they don't want caffeine late in the day. Decaf espresso helps, though many cafés don't keep a dedicated decaf grinder dialled in all afternoon. Finely milled roasted hojicha solves that gap immediately, bringing warm notes of toasted hazelnut, cocoa, and roasted caramel without requiring a single extra piece of bar equipment.",
      },
      {
        type: "h2",
        text: "Bar prep at 80°C and milk pairing",
      },
      {
        type: "p",
        text: "Hojicha runs on the exact same katakuchi bowl, bamboo whisk, or handheld frother station you already use for matcha. Dose 2.5–3 g of Roasted Hojicha powder on your 0.1 g scale, whisk with 30 ml of 80°C water into a smooth russet paste, and pour over 150–180 ml of steamed or iced milk. Because the tea is roasted, it handles slightly warmer 80°C water cleanly and pairs naturally with barista oat milk, whole dairy, maple, brown sugar, or a pinch of sea salt.",
      },
      {
        type: "h2",
        text: "Pastry and gelato crossover from one 1 kg bag",
      },
      {
        type: "p",
        text: "A 1 kg bag of hojicha powder doesn't have to sit solely on the espresso bar. Pastry teams use the exact same bag for hojicha choux cream, Basque cheesecake, panna cotta, shortbread, and gelato or soft-serve bases. Unlike matcha, where baking heat can mute delicate spring notes, roasted hojicha keeps its toasted, nutty character right through the oven and holds up well alongside dark chocolate, black sesame, and roasted pear.",
      },
      {
        type: "list",
        items: [
          "Afternoon & evening ticket capture: appeals to guests avoiding late-day caffeine who still want a specialty drink.",
          "Zero new equipment: shares your existing matcha bowls, whisks, and milk pitchers.",
          "80°C water standard: whisk 2.5–3 g in 30 ml 80°C water, then top with 150–180 ml steamed or iced milk.",
          "Kitchen versatility: fold the same 1 kg bag into custards, cookies, ganache, and seasonal gelato.",
        ],
      },
      {
        type: "h2",
        text: "Simple room-temperature cupboard storage",
      },
      {
        type: "p",
        text: "Because hojicha leaves are already roasted before milling, the powder is far less sensitive to light and temperature swings than unroasted green matcha. Keep your 1 kg foil bag sealed tightly in a cool, dark room-temperature cupboard away from steam wands and ovens, and decant a small service tin onto the bar. Its roasted caramel aroma stays steady from the first scoop to the last, making it an easy staple to keep on menu year-round—warm with steamed milk in winter, or poured over ice with oat milk on late summer afternoons.",
      },
      { type: "cta", href: "/apply", label: "Apply for wholesale hojicha" },
    ],
    faq: [
      {
        q: "Does hojicha require cold storage like ceremonial matcha?",
        a: "No. Store the sealed foil bag at room temperature in a cool, dark cupboard away from espresso steam and direct sun. Because the leaf is already roasted, its toasted flavour holds steady on bar.",
      },
      {
        q: "Can we taste Roasted Hojicha before ordering a 1 kg bag?",
        a: "Yes. Approved wholesale accounts can order one free 6 × 20 g sample box (you pay shipping), which includes a 20 g pouch of Roasted Hojicha alongside all five matcha grades.",
      },
      {
        q: "What milk pairs best with roasted hojicha on a café menu?",
        a: "Barista oat milk and whole dairy milk both highlight hojicha's toasted hazelnut and caramel notes. Many cafés serve it unsweetened or with a light touch of brown sugar or maple syrup.",
      },
    ],
  },
]

export function getWholesaleGuide(slug: string): WholesaleGuide | undefined {
  return WHOLESALE_GUIDES.find((g) => g.slug === slug)
}
