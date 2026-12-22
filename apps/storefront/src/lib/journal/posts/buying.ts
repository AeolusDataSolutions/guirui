import type { JournalArticle } from "../types.ts"

export const BUYING_ARTICLES: JournalArticle[] = [
  {
    slug: "latte-or-ceremonial",
    metaTitle: "Matcha bowl or latte? How to choose",
    title: "A whisked bowl or a latte?",
    category: "buying",
    eyebrow: "Choosing",
    dek: "How to choose between Ceremonial Matcha and Roasted Hojicha for straight water, milk, and different hours of the day.",
    metaDescription:
      "Compare single-origin Ceremonial Matcha and Roasted Hojicha for usucha, iced water, and creamy milk lattes with exact brewing specs.",
    publishedAt: "2026-11-16",
    updatedAt: "2026-12-12",
    readMinutes: 5,
    hero: {
      src: "/images/journal/latte-or-ceremonial.webp",
      alt: "Song-style painting pairing a dark stoneware chawan of whisked jade matcha beside a tall clear glass of layered iced matcha latte",
    },
    blocks: [
      {
        type: "p",
        text: "When people first set up a morning tea shelf at home, the hardest part is rarely the whisking. It is deciding which tin actually fits the way you drink. Two teas sit at the centre of our own kitchen routine: Ceremonial Matcha (picked in the first spring harvest and finely milled to 10–15 µm) and Roasted Hojicha.",
      },
      {
        type: "p",
        text: "They begin on the same mountain, yet they behave very differently in a bowl or a tall glass. Start with the flavour you want in the cup, whether you are pouring water or milk, and the hour of the day you reach for the kettle.",
      },
      { type: "h2", text: "When to reach for Ceremonial Matcha" },
      {
        type: "p",
        text: "Our Ceremonial Matcha is shaded before the spring pick, steamed, dried into clean tencha flakes, and milled slowly so the powder stays sweet, creamy, and rounded. Because first-harvest leaves carry natural amino acids without harsh bitterness, this tea holds up on its own with nothing but water.",
      },
      {
        type: "p",
        text: "For a traditional bowl of usucha, sift 2 g of Ceremonial Matcha into a warmed bowl, add 70 ml of 75–80°C water, and whisk briskly in tight M-and-W strokes for 15 to 20 seconds until a fine jade microfoam settles across the top. In warmer weather, whisk 2 g with 40 ml of cool room-temperature water first, then pour over ice and 120–150 ml of cold water for a crisp, clean iced cup.",
      },
      {
        type: "p",
        text: "If you prefer a matcha latte, Ceremonial Matcha works best unsweetened or only lightly sweetened so the spring leaf stays clear. Whisk 2–3 g with 40 ml of 75°C water into a concentrated, lump-free shot, then pour it over 150–180 ml of steamed or cold milk. Oat milk brings out its soft sweetness; whole dairy milk gives it a rounder, custard-like body.",
      },
      { type: "h2", text: "When to reach for Roasted Hojicha" },
      {
        type: "p",
        text: "Roasted Hojicha takes green tea leaves and roasts them gently until the colour turns warm chestnut and the aroma shifts toward toasted grain, roasted hazelnut, and dark caramel. Roasting softens sharpness and lowers caffeine compared with unroasted green tea, which makes hojicha an easy cup after dinner or mid-afternoon.",
      },
      {
        type: "p",
        text: "Because hojicha carries toasted depth rather than delicate green sweetness, it stands up effortlessly to milk, ice, and baked goods. Whisk 2–3 g of Roasted Hojicha powder with 40–50 ml of 80–85°C water into a smooth paste, then pour over 150–180 ml of steamed dairy or oat milk. If you want it straight, whisk 2 g into 150 ml of 85°C water for a comforting, savoury-sweet cup alongside shortbread, roasted nuts, or chestnut pastries.",
      },
      { type: "h2", text: "Comparing both teas side by side" },
      {
        type: "table",
        caption: "Ceremonial Matcha vs. Roasted Hojicha at home",
        headers: ["Detail", "Ceremonial Matcha", "Roasted Hojicha"],
        rows: [
          ["Flavour profile", "Creamy, sweet, fresh spring leaf", "Toasty, nutty, caramel-sweet finish"],
          ["Best straight", "Usucha: 2 g + 70 ml water at 75–80°C", "Straight cup: 2 g + 150 ml water at 85°C"],
          ["Iced water", "2 g + 40 ml cool water, over ice + 120–150 ml cold water", "2 g + 40 ml warm water, over ice + 120–150 ml cold water"],
          ["Best with milk", "2–3 g + 40 ml (75°C) + 150–180 ml milk", "2–3 g + 40–50 ml (80–85°C) + 150–180 ml milk"],
          ["Best time & pairing", "Morning ritual; light wagashi or fresh fruit", "Afternoon or evening; oat milk & pastries"],
        ],
      },
      {
        type: "p",
        text: "Many households keep one tin of each: Ceremonial Matcha for five quiet minutes before the day starts, and Roasted Hojicha for late-day cups when you want warmth without brightness.",
      },
      { type: "cta", href: "/products/ceremonial-matcha", label: "Shop Ceremonial Matcha" },
      { type: "cta", href: "/products/roasted-hojicha", label: "Shop Roasted Hojicha" },
      { type: "cta", href: "/brew/matcha-latte", label: "Make a matcha latte" },
      { type: "cta", href: "/brew/usucha", label: "Whisk a bowl of usucha" },
    ],
    faq: [
      {
        q: "Can I use Ceremonial Matcha for lattes?",
        a: "Yes. Whisk 2–3 g with 40 ml of 75°C water into a smooth shot, then pour over 150–180 ml of steamed or iced milk. It shines with little or no added sugar.",
      },
      {
        q: "Why does hojicha use slightly hotter water than matcha?",
        a: "Roasted leaves are less prone to bitterness than shaded spring tencha, so 80–85°C water dissolves the powder cleanly and brings out its toasted caramel aroma.",
      },
      {
        q: "Which milk pairs best with each tea?",
        a: "Unflavoured oat milk and whole dairy milk both work well. Oat milk highlights the natural sweetness in Ceremonial Matcha and the toasted grain notes in Roasted Hojicha.",
      },
    ],
    relatedSlugs: [
      "what-is-hojicha",
      "how-matcha-is-graded",
      "how-to-buy-quality-matcha-us-canada",
    ],
  },
  {
    slug: "how-to-store-matcha-for-freshness",
    metaTitle: "How to store matcha after opening",
    title: "How to store matcha and how long it stays fresh after opening",
    category: "buying",
    eyebrow: "Storage",
    dek: "Light, air, heat, and moisture fade aroma fast—here is how to protect an open tin and avoid fridge condensation.",
    metaDescription:
      "Store matcha properly to preserve bright jade colour and sweet aroma: shield from light, oxygen, heat, and moisture, and learn the six-week freshness window.",
    publishedAt: "2026-07-28",
    updatedAt: "2026-12-12",
    readMinutes: 5,
    hero: {
      src: "/images/journal/how-to-store-matcha-for-freshness.webp",
      alt: "Song-style still life of a matte dark-charcoal airtight matcha tin with its inner lid beside a folded refill pouch on a cool shaded stone shelf",
    },
    blocks: [
      {
        type: "p",
        text: "Whole-leaf green tea can sit in a pantry for months and still brew a steady pot. Matcha is far more fragile. Once tencha leaves are finely milled into a 5–15 µm powder, their surface area multiplies thousands of times over. Every tiny particle sits exposed to the air around it, which is why sweetness, fresh aroma, and bright jade colour begin fading the moment a sealed pouch is opened.",
      },
      {
        type: "p",
        text: "To keep your daily bowl tasting like fresh spring leaf, you only need to guard the tin against four kitchen enemies and follow one simple rule about the refrigerator.",
      },
      { type: "h2", text: "The four enemies of fresh matcha" },
      {
        type: "list",
        items: [
          "UV light: Daylight breaks down chlorophyll rapidly, turning vibrant jade powder dull yellow-brown within days—even through tinted glass.",
          "Oxygen: Air oxidizes delicate aromatic compounds and flattens sweet umami into a dry, papery finish.",
          "Heat: Storing a tin above a stove, beside a kettle, or next to a sunny window accelerates staleness.",
          "Kitchen humidity: Steam from boiling water or dishwashers causes micro-clumping and dulls both texture and scent.",
        ],
      },
      {
        type: "p",
        text: "Because of those four enemies, an opaque, double-lidded tin or foil-lined barrier inside a cool, dark cupboard beats a decorative clear jar on the counter every single time. Press the inner lid down firmly after each scoop and close the outer lid right away so fresh air does not linger inside.",
      },
      { type: "h2", text: "The refrigerator condensation trap" },
      {
        type: "p",
        text: "Many people assume the coldest spot in the kitchen is always best and keep their open daily tin in the fridge door. In practice, that habit ruins good matcha faster than room-temperature storage. Every time you pull a cold metal tin into a warm, humid kitchen and pop the lid, moisture in the air hits the chilled interior and condenses into microscopic water droplets—the exact same dew-point effect you see on a cold glass of water in summer.",
      },
      {
        type: "p",
        text: "Inside the tin, that trapped moisture clumps the powder, dulls the fresh grassy scent, and lets the tea absorb nearby food odours from onions, coffee, or leftovers. Even a tight lid cannot prevent dew-point condensation when a cold tin is opened repeatedly in warm kitchen air. Reserve cold storage strictly for unopened, factory-sealed tins or foil refill pouches.",
      },
      { type: "h2", text: "The six-week open window and thawing rule" },
      {
        type: "p",
        text: "Once you break the seal on a tin, plan to finish it within about six weeks. It will not spoil after six weeks, but the bright top notes and creamy sweetness noticeably soften. Buying smaller 30 g tins helps you finish each batch naturally while it is still at its best.",
      },
      {
        type: "p",
        text: "If you keep spare unopened tins in the refrigerator, follow one strict thawing rule: take the sealed tin out and let it sit undisturbed on the counter for several hours—or overnight—until it reaches full room temperature before you break the seal. Once open, keep it in your cool dark cupboard until the last scoop.",
      },
      {
        type: "table",
        caption: "Matcha storage by state",
        headers: ["State", "Where to store", "Freshness window"],
        rows: [
          ["Unopened sealed tin or foil refill", "Cool dark pantry or fridge (sealed airtight)", "Best within 6–12 months of milling"],
          ["Cold unopened tin moving to counter", "Leave sealed until fully at room temperature", "Prevents dew-point condensation inside"],
          ["Opened daily tin", "Cool, dark, dry cupboard away from stove & sun", "Best within ~6 weeks of opening"],
        ],
      },
      { type: "cta", href: "/journal/refillable-matcha-tins-and-freshness", label: "Why 30 g refill tins stay fresher" },
      { type: "cta", href: "/products/ceremonial-matcha", label: "Shop 30 g sealed refills" },
    ],
    faq: [
      {
        q: "Can I store matcha in a clear glass jar on my counter?",
        a: "No. Daylight breaks down chlorophyll rapidly and turns vibrant green powder dull yellow-brown within days. Always use an opaque tin or foil pouch.",
      },
      {
        q: "How long should I wait before opening a tin taken from the fridge?",
        a: "Leave the sealed tin on your counter for at least 3 to 4 hours—or overnight—until the metal feels completely room temperature before opening.",
      },
      {
        q: "Is matcha still safe to drink after six weeks?",
        a: "Yes. Provided it stayed dry and sealed, it remains safe to drink; it simply loses its peak sweet aroma and bright colour over time.",
      },
    ],
    relatedSlugs: [
      "refillable-matcha-tins-and-freshness",
      "why-matcha-latte-looks-dull-or-brownish",
      "matcha-color-myth-bright-green",
    ],
  },
  {
    slug: "matcha-color-myth-bright-green",
    metaTitle: "Can colour tell you matcha quality?",
    title: "The color myth: why neon green does not always mean better matcha",
    category: "buying",
    eyebrow: "Myths",
    dek: "Why judging matcha solely against a colour card misleads—and how cultivars, steaming, and lighting change natural hues.",
    metaDescription:
      "Uncover the matcha colour myth: why cultivar genetics and natural shading create varied jade tones, and why bright colour alone never proves cup quality.",
    publishedAt: "2026-07-12",
    updatedAt: "2026-12-15",
    readMinutes: 5,
    hero: {
      src: "/images/journal/matcha-color-myth-bright-green.webp",
      alt: "Song-style still life of three pale ceramic tasting dishes showing natural matcha tones from deep forest jade to soft olive-moss beside a bamboo scoop",
    },
    blocks: [
      {
        type: "p",
        text: "Freshly milled shaded matcha is vibrant green, never brownish or khaki—yet judging a tin solely against a neon-green colour card on your phone misses half the story. Over the past few years, social media has turned tea buying into a colour-swatch contest, as if every great tea ought to glow like paint.",
      },
      {
        type: "p",
        text: "In a real mountain garden, leaf colour shifts with genetics, spring weather, and how the leaf is steamed. Understanding what natural variation looks like helps you spot genuine quality instead of chasing a camera filter.",
      },
      { type: "h2", text: "Cultivars and spring weather shape the shade of green" },
      {
        type: "p",
        text: "Different Camellia sinensis cultivars carry distinct natural pigments. Samidori often leans toward a deep, cool emerald; Okumidori tends toward a rich, balanced jade; Yabukita can show a warmer spring-green tone. None of those hues is 'wrong'—they are simply the natural signature of different tea bushes grown for different textures in the cup.",
      },
      {
        type: "p",
        text: "Spring weather plays a part too. A cool, mist-heavy spring on Fanjing Mountain produces leaves with a slightly different chlorophyll balance than a bright, dry week before harvest. Soil moisture, canopy shade, and elevation all nudge the exact tone of green from one season to the next. Treating one narrow Pantone shade as the sole mark of ceremonial quality ignores how living plants actually grow.",
      },
      { type: "h2", text: "How over-steaming and lighting cheat colour charts" },
      {
        type: "p",
        text: "When buyers shop by colour alone, processors feel pressure to optimize for pigment at the expense of flavour. Over-steaming tencha leaves, for instance, breaks down cell walls further and can push surface green slightly brighter while washing out delicate aroma and leaving the whisked bowl thin. Blending purely for pigment can also mask flat, low-sweetness leaf.",
      },
      {
        type: "p",
        text: "Lighting adds another layer of distortion. Studio ring lights, white-balance edits, and phone saturation make even mediocre powder look electric online, whereas the same tea poured on a wooden kitchen table under morning daylight looks naturally deep jade. Colour is a useful baseline filter, not a final verdict.",
      },
      { type: "h2", text: "What colour tells you—and what beats a swatch" },
      {
        type: "p",
        text: "Instead of comparing tins against a printed chart, trust three simple checks you can do with your own senses:",
      },
      {
        type: "list",
        items: [
          "Rule out the obvious warning signs: dull olive, khaki, or tan powder usually signals unshaded leaf, too many stems, or old oxidized stock.",
          "Expect natural jade variation: deep emerald, rich jade, and bright mossy greens all appear in fine first-harvest single-cultivar teas.",
          "Check the nose first: open the tin and look for a clean, sweet, creamy-grassy aroma rather than dry hay or stale dust.",
          "Check the dry feel and bowl finish: fine 5–15 µm powder feels silky between dry fingers without grit, whisks into an even suspension, and finishes smooth without harsh bitterness.",
        ],
      },
      {
        type: "p",
        text: "A great bowl of matcha earns its place through sweetness, texture, and a clean finish—not how loudly it glows under a studio lamp.",
      },
      { type: "cta", href: "/journal/matcha-vs-green-tea-powder", label: "Matcha vs. green tea powder" },
      { type: "cta", href: "/journal/how-matcha-is-graded", label: "How matcha is graded" },
    ],
    faq: [
      {
        q: "Does brighter green always mean higher umami?",
        a: "Shade-growing raises both chlorophyll and amino acids together, so vibrant green correlates with shading—but cultivar genetics, steaming, and harvest freshness decide real sweetness.",
      },
      {
        q: "Why did my matcha look greener in the tin than in milk?",
        a: "Opaque white milk dilutes pigment visually. Whisking a slightly stronger shot—2.5 to 3 g in 40 ml water—keeps both flavour and jade colour clear in a latte.",
      },
      {
        q: "Can two harvests from the same farm look slightly different?",
        a: "Yes. Rainfall, cloud cover, and temperature during the spring flush naturally shift leaf hue slightly from year to year.",
      },
    ],
    relatedSlugs: [
      "matcha-vs-green-tea-powder",
      "how-matcha-is-graded",
      "why-matcha-latte-looks-dull-or-brownish",
    ],
  },
  {
    slug: "why-matcha-is-expensive-and-global-shortage",
    metaTitle: "Why matcha costs so much",
    title: "Why matcha is expensive and why global supply stays tight",
    category: "buying",
    eyebrow: "Industry",
    dek: "One spring window, hand-picking, shading labour, and rising café demand—an honest look at matcha economics.",
    metaDescription:
      "Understand why real matcha costs more than loose green tea and why global matcha supply is tight: once-a-year spring buds, shading, and careful milling.",
    publishedAt: "2026-07-04",
    updatedAt: "2026-12-15",
    readMinutes: 5,
    hero: {
      src: "/images/journal/why-matcha-is-expensive-and-global-shortage.webp",
      alt: "Song-style painting of a granite stone tea mill grinding a fine trickle of jade-green matcha against misty terraced mountain tea slopes",
    },
    blocks: [
      {
        type: "p",
        text: "A 30 g tin of ceremonial matcha often costs as much as a full 250 g bag of loose-leaf green tea. When you open that small tin for the first time, it is fair to wonder why thirty grams of powder carries that price—and why cafés and roasters keep running out of stock.",
      },
      {
        type: "p",
        text: "The short answer is that real matcha is not simply ground green tea. Every gram is the result of a narrow agricultural calendar, heavy hand labour, and deliberate yield loss that cannot be scaled up overnight.",
      },
      { type: "h2", text: "One spring window, shading labour, and 30–35% sorting loss" },
      {
        type: "p",
        text: "First-harvest ceremonial matcha can only be picked during a brief spring flush once a year. Before a single bud is plucked, village workers cover the tea rows with shade netting to filter sunlight, softening the leaf and concentrating natural sweetness. On steep mountain terraces, rigging, tending, and removing shade cloth is slow, physical work.",
      },
      {
        type: "p",
        text: "Once hand-picked, the fresh leaves are steamed, dried, and sorted. Removing stems, twigs, and central veins to produce pure tencha flakes discards roughly 30–35% of the dried leaf weight before milling even begins. You throw away a third of the harvest so the final powder sits smooth on the palate rather than fibrous or bitter.",
      },
      { type: "h2", text: "Slow cool milling and sealed freight" },
      {
        type: "p",
        text: "Turning crisp tencha flakes into 5–15 µm powder takes patience. Milling too fast generates friction heat, which scorches chlorophyll and flattens aroma. Keeping the mill slow and cool limits daily output, and once the powder is sealed into light-tight foil or tins, it travels by air or sealed freight to arrive fresh rather than sitting months in a warm cargo hold.",
      },
      {
        type: "list",
        items: [
          "Shading & rotation: Bushes need shade preparation before spring picking and recovery time between seasons.",
          "30–35% sorting loss: Stems and midribs are removed so only tender leaf blade enters the mill.",
          "Cool, small-batch milling: Slow grinding protects colour and sweet aroma from heat.",
          "Air and sealed freight: Light-tight, airtight packing shipped promptly adds real logistics cost per gram.",
        ],
      },
      { type: "h2", text: "Protected mountain gardens and direct-from-farm pricing" },
      {
        type: "p",
        text: "Global café demand for matcha has climbed for years while protected mountain gardens cannot simply double output. Inside the Fanjing Mountain World Heritage Site, growers cannot clear new forest or over-pick trees without exhausting the soil. In our family garden, we rest trees in rotation, let fallen leaves return to the roots, and feed the soil with local plant ash (草木灰) rather than forcing extra flushes to chase sudden orders.",
      },
      {
        type: "p",
        text: "Because we grow, process, and pack our own tea—and sell direct from the farm rather than stacking three layers of brokers and distributors—more of what you pay goes into the leaf and the village that picks it, instead of middleman markups.",
      },
      { type: "cta", href: "/origin", label: "Read how our garden works" },
      { type: "cta", href: "/products/ceremonial-matcha", label: "See direct-farm pricing" },
    ],
    faq: [
      {
        q: "Why is very cheap 'matcha' so much less expensive?",
        a: "Inexpensive green powders are usually unshaded, machine-harvested later-season leaves milled stems-and-all rather than first-harvest tencha.",
      },
      {
        q: "Why do matcha harvests sometimes sell out between seasons?",
        a: "First-harvest ceremonial tea is only picked once each spring. Once a garden's spring lot is milled and sold, responsibly farmed estates wait for the next spring flush rather than over-picking.",
      },
      {
        q: "Does direct-from-farm selling change the quality?",
        a: "It shortens the route from mill to cup and removes broker markups, so the price reflects the farming and craft rather than middleman margins.",
      },
    ],
    relatedSlugs: [
      "how-to-buy-quality-matcha-us-canada",
      "first-harvest-vs-second-harvest-matcha",
      "guizhou-matcha-old-tea-province",
    ],
  },
  {
    slug: "how-to-buy-quality-matcha-us-canada",
    metaTitle: "Buying matcha in the US and Canada",
    title: "How to buy quality matcha in the United States and Canada",
    category: "buying",
    eyebrow: "Buying Guide",
    dek: "Start with the bowl you want to make, then check the label, pack size, and delivery terms before ordering.",
    metaDescription:
      "Choosing matcha in the US or Canada? Compare tins for usucha, koicha, and lattes, then check ingredients, pack size, origin, and delivery terms.",
    publishedAt: "2026-06-26",
    updatedAt: "2026-12-15",
    readMinutes: 5,
    hero: {
      src: "/images/journal/how-to-buy-quality-matcha-us-canada.webp",
      alt: "Song-style still life of an open matte dark-olive airtight tea tin revealing vibrant jade matcha beside a celadon tasting bowl and fresh tea sprig",
    },
    blocks: [
      {
        type: "p",
        text: "When buying matcha in the United States or Canada, start with how you plan to drink it. Then check the ingredient list, the stated origin and harvest, and whether the pack size suits how often you brew. Before you place the order, check what the seller says about delivery to your address.",
      },
      {
        type: "p",
        text: "If you want plain matcha, look for an ingredient list that contains only matcha or green tea. A sweetened blend can be convenient for a latte, but it is a different purchase. A word like ‘ceremonial’ on the front of the tin tells you less than a clear description of the leaf and how to prepare it.",
      },
      { type: "h2", text: "Choose the tin for the bowl you make" },
      {
        type: "table",
        caption: "What to look for by preparation",
        headers: ["If you want to make", "What to check before buying"],
        rows: [
          ["Usucha (thin matcha)", "Choose a tea described for drinking straight. A smaller first tin gives you time to learn whether you enjoy it without milk."],
          ["Koicha (thick matcha)", "Look for a specific thick-tea recommendation and ratio. Start with a tea you already like in usucha: concentration makes its flavour, including any bitterness, more noticeable."],
          ["Matcha latte", "Look for a recipe that gives both the tea and milk amounts. Choose plain matcha if you want to control the sweetness yourself."],
        ],
      },
      { type: "cta", href: "/journal/koicha-vs-usucha", label: "Compare the two ways to drink matcha straight" },
      { type: "h2", text: "The five signals to check before ordering" },
      {
        type: "list",
        items: [
          "1. Ingredients: For plain matcha, choose a single-ingredient powder rather than a sweetened latte mix.",
          "2. Packaging: Look for a sealed, opaque tin, inner cartridge, or foil pouch. If the tin is refillable, check whether your first order includes the tea as well as the outer tin.",
          "3. Origin and harvest: Look for a named growing region and, when published, the harvest. Check that the origin refers to the tea, not just the seller or packing location.",
          "4. Pack size: Divide the net tea weight by your usual dose. At Guirui’s starting ratios, 30 g makes fifteen bowls of usucha or seven full bowls of koicha, with 2 g left.",
          "5. Brewing notes: Check the suggested dose, water volume and temperature. Those give you a usable starting point for the bowl you actually want.",
        ],
      },
      { type: "h2", text: "Five-point label check: good signs vs. red flags" },
      {
        type: "table",
        caption: "Five-point label check before buying matcha online",
        headers: ["Signal", "Good sign", "Red flag"],
        rows: [
          ["Ingredients", "100% pure ground tencha (Camellia sinensis)", "Added cane sugar, maltodextrin, or flavours"],
          ["Packaging", "Opaque double-lidded tin or foil barrier", "Clear glass jars or thin plastic bags"],
          ["Origin & harvest", "Names specific mountain/region and harvest", "Vague 'AAA ceremonial' with zero specifics"],
          ["Pack size", "Net tea weight is listed; tin and refill contents are clear", "Outer tin size is listed but tea weight is missing"],
          ["Brewing specs", "Recipe gives dose, water and temperature", "No indication of how to prepare the tea"],
        ],
      },
      { type: "h2", text: "What shipping and storage mean for US and Canadian buyers" },
      {
        type: "p",
        text: "A seller’s Canadian or U.S. storefront does not tell you where the parcel ships from. Check the currency, delivery estimate, and whether the seller says duties or handling fees are included or may be due at delivery. If the answer is unclear, compare delivered totals rather than the sticker price alone.",
      },
      {
        type: "p",
        text: "When your order arrives, check the inner seal and note any harvest or lot details on the label. Open one pack at a time and follow the seller’s storage instructions. If a tin takes you a long time to finish, buy less at once rather than assuming a bigger pack is better value.",
      },
      {
        type: "p",
        text: "For a Guirui example, our 30 g retail Ceremonial Matcha uses first-harvest leaf from our family garden on Fanjing Mountain in Guizhou, where the farm averages 1,140 metres above sea level. We hand-pick the tea and offer recipes for both usucha and koicha. The origin and intended use belong together: they describe this particular tea and give you a way to prepare it.",
      },
      { type: "cta", href: "/origin", label: "See where Guirui grows its tea" },
      { type: "cta", href: "/products/ceremonial-matcha", label: "Explore Ceremonial Matcha (30 g)" },
      { type: "cta", href: "/faq", label: "US & Canada shipping FAQ" },
    ],
    faq: [
      {
        q: "How many bowls are in a 30 g tin of matcha?",
        a: "At 2 g per bowl, a 30 g tin makes 15 bowls of usucha. At 4 g per bowl, it makes seven full bowls of koicha with 2 g left for one bowl of usucha.",
      },
      {
        q: "Is a ‘ceremonial’ label enough to choose a tin?",
        a: "No. Check the ingredients, origin, harvest if shown, and which preparation the seller recommends. These details help you compare tins across brands.",
      },
      {
        q: "Is matcha sold in the US and Canada always shipped from overseas?",
        a: "Not always. Check the seller’s shipping terms for your destination. The currency on the storefront and the place where the tea was grown do not establish where your parcel will ship from.",
      },
    ],
    relatedSlugs: [
      "how-matcha-is-graded",
      "how-to-store-matcha-for-freshness",
      "refillable-matcha-tins-and-freshness",
      "koicha-vs-usucha",
    ],
  },
  {
    slug: "refillable-matcha-tins-and-freshness",
    metaTitle: "Keeping matcha fresh in refillable tins",
    title: "Refillable matcha tins: cutting waste while keeping powder fresh",
    category: "buying",
    eyebrow: "Packaging",
    dek: "Why a 30 g tin plus foil-sealed refill cartridges protects delicate tea aroma better than buying oversized tubs.",
    metaDescription:
      "Learn why 30 g refillable matcha tins with foil-sealed refill cartridges keep powder fresher while reducing tin waste for daily matcha drinkers.",
    publishedAt: "2026-01-29",
    updatedAt: "2026-12-15",
    readMinutes: 5,
    hero: {
      src: "/images/journal/refillable-matcha-tins-and-freshness.webp",
      alt: "Song-style still life of a matte dark-charcoal cylindrical tea tin with its double-sealing inner lid beside a kraft refill pouch and bamboo scoop",
    },
    blocks: [
      {
        type: "p",
        text: "Buying a massive 200 g or 500 g tub of matcha for home use feels economical on paper, until month three when the bottom half tastes flat and chalky. Every time you open a large container, fresh air and kitchen humidity rush over the entire batch, slowly muting the sweet spring notes you paid for.",
      },
      {
        type: "p",
        text: "A 30 g refillable tin solves both problems at once: you keep a sturdy, light-tight tin on your shelf and open only 30 g at a time from a foil-sealed refill cartridge, cutting packaging waste without letting the rest of your tea oxidize.",
      },
      { type: "h2", text: "Why 30 g prevents bottom-of-tub staleness" },
      {
        type: "p",
        text: "At a standard 2 g scoop per bowl of usucha, a 30 g portion makes 15 bowls. Even if you drink matcha only three times a week, you finish the tin in roughly five weeks—comfortably inside the six-week peak freshness window. Your fifteenth bowl tastes almost as bright and sweet as the first.",
      },
      {
        type: "p",
        text: "With a 200 g tub, the last 100 g has been exposed to oxygen dozens of times before it ever touches your whisk. Keeping unopened tea sealed in 30 g foil barriers means the next batch stays untouched until the day you need it, while sparing you from throwing away a fresh metal tin every month.",
      },
      { type: "h2", text: "Dry-cloth cleaning between foil refill cartridges" },
      {
        type: "p",
        text: "Reusing your outer tin takes less than a minute, as long as you keep water away from it right before refilling. Never wet-wash a metal tin and immediately pour fresh powder inside: even tiny drops of trapped moisture around the rim will clump your next batch and dull the aroma.",
      },
      {
        type: "list",
        items: [
          "Keep your outer Guirui tin clean and dry on a cool pantry shelf away from stove steam.",
          "When a batch finishes, wipe the inside of the tin and inner lid thoroughly with a clean, dry linen cloth.",
          "If you ever wash the tin with water, leave it upside down to air-dry completely for at least 24 hours before refilling.",
          "Open your fresh 30 g foil refill cartridge, pour or drop it in cleanly, and press the inner lid down snug.",
        ],
      },
      { type: "h2", text: "Matching refill cadence to how you drink" },
      {
        type: "p",
        text: "The simplest way to avoid stale tea is to match your refill schedule to your actual routine. One 30 g tin covers 15 bowls at 2 g each, or 10–12 lattes at 2.5–3 g each, so you can order or subscribe every 2, 4, or 8 weeks without extra tins piling up:",
      },
      {
        type: "table",
        caption: "Choosing a 30 g refill cadence",
        headers: ["Your weekly habit", "Bowls per 30 g tin", "Suggested cadence"],
        rows: [
          ["Daily morning bowl (7x/week)", "~2 weeks (15 bowls)", "Every 2 weeks"],
          ["3–4 bowls per week", "~4 weeks", "Every 4 weeks"],
          ["Weekend ritual (1–2x/week)", "~7–8 weeks", "Every 8 weeks"],
        ],
      },
      { type: "cta", href: "/products/ceremonial-matcha", label: "Shop Ceremonial Matcha refill" },
      { type: "cta", href: "/products/roasted-hojicha", label: "Shop Light-Roast Hojicha refill" },
    ],
    faq: [
      {
        q: "Should I wash my matcha tin between refills?",
        a: "Only wipe it out with a dry, clean cloth. Any trapped moisture inside a metal tin will clump your next batch of powder. If you do wash it, let it dry completely for 24 hours first.",
      },
      {
        q: "Can I store spare foil refill cartridges in the fridge?",
        a: "Yes, as long as they remain factory-sealed. Just let a cold pouch sit on the counter until it reaches room temperature before cutting it open.",
      },
      {
        q: "How many lattes does one 30 g refill make?",
        a: "At 2.5 to 3 g per latte, one 30 g refill makes 10 to 12 lattes—or 15 bowls of usucha at 2 g each.",
      },
    ],
    relatedSlugs: [
      "how-to-store-matcha-for-freshness",
      "how-to-buy-quality-matcha-us-canada",
      "latte-or-ceremonial",
    ],
  },
]
