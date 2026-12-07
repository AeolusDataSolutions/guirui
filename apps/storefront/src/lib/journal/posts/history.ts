import type { JournalArticle } from "../types.ts"

export const HISTORY_ARTICLES: JournalArticle[] = [
  {
    slug: "guizhou-matcha-old-tea-province",
    title: "Guizhou matcha: a new name from an old tea province",
    category: "history",
    eyebrow: "Origins",
    dek: "Why the high, misty mountains of Guizhou suit shade-grown spring tea and how one family carries it forward.",
    metaDescription:
      "Why Guizhou's high misty mountains and mineral soil suit shade-grown matcha, and how our family carries powdered tea forward on Fanjing Mountain.",
    publishedAt: "2026-12-06",
    readMinutes: 5,
    hero: {
      src: "/images/journal/guizhou-matcha-old-tea-province.webp",
      alt: "Song-style painting of mist-wrapped terraced tea gardens below Fanjing Mountain with woven baskets of spring tea leaves",
    },
    blocks: [
      {
        type: "callout",
        title: "At a glance",
        text: "Guizhou sits in southwest China's misty highland belt, with cool springs, frequent cloud cover, and acidic mountain soil. On Fanjing Mountain, our family began shading and milling our tea trees in 2015, building on centuries of Guizhou green tea farming.",
      },
      {
        type: "p",
        text: "Most English-language tea guides treat Guizhou as a newcomer to matcha. In fact, Guizhou is one of China's oldest tea-growing provinces, with wild and cultivated Camellia sinensis bushes documented across its misty valleys for centuries.",
      },
      {
        type: "h2",
        text: "What Fanjing Mountain gives the tea bush",
      },
      {
        type: "p",
        text: "Matcha asks for tender, slow-growing spring shoots that stay sweet rather than turning sharply astringent in harsh sun. Fanjing Mountain (Fanjingshan) provides natural cloud cover and frequent rain for much of the year, alongside native pine and broadleaf forest.",
      },
      {
        type: "list",
        items: [
          "High elevation slows spring leaf growth, concentrating savoury amino acids in young shoots.",
          "Persistent mountain mist filters direct sunlight even before shade netting is stretched over the rows.",
          "Our garden rests trees in rotation, feeds the soil with local plant ash and forest compost, and never sprays pesticide.",
        ],
      },
      {
        type: "h2",
        text: "From family green tea to small-batch matcha",
      },
      {
        type: "p",
        text: "Our grandparents tended these same bushes for loose-leaf green tea. In 2015, our family began shading the spring shoots, steaming and drying the leaves flat, and milling them cleanly into fine powder.",
      },
      {
        type: "table",
        caption: "Fanjing Mountain tea garden conditions",
        headers: ["Factor", "Fanjing Mountain condition", "Effect in the bowl"],
        rows: [
          ["Climate", "Cool highland springs with frequent mist and rain", "Gentle, slow leaf growth with rounded sweetness"],
          ["Biodiversity", "Tea rows interplanted among native forest species", "Balanced garden ecosystem without sprays"],
          ["Harvest", "Hand-picked spring and summer flushes in small batches", "Whole young buds selected at peak tenderness"],
        ],
      },
      {
        type: "p",
        text: "Because the garden lies inside a protected UNESCO World Heritage Site, it cannot simply be expanded to chase volume. The mountain sets the size of each harvest.",
      },
      { type: "cta", href: "/origin", label: "Read our mountain origin story" },
      { type: "cta", href: "/products/ceremonial-matcha", label: "Shop Ceremonial Matcha" },
    ],
    faq: [
      {
        q: "Where is Guizhou matcha grown?",
        a: "Guizhou lies in mountainous southwest China. Our family's garden sits inside Fanjing Mountain in Tongren, wrapped in forest and mist.",
      },
      {
        q: "Is Guizhou matcha steamed like Japanese matcha?",
        a: "Yes. Like traditional Japanese tencha, our tea leaves are shaded before harvest, steamed quickly to lock in bright green colour, air-dried, deveined, and finely milled.",
      },
      {
        q: "Does Guizhou matcha taste different from Uji matcha?",
        a: "Terroir and cultivar shape every region. Our first-harvest ceremonial matcha is creamy, rounded, and naturally sweet with a lingering finish.",
      },
    ],
    relatedSlugs: [
      "chinese-and-japanese-matcha-side-by-side",
      "whisked-tea-song-china",
      "how-green-tea-is-turned-into-matcha",
    ],
  },
  {
    slug: "chinese-and-japanese-matcha-side-by-side",
    title: "Chinese and Japanese matcha, side by side",
    category: "history",
    eyebrow: "Origins",
    dek: "Where whisked powdered tea began, how Japan refined it, and how Chinese and Japanese matcha compare today.",
    metaDescription:
      "A clear, respectful comparison of Chinese and Japanese matcha: shared Song-dynasty roots, steaming, milling, cultivars, and how they taste in the bowl.",
    publishedAt: "2026-11-29",
    readMinutes: 6,
    hero: {
      src: "/images/journal/chinese-and-japanese-matcha-side-by-side.webp",
      alt: "Song-style painting of two bowls of bright green matcha side by side on a wooden table in a misty mountain pavilion",
    },
    blocks: [
      {
        type: "callout",
        title: "Quick comparison",
        text: "Whisked powdered tea began in Song-dynasty China (diancha) and was carried to Japan in 1191, where centuries of refinement shaped modern ceremonial tea. Today, quality matcha from both countries uses shade-growing, steaming, tencha sorting, and micron-fine milling.",
      },
      {
        type: "p",
        text: "When people ask how Chinese matcha compares with Japanese matcha, the most helpful answer starts with history rather than rivalry. Both belong to the same continuous thread of tea craft.",
      },
      {
        type: "h2",
        text: "One shared origin, two distinct histories",
      },
      {
        type: "p",
        text: "Powdered tea whisked in a bowl flourished across China during the Tang and Song dynasties (618–1279). In 1191, the monk Eisai brought tea seeds and Song whisking techniques to Japan. After China pivoted toward steeped loose-leaf tea in the Ming dynasty, Japan preserved and elevated whisked tea through chanoyu, shade cultivation, and dedicated tencha processing.",
      },
      {
        type: "h2",
        text: "What separates good matcha from poor matcha in either country",
      },
      {
        type: "p",
        text: "Country of origin alone never guarantees quality. Unshaded, pan-fired green tea ground into coarse powder exists in many markets, while true shaded, steamed, deveined tencha milled to 5–15 microns delivers sweet, frothy matcha wherever it is carefully made.",
      },
      {
        type: "table",
        caption: "Chinese and Japanese matcha craft side by side",
        headers: ["Element", "Traditional Japanese Matcha", "Guirui Guizhou Matcha"],
        rows: [
          ["Historical lineage", "Chanoyu tradition rooted in 1191 Song transmission", "Carrying Song diancha forward in a Chinese mountain garden"],
          ["Cultivation", "Shade-grown prior to spring harvest", "Shade-grown in misty highland rows without sprays"],
          ["Kill-green step", "Steamed to preserve colour and sweetness", "Steamed, air-dried flat, and deveined into tencha"],
          ["Milling", "Granite stone mills or modern fine mills", "Finely milled by machine in small batches (5–25 µm across grades)"],
        ],
      },
      {
        type: "h2",
        text: "How to choose for your own bowl",
      },
      {
        type: "p",
        text: "Look for transparent harvest timing (first harvest for straight whisking), light-tight tins, and clear preparation guidance. Taste both side by side at 75°C to judge texture, sweetness, and finish for yourself.",
      },
      { type: "cta", href: "/journal/guizhou-matcha-old-tea-province", label: "Explore Guizhou matcha" },
      { type: "cta", href: "/brew/usucha", label: "Whisk a bowl of usucha" },
    ],
    faq: [
      {
        q: "Did matcha originate in China or Japan?",
        a: "Whisked powdered tea (diancha) originated in China by the Song dynasty. Japan adopted the practice in the late 12th century and developed shade-grown tencha and the Japanese tea ceremony.",
      },
      {
        q: "Is all Chinese matcha culinary grade?",
        a: "No. While low-cost unshaded green tea powder is sold globally as matcha, estate gardens in regions like Guizhou shade, hand-pick, steam, and mill first-harvest ceremonial grades.",
      },
    ],
    relatedSlugs: [
      "guizhou-matcha-old-tea-province",
      "whisked-tea-song-china",
      "history-of-matcha",
    ],
  },
  {
    slug: "whisked-tea-song-china",
    title: "Whisked tea began in Song-dynasty China",
    category: "history",
    eyebrow: "Origins",
    dek: "Before the Japanese tea ceremony, there was diancha: powdered tea whisked in a bowl.",
    metaDescription:
      "Explore the history of diancha in Song-dynasty China, how whisked powdered tea travelled to Japan in 1191, and how Guirui carries it forward.",
    publishedAt: "2026-11-09",
    readMinutes: 3,
    hero: {
      src: "/images/brew/journal-diancha.webp",
      alt: "Song dynasty scholars whisking and comparing powdered tea in dark bowls in a pine garden",
    },
    blocks: [
      {
        type: "p",
        text: "Matcha is usually linked with Japan, but whisked powdered tea has an older home. It was central to tea culture in China during the Song dynasty (960 to 1279).",
      },
      { type: "h2", text: "Diancha, 点茶" },
      {
        type: "p",
        text: "The Song practice is called diancha (点茶). Tea was ground to a fine powder and whisked with hot water in a bowl. It is the same basic idea as whisking usucha today: powder, hot water, a bowl and a whisk.",
      },
      {
        type: "p",
        text: "Dark-glazed bowls, such as Jian ware from Fujian, were prized because the pale foam showed so well against them. A dark bowl is still a good choice for matcha.",
      },
      {
        type: "p",
        text: "In 1191 the monk Eisai brought tea seeds and the practice to Japan. There it later grew into the Japanese tea ceremony and the matcha we know.",
      },
      {
        type: "image",
        src: "/images/brew/journal-diancha.webp",
        alt: "Song dynasty scholars whisking and comparing powdered tea in dark bowls in a pine garden",
        caption: "An illustration painted in the style of Song-dynasty tea scenes.",
      },
      {
        type: "p",
        text: "The illustrations on this site are painted in the style of Song-dynasty art, as a nod to where whisked tea began. They are new works, not museum pieces.",
      },
      {
        type: "p",
        text: "Guirui is grown in Guizhou, at Fanjing Mountain, a UNESCO World Heritage Site since 2018. One mountain. One small farm.",
      },
      { type: "cta", href: "/brew", label: "Whisk your first bowl" },
    ],
    faq: [
      {
        q: "What does diancha mean?",
        a: "Diancha (点茶) literally refers to dotting or whisking hot water onto powdered tea in a bowl to create a luminous, creamy foam.",
      },
      {
        q: "Why did Song tea drinkers prefer black bowls?",
        a: "Dark iron-glazed Jian ware provided high visual contrast against bright white and jade tea foam, making foam texture easy to judge.",
      },
    ],
    relatedSlugs: [
      "history-of-matcha",
      "history-of-the-chawan",
      "guizhou-matcha-old-tea-province",
    ],
  },
  {
    slug: "history-of-matcha",
    title: "The complete history of matcha: from Song diancha to today",
    category: "history",
    eyebrow: "History",
    dek: "How compressed Tang cakes became Song powdered tea, crossed the sea in 1191, and evolved into modern matcha.",
    metaDescription:
      "Follow the complete history of matcha from Tang steamed bricks and Song-dynasty diancha in China to 12th-century Japan, Uji shading, and modern tea bars.",
    publishedAt: "2026-11-01",
    readMinutes: 6,
    hero: {
      src: "/images/journal/history-of-matcha.webp",
      alt: "Song-style handscroll showing steamed tea milling, mountain tea travel, and a dark bowl of bright green matcha",
    },
    blocks: [
      {
        type: "callout",
        title: "Timeline summary",
        text: "Steamed tea bricks boiled in the Tang dynasty evolved into whisked powdered tea (diancha) in Song-dynasty China. Brought to Japan in 1191 by the monk Eisai, it was transformed through shaded tencha farming in Uji and Sen no Rikyū's chanoyu into the matcha drunk worldwide today.",
      },
      {
        type: "h2",
        text: "1. Tang dynasty: steamed tea cakes (618–907)",
      },
      {
        type: "p",
        text: "Early Chinese tea processing relied on steaming fresh leaves, pounding them, and pressing them into cakes for travel. As Lu Yu described in The Classic of Tea, pieces of roasted cake were ground and simmered in cauldrons.",
      },
      {
        type: "h2",
        text: "2. Song dynasty: the birth of whisked tea (960–1279)",
      },
      {
        type: "p",
        text: "Song tea makers stopped boiling tea in pots and began grinding dried tea cakes into fine powder on stone mills, whisking it directly in Jian-ware bowls with bamboo whisks. Competitions judged whose foam clung cleanly to the dark glaze.",
      },
      {
        type: "h2",
        text: "3. Ming shift in China, flowering in Japan",
      },
      {
        type: "p",
        text: "In 1391, the Ming court shifted from compressed powdered tea cakes to whole-leaf steeped tea, and pan-firing replaced steaming across most of China. Meanwhile in Japan—where Eisai had introduced tea seeds and Song whisking in 1191—tea farmers developed covered shade cultivation to sweeten the leaf, and masters such as Sen no Rikyū shaped chanoyu around thick koicha and thin usucha.",
      },
      {
        type: "table",
        caption: "Key milestones in matcha history",
        headers: ["Era", "Place", "Key shift"],
        rows: [
          ["Tang (618–907)", "China", "Steamed compressed tea cakes ground and simmered"],
          ["Song (960–1279)", "China", "Diancha: powdered tea whisked with bamboo in black bowls"],
          ["1191", "China to Japan", "Monk Eisai brings tea seeds and whisking method to Japan"],
          ["16th century", "Uji, Japan", "Shade cultivation (oishita-en) and chanoyu ritual mature"],
          ["2015–present", "Global & Guizhou", "Modern revival of single-origin estate matcha in China and worldwide"],
        ],
      },
      { type: "cta", href: "/journal/history-of-green-tea", label: "Read the history of green tea" },
      { type: "cta", href: "/glossary#diancha", label: "See diancha in the glossary" },
    ],
    faq: [
      {
        q: "Why did China stop making powdered tea in the 14th century?",
        a: "The Ming dynasty court banned tribute tea cakes in 1391 to reduce labour burdens on farmers, shifting Chinese tea culture toward whole-leaf steeped teas.",
      },
      {
        q: "When did shade-growing begin for matcha?",
        a: "Covered shade cultivation developed in 16th-century Japan when farmers protected tea bushes from frost with reed screens and discovered the shaded leaves tasted far sweeter.",
      },
    ],
    relatedSlugs: [
      "whisked-tea-song-china",
      "history-of-green-tea",
      "history-of-the-chawan",
    ],
  },
  {
    slug: "history-of-green-tea",
    title: "The history of green tea: from southwest China to the modern cup",
    category: "history",
    eyebrow: "History",
    dek: "How wild Camellia sinensis leaves in southwest China became steamed cakes, pan-fired leaves, and modern matcha.",
    metaDescription:
      "Trace the history of green tea from wild mountain trees in southwest China through Tang steaming, Ming pan-firing, and global green tea traditions.",
    publishedAt: "2026-10-24",
    readMinutes: 5,
    hero: {
      src: "/images/journal/history-of-green-tea.webp",
      alt: "Song-style painting of wild green tea trees clinging to misty limestone cliffs above a steaming clay hearth",
    },
    blocks: [
      {
        type: "callout",
        title: "Key takeaway",
        text: "All true tea—green, oolong, black, white, and matcha—comes from Camellia sinensis, native to southwest China's mountain forests. Green tea preserves the fresh leaf's vibrant colour by applying heat quickly (steaming or pan-firing) to halt oxidation.",
      },
      {
        type: "p",
        text: "Long before tea became a global daily habit, wild tea trees grew in the misty cloud forests spanning Yunnan, Guizhou, and Sichuan. Early communities chewed fresh buds and simmered bitter forest leaves in clay pots.",
      },
      {
        type: "h2",
        text: "Steaming came before pan-firing",
      },
      {
        type: "p",
        text: "Before loose-leaf green tea existed, steaming was the standard way to stop fresh leaves from browning. By the Tang and Song dynasties, steamed tea cakes were traded across Asia, giving rise to powdered tea.",
      },
      {
        type: "h2",
        text: "The great divergence: pan-fired vs. steamed",
      },
      {
        type: "p",
        text: "When Ming-era tea makers began roasting leaves in hot iron woks (shaqing), Chinese loose-leaf teas developed nutty, floral notes, while Japan kept and refined steaming—keeping the leaf supple, grassy, and emerald green, ideal for gyokuro, sencha, and matcha.",
      },
      {
        type: "table",
        caption: "Two ways to fix green tea leaves",
        headers: ["Method", "Heat source", "Typical flavour and use"],
        rows: [
          ["Steaming", "Hot steam for seconds", "Deep green colour, sweet umami, used for tencha/matcha and sencha"],
          ["Pan-firing", "Hot iron wok or drum", "Toasted chestnut aroma, golden liquor, used for Chinese loose-leaf teas"],
        ],
      },
      { type: "cta", href: "/journal/how-green-tea-is-turned-into-matcha", label: "See how green tea becomes matcha" },
      { type: "cta", href: "/journal/tea-species-for-matcha-camellia-sinensis", label: "Learn about Camellia sinensis" },
    ],
    faq: [
      {
        q: "Where did green tea originate?",
        a: "Botanical and historical evidence places the origin of Camellia sinensis in southwest China, spanning today's Yunnan, Guizhou, and Sichuan regions.",
      },
      {
        q: "What makes green tea 'green'?",
        a: "Applying heat (steaming or pan-firing) soon after picking deactivates natural enzymes, preventing oxidation and locking in chlorophyll.",
      },
    ],
    relatedSlugs: [
      "history-of-matcha",
      "how-green-tea-is-turned-into-matcha",
      "what-is-hojicha",
    ],
  },
  {
    slug: "what-is-hojicha",
    title: "What is hojicha? The craft and flavour of roasted green tea powder",
    category: "history",
    eyebrow: "Tea Guide",
    dek: "How slow-roasting green tea turns emerald leaves amber-brown, drops caffeine naturally, and brings caramel warmth.",
    metaDescription:
      "Learn what hojicha is, how slow-roasting transforms green tea leaves into a warm caramel-sweet powder low in caffeine, and how to whisk a hojicha latte.",
    publishedAt: "2026-02-18",
    readMinutes: 4,
    hero: {
      src: "/images/brew/method-hojicha-latte.webp",
      alt: "A russet hojicha latte by a moon-gate window on an autumn evening",
    },
    blocks: [
      {
        type: "callout",
        title: "Quick answer",
        text: "Hojicha is green tea that has been slow-roasted over high heat until the leaves turn reddish-amber. Roasting removes grassiness and astringency, lowers caffeine, and creates warm notes of toasted grain and caramel.",
      },
      {
        type: "p",
        text: "Unlike matcha, which protects chlorophyll under shade and gentle steam, hojicha embraces heat. Originally crafted in 1920s Kyoto to make use of late-season leaves and stems, hojicha quickly earned a loyal following for evenings and autumn.",
      },
      {
        type: "h2",
        text: "Why roasting changes both taste and caffeine",
      },
      {
        type: "p",
        text: "During roasting, leaf sugars caramelize while volatile grassy compounds evaporate. High roasting heat also sublimates part of the leaf's natural caffeine, leaving a comforting cup gentle enough for after dinner.",
      },
      {
        type: "table",
        caption: "Matcha vs. roasted hojicha powder",
        headers: ["Trait", "Ceremonial Matcha", "Roasted Hojicha"],
        rows: [
          ["Processing", "Shaded, steamed, deveined, finely milled", "Green tea slow-roasted to amber, then finely milled"],
          ["Colour", "Luminous jade green", "Warm russet brown"],
          ["Taste", "Creamy, sweet umami, gentle grassiness", "Toasty, nutty, caramel-sweet, zero bitterness"],
          ["Best time", "Morning or afternoon", "Afternoon, after dinner, or cool evenings"],
        ],
      },
      { type: "cta", href: "/products/roasted-hojicha", label: "Shop Roasted Hojicha" },
      { type: "cta", href: "/brew/hojicha-latte", label: "Make a hojicha latte" },
    ],
    faq: [
      {
        q: "Is hojicha a kind of matcha?",
        a: "No. Both can be milled into fine powder, but matcha is unroasted, shade-grown green tea, whereas hojicha is roasted green tea with warm caramel notes.",
      },
      {
        q: "Why does roasted hojicha work so well with milk?",
        a: "Its toasted caramel and cocoa notes stand up cleanly to steamed oat, almond, or dairy milk without needing heavy sweetener.",
      },
    ],
    relatedSlugs: [
      "latte-or-ceremonial",
      "baking-with-matcha-and-hojicha",
      "history-of-green-tea",
    ],
  },
  {
    slug: "omotesenke-vs-urasenke-matcha-foam",
    title: "Omotesenke vs. Urasenke: why some bowls have thick foam and others do not",
    category: "history",
    eyebrow: "Tradition",
    dek: "How different tea schools think about surface foam—and why thin tea does not have only one right look.",
    metaDescription:
      "Understand Omotesenke and Urasenke matcha foam styles: why Urasenke favours full microfoam while Omotesenke leaves a quiet crescent of green tea.",
    publishedAt: "2026-02-10",
    readMinutes: 4,
    hero: {
      src: "/images/brew/method-usucha.webp",
      alt: "A bowl of frothy usucha beside a bamboo whisk, osmanthus cakes and a plum blossom branch",
    },
    blocks: [
      {
        type: "callout",
        title: "Key insight",
        text: "A thick blanket of microfoam is not the only authentic way to serve usucha. In traditional Japanese chanoyu, Urasenke bowls are whisked until completely covered in velvety foam, while Omotesenke leaves an open crescent of dark jade liquid showing.",
      },
      {
        type: "p",
        text: "Many beginners worry when their whisked bowl has smooth patches instead of uniform cappuccino-like foam. Knowing the two main classical approaches takes that pressure off.",
      },
      {
        type: "h2",
        text: "How the two styles compare",
      },
      {
        type: "table",
        caption: "Traditional usucha foam styles",
        headers: ["Style", "Visual surface", "Mouthfeel"],
        rows: [
          ["Urasenke", "Full, even layer of fine microfoam across the bowl", "Airy, creamy, soft on the first sip"],
          ["Omotesenke", "Lighter foam pulled back to reveal a crescent of clear tea", "Slightly denser, brisker, liquid-forward"],
        ],
      },
      {
        type: "p",
        text: "In both schools, the powder must still be completely suspended with zero dry clumps at the bottom. Foam is a matter of finishing wrist speed and preference, not a pass-or-fail test.",
      },
      { type: "cta", href: "/journal/w-and-m-whisking-motion-for-microfoam", label: "Master the whisking motion" },
      { type: "cta", href: "/brew/usucha", label: "Follow our usucha guide" },
    ],
    faq: [
      {
        q: "Does more foam make matcha taste sweeter?",
        a: "Fine microfoam softens the initial texture on the tongue, making the bowl feel creamier, though water temperature and harvest quality drive actual sweetness.",
      },
    ],
    relatedSlugs: [
      "w-and-m-whisking-motion-for-microfoam",
      "history-of-matcha",
      "how-to-choose-a-matcha-whisk-chasen",
    ],
  },
]
