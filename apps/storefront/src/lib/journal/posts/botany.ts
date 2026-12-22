import type { JournalArticle } from "../types.ts"

export const BOTANY_ARTICLES: JournalArticle[] = [
  {
    slug: "tea-species-for-matcha-camellia-sinensis",
    metaTitle: "Which tea plants make the best matcha?",
    title: "What tea species make the best matcha? Camellia sinensis explained",
    category: "botany",
    eyebrow: "Botany",
    dek: "Why small-leaf Camellia sinensis var. sinensis suits shading and sweet umami better than large-leaf assamica bushes.",
    metaDescription:
      "Learn which tea species are used for matcha: why small-leaf Camellia sinensis var. sinensis outperforms var. assamica under shade for sweet, smooth bowls.",
    publishedAt: "2026-10-08",
    updatedAt: "2026-12-12",
    readMinutes: 5,
    hero: {
      src: "/images/journal/tea-species-for-matcha-camellia-sinensis.webp",
      alt: "Song-style botanical ink-and-wash study of small-leaf Camellia sinensis tea shoots beside a broader assamica leaf on warm paper",
    },
    blocks: [
      {
        type: "p",
        text: "Walk into a tea garden on Fanjing Mountain in early spring and the bushes come up to your waist, dense with small, waxy leaves that have just come through frost and wet mountain wind. Almost every true tea in the world—green, oolong, black, pu-erh, and matcha—begins with one evergreen species, Camellia sinensis. Yet when you whisk powdered leaf directly into hot water and drink the whole leaf, only one side of that family tree works well.",
      },
      {
        type: "h2",
        text: "Two botanical varieties: var. sinensis and var. assamica",
      },
      {
        type: "p",
        text: "Botanists divide Camellia sinensis into two main varieties: small-leaf Camellia sinensis var. sinensis, native to China's cooler, misty uplands, and large-leaf Camellia sinensis var. assamica, native to warmer subtropical lowlands. In the field, the two look and behave very differently. Var. sinensis grows as a compact, multi-stemmed shrub with small, narrower leaves and a thicker waxy cuticle that helps it endure winter cold. Var. assamica grows taller, more like a tree, with broad, supple leaves built to capture light in humid heat.",
      },
      {
        type: "p",
        text: "That difference in leaf chemistry decides what happens in your bowl. Because var. assamica grows quickly under strong lowland sun, its leaves build high levels of polyphenols—especially catechins—relative to amino acids. Those tannins give black tea its brisk, malty grip when steeped and strained. When ground into a fine powder and whisked whole, however, var. assamica tastes harshly astringent and dry. Small-leaf var. sinensis holds a naturally higher balance of amino acids like L-theanine to catechins, and its tender spring shoots respond cleanly to pre-harvest shading.",
      },
      {
        type: "table",
        caption: "Camellia sinensis varieties compared for matcha",
        headers: ["Trait", "Camellia sinensis var. sinensis", "Camellia sinensis var. assamica"],
        rows: [
          [
            "Habit & leaf morphology",
            "Compact shrub; small, narrow leaves with cold-hardy cuticle",
            "Tall tree-like habit; broad, thick leaves suited to warm lowlands",
          ],
          [
            "Chemistry under shade",
            "Higher amino-acid sweetness, lower catechin bitterness",
            "High polyphenol and tannin density even when shaded",
          ],
          [
            "In a whisked bowl",
            "Smooth, savoury umami body with soft, lingering finish",
            "Overly brisk, dry, and astringent when drunk whole",
          ],
        ],
      },
      {
        type: "h2",
        text: "Why cool mountain springs slow down shoot growth",
      },
      {
        type: "p",
        text: "Even within var. sinensis, climate shapes how a leaf builds flavour. On Fanjing Mountain in Guizhou, spring arrives slowly. Morning mist hangs over the ridges, and steady rain keeps the mountain soil cool. Lower temperatures slow cell elongation in the young spring shoots, so the new buds do not bolt upward overnight into long, fibrous stems.",
      },
      {
        type: "p",
        text: "Because shoot growth happens at a measured pace, each tender bud and first leaf packs more soluble sugars, aromatic oils, and amino acids into every gram before the shade covers go over the rows. Shading then slows photosynthesis further, keeping L-theanine from converting into bitter catechins while pushing the leaf to produce extra chlorophyll. When you whisk that powder in a chawan, the cup tastes broth-like and sweet rather than flat or grassy.",
      },
      {
        type: "h2",
        text: "How we tend the bushes: rest, plant ash, and forest compost",
      },
      {
        type: "p",
        text: "Good genetics only go as far as the soil allows. A tea bush pushed to flush nonstop loses its sweetness and turns pale. In our family garden, we rest bushes in rotation after picking so each row can rebuild its root reserves. Every few seasons, we leave a tree's leaves to drop back onto the earth rather than stripping every flush.",
      },
      {
        type: "p",
        text: "We grow our tea among native mountain plants, which keeps insect pressure balanced without synthetic sprays. To feed the soil, we return local plant ash (草木灰) for potassium and trace minerals alongside compost made from the garden's own fallen wood and leaves. Nothing leaves the mountain cycle, and the roots stay strong enough to push supple spring leaves year after year.",
      },
      {
        type: "h2",
        text: "From steamed tencha leaf to finely milled powder",
      },
      {
        type: "p",
        text: "Once hand-picked in our garden, the fresh var. sinensis leaves are steamed promptly to stop oxidation, dried into flat tencha with stems and veins removed, and finely milled by machine into soft powder. All of the craft begins with the bush itself—choosing the small-leaf variety that belongs in the mist, giving it time to rest, and picking only what the tree can give.",
      },
      { type: "cta", href: "/journal/matcha-cultivars-explained", label: "Explore matcha cultivars" },
      { type: "cta", href: "/origin", label: "See our Fanjing Mountain garden" },
    ],
    faq: [
      {
        q: "Can matcha be made from Camellia sinensis var. assamica?",
        a: "Technically any dried tea leaf can be ground into powder, but var. assamica carries dense polyphenols meant for brisk black teas. Whisked whole into water, it tastes sharply astringent rather than smooth.",
      },
      {
        q: "Are green tea and matcha from the same plant?",
        a: "Yes. Both come from Camellia sinensis var. sinensis. For matcha, the bushes are shaded before harvest, steamed, dried and deveined into tencha, and then finely milled into powder so you drink the entire leaf.",
      },
      {
        q: "Why does mountain elevation matter for small-leaf tea bushes?",
        a: "Cooler air and frequent mist slow down spring shoot elongation, allowing young leaves to hold more amino acids and aromatic compounds before harvest instead of growing tough and fibrous.",
      },
    ],
    relatedSlugs: [
      "matcha-cultivars-explained",
      "why-shade-growing-matters-for-matcha",
      "guizhou-matcha-old-tea-province",
    ],
  },
  {
    slug: "matcha-cultivars-explained",
    metaTitle: "How cultivars shape matcha flavour",
    title: "Matcha cultivars explained: how tea plant varieties shape flavour",
    category: "botany",
    eyebrow: "Cultivars",
    dek: "From Samidori and Okumidori to single-cultivar mountain harvests: why plant genetics change colour, foam, and sweetness.",
    metaDescription:
      "Understand how tea cultivars shape matcha flavour, colour, and creaminess, comparing well-known varieties and single-cultivar harvests.",
    publishedAt: "2026-09-30",
    updatedAt: "2026-12-09",
    readMinutes: 5,
    hero: {
      src: "/images/journal/matcha-cultivars-explained.webp",
      alt: "Song-style botanical study of three distinct tea twigs beside three porcelain tasting cups of jade-green matcha",
    },
    blocks: [
      {
        type: "p",
        text: "Set two bowls of first-harvest matcha side by side, whisked with the same water at the same temperature, and they can still taste like completely different teas. One might feel creamy and savoury like warm broth; the other might be bright, crisp, and floral. Often, that contrast begins long before the leaves reach a mill—with the cultivar planted in the row.",
      },
      {
        type: "h2",
        text: "Seed-grown bushes vs. vegetatively propagated cultivars",
      },
      {
        type: "p",
        text: "When tea is grown from seed—known in Japan as zairai—every bush in the field is genetically distinct, much like apple trees grown from pips. In spring, some bushes bud early, some lag behind by two weeks, some flush slightly reddish in cold snaps, and others stay deep green. That variation can give loose-leaf tea lovely complexity, but for matcha it creates uneven shading and steaming.",
      },
      {
        type: "p",
        text: "Named cultivars solve that problem through vegetative propagation. Cuttings are taken from a single mother bush with prized traits so every plant in a block shares the same genetics, leaf thickness, amino-acid potential, and bud-break timing. When an entire row flushes together, growers can hang shade covers on the exact right day and steam every leaf evenly.",
      },
      {
        type: "h2",
        text: "Harvest windows, leaf chemistry, and five notable cultivars",
      },
      {
        type: "p",
        text: "Cultivars are grouped by when their spring buds open: early-flushing (wase), mid-season (nakate), and late-flushing (okute). Early cultivars wake up fast in spring and face greater risk from late mountain frost; late cultivars hold back until weather settles, often building thicker cell structure and distinct aromatics. Five cultivars appear often across the matcha world:",
      },
      {
        type: "list",
        items: [
          "Samidori: A mid-to-late cultivar prized for balanced umami, vibrant emerald hue, and a fine, creamy foam in straight usucha bowls.",
          "Okumidori: Late-flushing and cold-hardy, yielding mild, rounded sweetness, deep jade colour, and very low bitterness for daily bowls and smooth lattes.",
          "Asahi: An early, famously delicate cultivar with lower yields in the field, celebrated for intense savoury umami and thick, velvety koicha.",
          "Gokou: Richly aromatic and deeply savoury with a distinctive creamy nose, often reserved for thick tea and competition lots.",
          "Yabukita: The most widely planted green-tea cultivar in Japan—vigorous and cold-tolerant, with bright, crisp briskness often used in blends for structure.",
        ],
      },
      {
        type: "table",
        caption: "How well-known matcha cultivars behave in the garden and bowl",
        headers: ["Cultivar", "Flushing window", "Cup character", "Common use"],
        rows: [
          ["Samidori", "Mid to late", "Balanced umami, vibrant emerald, creamy foam", "Straight ceremonial usucha"],
          ["Okumidori", "Late", "Mild, rounded, deep jade green, low bitterness", "Daily usucha and smooth lattes"],
          ["Asahi", "Early", "Intense savoury umami, thick body, sweet finish", "Thick tea (koicha) and select lots"],
          ["Gokou", "Mid", "Creamy aroma, rich savoury depth, plush mouthfeel", "Koicha and single-cultivar tins"],
          ["Yabukita", "Mid", "Bright, crisp, classic green-tea briskness", "Often blended for cut and structure"],
        ],
      },
      {
        type: "h2",
        text: "Why Guirui keeps every grade single-cultivar and single-origin",
      },
      {
        type: "p",
        text: "Across much of the tea trade, matcha is blended from multiple cultivars and multiple provinces so a tin hits the same house profile every month. We chose the opposite path. Every Guirui matcha grade is single-origin and single-cultivar, grown and milled from our family's mountain garden on Fanjing Mountain.",
      },
      {
        type: "p",
        text: "Keeping one cultivar in one tin lets you taste how that specific bush responds to Guizhou's spring rain, cool mist, and composted forest soil. It also keeps us honest as farmers: we never mask a season behind leaf bought from another province.",
      },
      { type: "cta", href: "/journal/single-origin-vs-blended-matcha", label: "Single-origin vs. blended matcha" },
      { type: "cta", href: "/products/ceremonial-matcha", label: "Taste our single-cultivar Ceremonial Matcha" },
    ],
    faq: [
      {
        q: "What is a single-cultivar matcha?",
        a: "Single-cultivar matcha is milled from one vegetatively propagated variety of tea bush from a single harvest, preserving that plant's distinct colour, aroma, and mouthfeel rather than averaging multiple varieties together.",
      },
      {
        q: "Is single-cultivar always better than blended matcha?",
        a: "Not automatically. Single-cultivar highlights terroir and plant character, while skilled blends (gogumi) offer steady year-round consistency for busy cafés.",
      },
      {
        q: "Why don't all matcha tins list their cultivar?",
        a: "Most commercial tins are blends of several cultivars bought from different farms and adjusted each season, so there is no single cultivar name to print on the label.",
      },
    ],
    relatedSlugs: [
      "tea-species-for-matcha-camellia-sinensis",
      "single-origin-vs-blended-matcha",
      "first-harvest-vs-second-harvest-matcha",
    ],
  },
  {
    slug: "single-origin-vs-blended-matcha",
    metaTitle: "Single-origin vs. blended matcha",
    title: "Single-origin vs. blended matcha (gogumi): how to choose",
    category: "botany",
    eyebrow: "Sourcing",
    dek: "Why tea masters blend harvests for consistency—and when single-garden matcha rewards closer attention.",
    metaDescription:
      "Compare single-origin estate matcha with traditional gogumi blends: flavour character, year-round consistency, and which suits straight bowls or cafés.",
    publishedAt: "2026-06-18",
    updatedAt: "2026-12-09",
    readMinutes: 4,
    hero: {
      src: "/images/journal/single-origin-vs-blended-matcha.webp",
      alt: "Song-style painting contrasting a single misty Fanjing Mountain tea terrace with woven harvest baskets arranged on a sorting tray",
    },
    blocks: [
      {
        type: "p",
        text: "Order a matcha latte at a steady neighbourhood café in January and again in August, and it will usually taste the same. Behind that reliability is a quiet craft called gogumi—the traditional practice of blending matcha across different gardens, cultivars, and microclimates. At the same time, more tea drinkers are seeking out single-origin tins from one mountain garden. Understanding what each gives you makes choosing much simpler.",
      },
      {
        type: "h2",
        text: "Why traditional tea houses blend (gogumi)",
      },
      {
        type: "p",
        text: "Most large tea houses do not grow all the leaf they sell. They buy dried tencha from dozens of small farms spread across different valleys and elevations. Because spring weather never repeats itself—one year brings warm sun early, the next brings cold rain—raw tencha shifts in colour, sweetness, and briskness from harvest to harvest.",
      },
      {
        type: "p",
        text: "A master blender cups each incoming lot on white porcelain trays and combines them with care: a bright, crisp lot to lift aroma, a deeper, rounder lot for body, and a vivid emerald lot for colour. When an unusually rainy spring thins out sweetness in one valley, another valley's harvest fills the gap. For high-volume cafés or pastry kitchens that cannot rewrite their recipes every season, a good gogumi blend is genuinely valuable because it delivers the exact same cup year-round.",
      },
      {
        type: "h2",
        text: "What single-garden, single-cultivar matcha offers instead",
      },
      {
        type: "p",
        text: "Single-origin matcha works more like a single-vineyard wine or a seasonal farm crop. Instead of smoothing out the weather, it lets the season speak. A misty, slow spring on Fanjing Mountain produces a softer, more savoury cup than a brighter, drier spring.",
      },
      {
        type: "p",
        text: "At Guirui, we do not buy tencha on a wholesale market or blend across provinces. Our family tends our own bushes inside the Fanjing Mountain World Heritage Site, hand-picks the leaves alongside our village, and mills them ourselves. Keeping every tin single-origin and single-cultivar means full traceability back to one mountain garden, with no borrowed story and no hidden filler lots.",
      },
      {
        type: "table",
        caption: "Single-origin vs. gogumi blended matcha",
        headers: ["Factor", "Single-Origin Matcha", "Blended (Gogumi) Matcha"],
        rows: [
          ["Source & traceability", "One farm or mountain garden, often one cultivar", "Multiple farms, regions, or cultivars combined"],
          ["Flavour across seasons", "Reflects specific soil, spring weather, and vintage", "Calibrated for a consistent house profile year-round"],
          ["Best suited for", "Straight bowls (usucha/koicha) and origin-focused drinkers", "Busy cafés and kitchens needing identical flavour every month"],
        ],
      },
      {
        type: "h2",
        text: "How to choose for your own routine",
      },
      {
        type: "p",
        text: "Neither approach is automatically better—they solve different needs. If you run a multi-bar café where consistency across thousands of milk drinks is essential, a well-made gogumi blend makes life easier. If you whisk matcha straight with water in the morning, or want to know the exact mountain and family behind your tin, single-origin matcha rewards taking a slower look.",
      },
      {
        type: "p",
        text: "When reading any tin, look for plain facts rather than grand claims: which mountain or region grew the leaf, which harvest it came from, and whether the maker grew the tea themselves or assembled lots from brokers. Knowing what is inside the tin lets you pick the right matcha for how you actually drink.",
      },
      { type: "cta", href: "/journal/matcha-cultivars-explained", label: "Read about cultivars" },
      { type: "cta", href: "/origin", label: "Visit our Fanjing Mountain garden" },
    ],
    faq: [
      {
        q: "Does 'single origin' mean single cultivar?",
        a: "Not always. Single origin means one farm or growing region, though a single estate may grow several cultivars. Every Guirui matcha grade is both single-origin and single-cultivar.",
      },
      {
        q: "Does single-origin matcha taste slightly different from year to year?",
        a: "Yes, gently so. Just as rain and temperature shift each spring on Fanjing Mountain, a single-origin harvest carries the natural character of that season's weather.",
      },
      {
        q: "Can cafés use single-origin matcha?",
        a: "Yes. Many specialty cafés now feature single-origin matcha on their menu for the same reason they serve single-origin espresso—to share traceability and distinct seasonal character with their guests.",
      },
    ],
    relatedSlugs: [
      "matcha-cultivars-explained",
      "how-to-buy-quality-matcha-us-canada",
      "guizhou-matcha-old-tea-province",
    ],
  },
  {
    slug: "first-harvest-vs-second-harvest-matcha",
    metaTitle: "First vs. second harvest matcha",
    title: "First harvest vs. second harvest matcha: what changes in the bowl",
    category: "botany",
    eyebrow: "Harvest",
    dek: "Why spring shoots hold more sweetness, how summer harvests behave in lattes, and how our grades differ across both.",
    metaDescription:
      "Compare first-harvest spring matcha with second-harvest summer matcha: umami sweetness, colour, astringency, and which belongs in straight bowls vs. lattes.",
    publishedAt: "2026-06-10",
    updatedAt: "2026-12-09",
    readMinutes: 5,
    hero: {
      src: "/images/journal/first-harvest-vs-second-harvest-matcha.webp",
      alt: "Song-style botanical study comparing a tender pale-jade spring tea shoot in morning mist with fuller summer leaves in sunlight",
    },
    blocks: [
      {
        type: "p",
        text: "After the autumn chill settles over Fanjing Mountain, our tea bushes go quiet. They push no new buds and spend the cold months drawing nutrients down into their roots. When spring rain warms the soil again, all of that stored nourishment rushes upward into the first tender shoots of the year. That opening spring flush—and the summer harvest that follows it—behave very differently once milled into matcha.",
      },
      {
        type: "h2",
        text: "Winter dormancy and the first spring flush (ichibancha)",
      },
      {
        type: "p",
        text: "During winter dormancy, tea roots store carbohydrates and amino acids, especially L-theanine. When the bush wakes up in spring, it channels those reserves into its first harvest (ichibancha). Because spring days are mild and mountain mist softens the sunlight, less L-theanine converts into bitter catechins.",
      },
      {
        type: "p",
        text: "Once shaded before hand-picking, those opening spring leaves stay thin, supple, and rich in chlorophyll and savoury sweetness. On Fanjing Mountain, our village pickers move down the rows in cool morning mist, taking only the tender bud and top leaves while leaving older foliage on the branch so the bush keeps its strength. Whisked with warm water alone, first-harvest matcha gives a soft, creamy mouthfeel and bright jade colour with very little astringency.",
      },
      {
        type: "h2",
        text: "Why warmer summer light raises catechins in the second harvest (nibancha)",
      },
      {
        type: "p",
        text: "After spring picking, the bushes rest before pushing a second flush in warmer summer weather (nibancha). Longer days, higher temperatures, and stronger sunlight speed up leaf growth and shift the chemistry inside the leaf: amino acids convert more rapidly into catechins, the polyphenols that bring crisp, brisk green-tea bite.",
      },
      {
        type: "p",
        text: "That briskness is not a defect—it simply suits different drinks. Warmer summer sun also thickens the leaf's cell walls slightly, giving second-harvest tencha a deeper, more structured green-tea presence. Against steamed milk, oat milk, ice, or sweet pastry dough, delicate spring umami can get lost, whereas second-harvest matcha cuts cleanly through dairy and sugar without turning flat.",
      },
      {
        type: "table",
        caption: "First harvest vs. second harvest comparison",
        headers: ["Harvest", "Season & chemistry", "Cup character", "Ideal preparation"],
        rows: [
          [
            "First harvest (ichibancha)",
            "Spring after winter rest; high amino acids, lower catechins",
            "Creamy, sweet umami, vivid jade colour, low bitterness",
            "Straight usucha, thick koicha, gentle lattes",
          ],
          [
            "Second harvest (nibancha)",
            "Summer warmth and stronger sun; higher catechins, firmer leaf",
            "Brisker, bolder green-tea bite, deeper earthy body",
            "Milk lattes, iced drinks, and baking",
          ],
        ],
      },
      {
        type: "h2",
        text: "How Guirui grades matcha across both harvests",
      },
      {
        type: "p",
        text: "We hand-pick only two harvests a year—spring and summer—and leave the bushes to rest rather than pushing late-season flushes. Rather than treating harvest timing as vague marketing, we describe each grade plainly:",
      },
      {
        type: "list",
        items: [
          "Everyday and café grades (10–25 µm): Drawn from first or second harvests, milled for cafés and kitchens that want brisk tea character to stand up to milk, ice, or baking without paying for straight-bowl delicacy.",
          "Ceremonial grade (10–15 µm): Strictly first-harvest spring leaf, balanced for daily usucha with water as well as clean lattes.",
          "Fine and flagship ceremonial grades (5–10 µm): Strictly first-harvest spring leaf from select garden lots, milled ultra-fine for straight bowls and thick koicha.",
        ],
      },
      { type: "cta", href: "/products/ceremonial-matcha", label: "Shop First-Harvest Ceremonial Matcha" },
      { type: "cta", href: "/journal/how-matcha-is-graded", label: "See how matcha is graded" },
    ],
    faq: [
      {
        q: "Can you drink second-harvest matcha straight with water?",
        a: "You can, though it will taste noticeably brisker and more astringent than first-harvest matcha. Most drinkers prefer second-harvest tea with milk, ice, or in baking.",
      },
      {
        q: "Why is second-harvest matcha less expensive than first-harvest?",
        a: "First-harvest spring shoots grow slowly after winter dormancy, yield less leaf per acre, and hold higher concentrations of sweet amino acids prized for straight bowls.",
      },
      {
        q: "Does Guirui pick a third or fourth harvest?",
        a: "No. We hand-pick only spring and summer harvests in rotation so our bushes have time to recover and store nutrients for the next spring.",
      },
    ],
    relatedSlugs: [
      "how-matcha-is-graded",
      "why-shade-growing-matters-for-matcha",
      "latte-or-ceremonial",
    ],
  },
]
