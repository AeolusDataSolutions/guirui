import type { JournalArticle } from "../types.ts"

export const HISTORY_ARTICLES: JournalArticle[] = [
  {
    slug: "guizhou-matcha-old-tea-province",
    metaTitle: "Guizhou matcha and its tea origins",
    title: "Guizhou matcha: a new name from an old tea province",
    category: "history",
    eyebrow: "Origins",
    dek: "Why the high, misty mountains of Guizhou suit shade-grown spring tea and how one family carries it forward.",
    metaDescription:
      "Why Guizhou's high misty mountains and mineral soil suit shade-grown matcha, and how our family carries powdered tea forward on Fanjing Mountain.",
    publishedAt: "2026-12-06",
    updatedAt: "2026-12-07",
    readMinutes: 6,
    hero: {
      src: "/images/journal/guizhou-matcha-old-tea-province.webp",
      alt: "Song-style painting of mist-wrapped terraced tea gardens below Fanjing Mountain with woven baskets of spring tea leaves",
    },
    blocks: [
      {
        type: "p",
        text: "Most English-language tea guides treat Guizhou as a newcomer to matcha. Stand in a tea garden in Tongren after an April rain, though, and the trees tell a longer story. Guizhou sits inside the mountainous southwest belt where wild and cultivated Camellia sinensis have grown for centuries, long before powdered tea became an international habit.",
      },
      {
        type: "p",
        text: "Our grandparents tended these bushes on Fanjing Mountain for loose-leaf green tea. The garden always smelled of wet earth, young shoots, and cedar mist. When our family began shading and milling our own leaves into matcha in 2015, we were not importing an unfamiliar crop—we were returning an older Chinese form of tea to mountain trees that already knew how to grow slowly.",
      },
      {
        type: "h2",
        text: "What Fanjing Mountain gives the tea bush",
      },
      {
        type: "p",
        text: "Matcha asks for tender spring shoots that hold onto sweetness rather than turning sharply bitter under harsh midday sun. Fanjing Mountain (Fanjingshan), in northeastern Guizhou, sits at high elevation with cool springs, frequent rain, and cloud cover that clings to the ridges well into the morning.",
      },
      {
        type: "p",
        text: "In Tongren's acidic, mineral-rich mountain soil, drainage is naturally sharp even during heavy downpours. Rather than clearing the hillside into monoculture rows, our garden interplants tea bushes among native pine, camphor, and broadleaf forest. Insects have predators nearby, and the canopy buffers sudden swings in wind and temperature.",
      },
      {
        type: "list",
        items: [
          "Cool highland air slows spring bud break, allowing amino acids such as L-theanine to accumulate in the young leaf.",
          "Persistent mountain mist diffuses direct sunlight even before shade nets are drawn over the rows ahead of harvest.",
          "Trees are rested in rotation so no bush is over-picked season after season.",
          "Every few seasons, a tree's leaves are left to drop back to the earth, returning nutrients directly to its roots.",
        ],
      },
      {
        type: "h2",
        text: "Feeding the soil without sprays",
      },
      {
        type: "p",
        text: "In our garden, the craft starts in the dirt rather than the mill. We have never sprayed pesticide on our trees. Instead, we feed the rows with local plant ash (草木灰, cǎomùhuī) from burned brushwood and with our own forest compost made from fallen wood and swept leaves. Nothing leaves the cycle.",
      },
      {
        type: "p",
        text: "Picking is done by hand with neighbours from our village twice a year, in spring and summer. We take only what the tree can give—the tender buds and top leaves—and leave the older foliage to sustain the bush through summer heat and winter frost.",
      },
      {
        type: "h2",
        text: "The 2015 shift to shading, steaming, and milling",
      },
      {
        type: "p",
        text: "Loose-leaf Chinese green teas are usually pan-fired in hot woks, which gives them a toasted chestnut aroma. To make matcha, we changed how we handle the fresh leaf after picking. Starting in 2015, we began shading our decades-old bushes before harvest, then steaming the leaves briefly within hours of picking to lock in deep chlorophyll green.",
      },
      {
        type: "p",
        text: "Once steamed, the leaves are gently air-dried flat and sorted to remove stems and tough central veins, leaving pure leaf blade—what tea makers call tencha. We then finely mill those dry flakes by machine in small batches, reaching 5 to 25 microns depending on the grade.",
      },
      {
        type: "table",
        caption: "Fanjing Mountain tea garden conditions",
        headers: ["Factor", "Fanjing Mountain condition", "Effect in the bowl"],
        rows: [
          ["Climate", "Cool highland springs with frequent mist and rain", "Slow leaf growth with rounded sweetness"],
          ["Soil care", "Acidic Tongren mountain loam fed with 草木灰 and forest compost", "Clean mineral finish without harshness"],
          ["Biodiversity", "Tea rows interplanted among native forest species", "Balanced garden ecosystem with zero sprays"],
          ["Harvest", "Hand-picked spring and summer flushes in small batches", "Whole young buds selected at peak tenderness"],
        ],
      },
      {
        type: "h2",
        text: "Why UNESCO protection caps our output",
      },
      {
        type: "p",
        text: "Fanjing Mountain became a UNESCO Biosphere Reserve in 1986 and a UNESCO World Heritage Site in 2018. Because our garden sits inside that protected boundary, land cannot simply be cleared or expanded to chase larger wholesale orders. The mountain sets the size of every harvest, and our tins are filled only with what those rested trees yield.",
      },
      { type: "cta", href: "/origin", label: "Read our mountain origin story" },
      { type: "cta", href: "/products/ceremonial-matcha", label: "Shop Ceremonial Matcha" },
    ],
    faq: [
      {
        q: "Where is Guizhou matcha grown?",
        a: "Guizhou lies in mountainous southwest China. Our family's garden sits inside Fanjing Mountain in Tongren, wrapped in native forest and mist.",
      },
      {
        q: "Is Guizhou matcha steamed like Japanese matcha?",
        a: "Yes. Like traditional Japanese tencha, our tea leaves are shaded before harvest, steamed quickly to preserve bright green colour, air-dried, deveined, and finely milled by machine.",
      },
      {
        q: "Does Guizhou matcha taste different from Uji matcha?",
        a: "Terroir, soil, and cultivar shape every tea region. Our first-harvest ceremonial matcha is creamy, rounded, and naturally sweet with a clean finish.",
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
    metaTitle: "Chinese vs. Japanese matcha",
    title: "Chinese and Japanese matcha, side by side",
    category: "history",
    eyebrow: "Origins",
    dek: "Where whisked powdered tea began, how Japan refined it, and how Chinese and Japanese matcha compare today.",
    metaDescription:
      "A clear, respectful comparison of Chinese and Japanese matcha: shared Song-dynasty roots, steaming, milling, cultivars, and how they taste in the bowl.",
    publishedAt: "2026-11-29",
    updatedAt: "2026-12-07",
    readMinutes: 6,
    hero: {
      src: "/images/journal/chinese-and-japanese-matcha-side-by-side.webp",
      alt: "Song-style painting of two bowls of bright green matcha side by side on a wooden table in a misty mountain pavilion",
    },
    blocks: [
      {
        type: "p",
        text: "When people ask how Chinese matcha compares with Japanese matcha, the clearest answer starts with history rather than rivalry. Whisked powdered tea is one continuous craft that travelled across water more than eight centuries ago, changed shape in two different climates, and is now grown carefully on both sides of the East China Sea.",
      },
      {
        type: "p",
        text: "Japan made matcha famous around the world, and tea growers everywhere owe a debt to the centuries of care Japanese farmers and tea masters poured into it. Understanding how the two traditions diverged—and what they still share—helps you judge any tin by what is actually inside it.",
      },
      {
        type: "h2",
        text: "From Song diancha to Eisai's 1191 crossing",
      },
      {
        type: "p",
        text: "During China's Song dynasty (960–1279), tea was steamed, pressed into cakes, ground into fine powder, and whisked directly in a bowl with hot water. That practice, called diancha (点茶), was the centre of Chinese tea life for three hundred years.",
      },
      {
        type: "p",
        text: "In 1191, the Japanese Tendai monk Eisai returned from studying in China with tea seeds and the Song whisking method. He planted seeds in Kyushu and Kyoto and later wrote Kissa Yōjōki (How to Stay Well by Drinking Tea, 1211), laying the groundwork for Japanese powdered tea.",
      },
      {
        type: "h2",
        text: "Why the two paths split in 1391",
      },
      {
        type: "p",
        text: "Back in China, the Ming dynasty founder Zhu Yuanzhang issued an edict in 1391 banning compressed tribute tea cakes to ease the heavy labour placed on tea-farming villages. Almost overnight, Chinese tea makers abandoned powdered cake tea and pivoted to whole loose leaves fixed in hot iron woks—giving rise to modern Chinese green, oolong, and black teas.",
      },
      {
        type: "p",
        text: "Japan never had that break. In the 16th century, tea growers in Uji began covering their bushes with straw and reed screens (oishita-en) to guard against frost and discovered that shade turned the leaves sweeter and deeper green. Tea masters such as Sen no Rikyū shaped chanoyu around thick koicha and thin usucha, turning whisked tea into a dedicated art.",
      },
      {
        type: "h2",
        text: "What separates good matcha from poor matcha in either country",
      },
      {
        type: "p",
        text: "Country of origin alone never guarantees what lands in your bowl. Unshaded, pan-fired green tea ground into coarse powder is sold as matcha in many markets, and it tastes flat, olive-brown, and bitter regardless of where it was packed. By contrast, true matcha—whether from Uji, Nishio, or Fanjing Mountain—depends on four non-negotiable steps: shade before harvest, rapid steaming, deveining into pure tencha leaf, and micron-fine milling.",
      },
      {
        type: "table",
        caption: "Chinese and Japanese matcha craft side by side",
        headers: ["Element", "Traditional Japanese Matcha", "Guirui Guizhou Matcha"],
        rows: [
          ["Historical lineage", "Chanoyu tradition rooted in 1191 Song transmission", "Carrying Song diancha forward in a Chinese mountain garden"],
          ["Cultivation", "Oishita-en shade-grown prior to spring harvest", "Shade-grown in misty highland rows without sprays"],
          ["Kill-green step", "Steamed to preserve chlorophyll and sweetness", "Steamed, air-dried flat, and deveined into tencha"],
          ["Milling", "Granite stone mills or modern fine mills", "Finely milled by machine in small batches (5–25 µm across grades)"],
        ],
      },
      {
        type: "h2",
        text: "How to evaluate either origin objectively",
      },
      {
        type: "p",
        text: "Rather than relying on a country name on the tin, look for harvest transparency—spring first harvest for straight whisking—and opaque, airtight tins that protect the powder from light and humidity. Notice also whether the maker tells you how the leaf was grown and processed, rather than hiding behind vague grading labels.",
      },
      {
        type: "p",
        text: "When you whisk a bowl at 75°C, pay attention to three things: vibrant jade colour, smooth suspension without grit on your tongue, and a sweet, savoury finish that lingers without harshness. Taste a Chinese mountain matcha and a Japanese Uji matcha side by side with the same water and whisk, and let your own palate tell you what each climate brings to the bowl.",
      },
      { type: "cta", href: "/journal/guizhou-matcha-old-tea-province", label: "Explore Guizhou matcha" },
      { type: "cta", href: "/brew/usucha", label: "Whisk a bowl of usucha" },
    ],
    faq: [
      {
        q: "Did matcha originate in China or Japan?",
        a: "Whisked powdered tea (diancha) originated in China by the Song dynasty. Japan adopted the practice in 1191 and developed covered shade cultivation (oishita-en) and the chanoyu tea ceremony.",
      },
      {
        q: "Is all Chinese matcha culinary grade?",
        a: "No. While low-cost unshaded green tea powder is sold globally, family gardens in Guizhou shade, hand-pick, steam, devein, and finely mill first-harvest ceremonial grades.",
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
    metaTitle: "Whisked tea in Song-dynasty China",
    title: "Whisked tea began in Song-dynasty China",
    category: "history",
    eyebrow: "Origins",
    dek: "Before the Japanese tea ceremony, there was diancha: powdered tea whisked in dark Jian-ware bowls.",
    metaDescription:
      "Explore the history of diancha in Song-dynasty China, Jian zhan black bowls, bamboo whisks, dou cha contests, and how Eisai carried it to Japan in 1191.",
    publishedAt: "2026-11-09",
    updatedAt: "2026-12-12",
    readMinutes: 6,
    hero: {
      src: "/images/journal/whisked-tea-song-china.webp",
      alt: "Song-style painting of a dark Jian ware bowl of pale-jade whisked tea beside a celadon porcelain ewer and bamboo whisk on a low wooden table",
    },
    blocks: [
      {
        type: "p",
        text: "Matcha is usually pictured in a Kyoto tea room, yet whisked powdered tea has an older home. For more than three centuries during China's Song dynasty (960–1279), grinding steamed tea to a fine powder and whisking it into thick, luminous foam in a bowl was the height of daily culture—practised by monks, poets, merchants, and emperors alike.",
      },
      {
        type: "h2",
        text: "From Tang boiled cakes to Song diancha (点茶)",
      },
      {
        type: "p",
        text: "During the earlier Tang dynasty (618–907), tea leaves were steamed, pounded, and pressed into bricks. As Lu Yu recorded in Cha Jing (The Classic of Tea), Tang drinkers broke off pieces of roasted cake, ground them, and simmered the tea in a bronze or iron cauldron with a pinch of salt.",
      },
      {
        type: "p",
        text: "Song tea makers left the cauldron behind. They steamed and pressed finer spring buds into prized tribute cakes, dried them carefully, and ground them on stone mills into a silky powder. Instead of boiling the tea, they placed the powder directly into a pre-warmed bowl, added hot water from a spouted ewer, and whipped it briskly with a split-bamboo whisk called a cha xian (茶筅). That method was called diancha (点茶)—literally, dotting water onto tea.",
      },
      {
        type: "h2",
        text: "Jian zhan bowls and the seven-pour whisking rhythm",
      },
      {
        type: "p",
        text: "To judge the foam clearly, Song drinkers prized dark iron-glazed stoneware bowls fired in Jianyang, Fujian, known as Jian zhan (建盏). Iron-rich glazes pulled into streaked 'hare's-fur' (兔毫) or iridescent 'oil-spot' (油滴) patterns in the kiln. Against that near-black surface, pale white-jade foam stood out with unmistakable contrast, and thick stoneware walls held heat steady while whisking.",
      },
      {
        type: "p",
        text: "In his treatise Daguan Cha Lun (Treatise on Tea of the Daguan Era, 1107), Emperor Huizong—himself an accomplished tea practitioner—described whisking diancha in a measured seven-pour rhythm. A small first splash of hot water turned the powder into a smooth paste; each subsequent pour was met with faster, lighter wrist strokes until the bowl filled with tight, creamy microfoam that clung to the rim without separating.",
      },
      {
        type: "h2",
        text: "Dou cha contests and the great tea treatises",
      },
      {
        type: "p",
        text: "Skill at diancha quickly grew into friendly and fierce competition known as dou cha (斗茶), or tea-fighting contests. Judges examined two things: the brightness of the foam and how long it held onto the inner wall of the Jian zhan without leaving a watery ring (called 'biting the bowl', 咬盏). Cai Xiang's 1049 treatise Cha Lu (Record of Tea) codified the water temperature, whisking speed, and bowl warming needed to win.",
      },
      {
        type: "p",
        text: "Even the spout of the kettle mattered. A narrow, curved spout allowed the tea maker to pour a steady, thread-thin stream of hot water while keeping one hand free to whisk. Warming the heavy stoneware bowl beforehand ensured the tea did not lose heat halfway through the seven pours, keeping the foam fine and glossy from rim to centre.",
      },
      {
        type: "image",
        src: "/images/brew/journal-diancha.webp",
        alt: "Song dynasty scholars whisking and comparing powdered tea in dark bowls in a pine garden",
        caption: "Scholars whisking and comparing tea foam in dark Jian-style bowls.",
      },
      {
        type: "h2",
        text: "1191: Eisai's crossing and the thread to today",
      },
      {
        type: "p",
        text: "In 1191, the Japanese Zen monk Eisai returned home from China carrying tea seeds and the Song diancha method. While China later shifted toward steeped whole-leaf teas during the Ming dynasty, Song whisked tea took root in Japanese monasteries and grew into chanoyu. Back on Fanjing Mountain in Guizhou, our family tends tea trees in that same southwestern soil—steaming, drying, and milling our spring harvest into bowls you can still whisk today.",
      },
      { type: "cta", href: "/brew", label: "Whisk your first bowl" },
    ],
    faq: [
      {
        q: "What does diancha mean?",
        a: "Diancha (点茶) refers to dotting hot water from a spouted ewer onto finely powdered tea in a bowl and whipping it with a bamboo whisk into dense foam.",
      },
      {
        q: "Why did Song tea drinkers prefer black Jian zhan bowls?",
        a: "Dark iron-glazed Jian ware from Fujian offered high contrast against pale jade tea foam and retained heat well during the seven-pour whisking sequence.",
      },
      {
        q: "What was dou cha?",
        a: "Dou cha (斗茶) were Song-dynasty tea-foam contests where participants competed to produce the brightest, longest-lasting foam that clung cleanly to the rim of the bowl.",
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
    metaTitle: "Matcha history from diancha to today",
    title: "The complete history of matcha: from Song diancha to today",
    category: "history",
    eyebrow: "History",
    dek: "How compressed Tang cakes became Song powdered tea, crossed the sea in 1191, and evolved into modern matcha.",
    metaDescription:
      "Follow the complete history of matcha from Tang steamed bricks and Song-dynasty diancha in China to 12th-century Japan, Uji shading, and modern tea bars.",
    publishedAt: "2026-11-01",
    updatedAt: "2026-12-07",
    readMinutes: 7,
    hero: {
      src: "/images/journal/history-of-matcha.webp",
      alt: "Song-style handscroll showing steamed tea milling, mountain tea travel, and a dark bowl of bright green matcha",
    },
    blocks: [
      {
        type: "p",
        text: "Every bowl of bright green matcha carries more than a thousand years of trial and adaptation. Its story moves from steamed bricks boiled over charcoal in Tang-dynasty China to bamboo-whisked foam in Song tea houses, across the sea to twelfth-century Kyoto, and finally back to mountain gardens in Guizhou and café counters around the world.",
      },
      {
        type: "h2",
        text: "Tang dynasty: steamed tea cakes (618–907)",
      },
      {
        type: "p",
        text: "Early Chinese tea makers needed a way to preserve fresh mountain leaves for long overland trips along trade routes. They steamed the picked leaves, pounded them in mortars, and pressed them into dense round cakes or bricks. As Lu Yu described in The Classic of Tea (Cha Jing), drinkers roasted a piece of cake over embers, crushed it, and simmered it in a cauldron of bubbling water with a pinch of salt.",
      },
      {
        type: "h2",
        text: "Song dynasty: the birth of whisked tea (960–1279)",
      },
      {
        type: "p",
        text: "By the Song dynasty, boiling gave way to whisking. Tea makers ground dried steamed tea into ultra-fine powder on stone mills, placed it directly into dark Jian-ware bowls, and whipped it with split-bamboo whisks (cha xian). Tea houses and imperial courts held dou cha foam contests, judging colour and how long the microfoam clung to the glaze.",
      },
      {
        type: "h2",
        text: "1191 and 1391: Eisai's crossing and the Ming shift",
      },
      {
        type: "p",
        text: "In 1191, the monk Eisai brought tea seeds and Song whisking methods from China to Japan, where Zen monasteries adopted powdered tea for long meditation sittings. Two centuries later, in 1391, the Ming emperor Zhu Yuanzhang abolished tribute tea cakes in China to relieve rural farmers of heavy pressing labour. China turned toward pan-fired loose-leaf tea, while Japan kept powdered tea alive.",
      },
      {
        type: "h2",
        text: "Sixteenth-century Uji shading and Sen no Rikyū",
      },
      {
        type: "p",
        text: "In the 1500s, growers in Uji, south of Kyoto, began covering their bushes with straw and reed screens (oishita-en) to shield young spring buds from late frost. They soon noticed that shaded leaves grew sweeter, softer, and far deeper green. Around the same time, tea master Sen no Rikyū refined chanoyu, establishing the quiet rituals of thick koicha and thin usucha.",
      },
      {
        type: "h2",
        text: "Mechanization, global cafés, and the 2015 Guirui revival",
      },
      {
        type: "p",
        text: "During the nineteenth and twentieth centuries, steam-powered rollers, electric drying chambers, and precision mills allowed matcha to scale beyond monastery walls while preserving its bright colour. Over the past two decades, iced lattes and café bars introduced whisked tea to cities everywhere, turning a quiet monastic drink into a daily morning habit.",
      },
      {
        type: "p",
        text: "In 2015, our family on Fanjing Mountain began shading and steaming our own decades-old bushes in Guizhou—returning powdered tea to the southwest Chinese highlands where Camellia sinensis first grew. Rather than chasing industrial volume, we hand-pick twice a year, rest our trees in rotation, and mill small batches by machine so each tin carries the taste of our mountain.",
      },
      {
        type: "table",
        caption: "Key milestones in matcha history",
        headers: ["Era", "Place", "Key shift"],
        rows: [
          ["Tang (618–907)", "China", "Steamed compressed tea cakes ground and simmered"],
          ["Song (960–1279)", "China", "Diancha: powdered tea whisked with bamboo in black bowls"],
          ["1191", "China to Japan", "Monk Eisai brings tea seeds and whisking method to Japan"],
          ["1391", "Ming China", "Imperial edict ends tribute cakes; China shifts to loose-leaf tea"],
          ["16th century", "Uji, Japan", "Reed shade cultivation (oishita-en) and chanoyu mature"],
          ["2015–present", "Guizhou & Global", "Revival of single-origin estate matcha on Fanjing Mountain and worldwide"],
        ],
      },
      { type: "cta", href: "/journal/history-of-green-tea", label: "Read the history of green tea" },
      { type: "cta", href: "/glossary#diancha", label: "See diancha in the glossary" },
    ],
    faq: [
      {
        q: "Why did China stop making powdered tea in the 14th century?",
        a: "In 1391, the Ming court banned compressed tribute tea cakes to reduce labour burdens on farmers, shifting Chinese tea culture toward steeped whole-leaf teas.",
      },
      {
        q: "When did shade-growing begin for matcha?",
        a: "Covered shade cultivation developed in 16th-century Japan when Uji farmers protected tea bushes from frost with reed screens and discovered the shaded leaves tasted far sweeter.",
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
    metaTitle: "The history of green tea in China",
    title: "The history of green tea: from southwest China to the modern cup",
    category: "history",
    eyebrow: "History",
    dek: "How wild Camellia sinensis leaves in southwest China became steamed cakes, pan-fired leaves, and modern matcha.",
    metaDescription:
      "Trace the history of green tea from wild mountain trees in southwest China through Tang steaming, Ming pan-firing, and global green tea traditions.",
    publishedAt: "2026-10-24",
    updatedAt: "2026-12-07",
    readMinutes: 5,
    hero: {
      src: "/images/journal/history-of-green-tea.webp",
      alt: "Song-style painting of wild green tea trees clinging to misty limestone cliffs above a steaming clay hearth",
    },
    blocks: [
      {
        type: "p",
        text: "All true tea—green, white, oolong, black, dark pu-erh, and matcha—comes from a single evergreen plant: Camellia sinensis. Long before tea became an everyday drink in porcelain cups, wild tea trees grew in the misty cloud forests spanning Guizhou, Yunnan, and Sichuan in southwest China.",
      },
      {
        type: "p",
        text: "Ancient mountain communities knew those bitter forest leaves intimately. Before anyone thought to dry or steep them in teapots, fresh buds were chewed straight from the branch or simmered in clay pots alongside wild herbs, ginger, and salt as a warming mountain broth.",
      },
      {
        type: "h2",
        text: "Why heat locks in the green",
      },
      {
        type: "p",
        text: "Pick a fresh tea leaf and leave it on a table, and its natural enzymes—chiefly polyphenol oxidase—quickly react with oxygen, turning the leaf coppery brown. Every green tea tradition solves that same problem: applying heat soon after picking to halt oxidation and preserve chlorophyll. If you let the leaf bruise and oxidize halfway, you get oolong; let it oxidize fully, and you get black tea.",
      },
      {
        type: "p",
        text: "Because green tea skips oxidation altogether, the flavour in your cup reflects the garden directly: the soil, the spring rain, the altitude, and the exact way heat touched the leaf on the day it was picked.",
      },
      {
        type: "h2",
        text: "Tang steaming and Song powder",
      },
      {
        type: "p",
        text: "For the first thousand years of crafted tea, steaming was the standard way to fix green leaves. Tang-dynasty tea makers steamed fresh shoots over boiling water, pounded them, and pressed them into travel-ready cakes that could survive months on horse and mule trails. By the Song dynasty, those steamed cakes were ground into fine powder and whisked with bamboo whisks—the direct ancestor of today's matcha.",
      },
      {
        type: "h2",
        text: "The Ming pan-firing divergence vs. Japanese steaming",
      },
      {
        type: "p",
        text: "After the Ming court ended compressed tribute cakes in 1391, Chinese tea makers needed a way to dry loose whole leaves evenly without pressing them. They adopted shaqing (杀青, 'killing the green') in hot iron woks. Dry pan-firing drove off moisture quickly and created the toasted chestnut, orchid, and bean aromas of classic Chinese loose-leaf teas such as Longjing and Biluochun.",
      },
      {
        type: "p",
        text: "Japan, meanwhile, kept and refined steaming. Passing fresh leaves through hot steam for seconds preserved supple texture, bright emerald colour, and savoury umami—laying the foundation for sencha, gyokuro, and tencha for matcha. Today, makers like our family in Guizhou use that same gentle steaming step for our shaded matcha harvests, even while neighbours down the valley pan-fire loose green tea from the same mountain air.",
      },
      {
        type: "list",
        items: [
          "Steamed green teas (matcha, sencha, gyokuro) keep a deep jade colour and brothy, marine-sweet character.",
          "Pan-fired green teas (Longjing, Biluochun, Guizhou loose-leaf) develop nutty, floral aromatics and clear golden liquor.",
          "Both begin with the same fresh Camellia sinensis leaf; the difference is water vapour versus dry iron heat.",
        ],
      },
      {
        type: "table",
        caption: "Two ways to fix green tea leaves",
        headers: ["Method", "Heat source", "Typical flavour and use"],
        rows: [
          ["Steaming", "Hot steam for seconds", "Deep green colour, sweet umami, used for tencha/matcha and sencha"],
          ["Pan-firing (shaqing)", "Hot iron wok or drum", "Toasted chestnut aroma, golden liquor, used for Chinese loose-leaf teas"],
        ],
      },
      { type: "cta", href: "/journal/how-green-tea-is-turned-into-matcha", label: "See how green tea becomes matcha" },
      { type: "cta", href: "/journal/tea-species-for-matcha-camellia-sinensis", label: "Learn about Camellia sinensis" },
    ],
    faq: [
      {
        q: "Where did green tea originate?",
        a: "Botanical and historical evidence places the origin of Camellia sinensis in southwest China, spanning today's Guizhou, Yunnan, and Sichuan regions.",
      },
      {
        q: "What makes green tea 'green'?",
        a: "Applying heat (steaming or pan-firing) soon after picking deactivates natural enzymes, preventing oxidation and locking in bright green chlorophyll.",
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
    metaTitle: "What is hojicha? Roasted tea explained",
    title: "What is hojicha? The craft and flavour of roasted green tea powder",
    category: "history",
    eyebrow: "Tea Guide",
    dek: "How slow-roasting green tea turns emerald leaves amber-brown, lowers caffeine naturally, and brings caramel warmth.",
    metaDescription:
      "Learn what hojicha is, how slow-roasting transforms green tea leaves into a warm caramel-sweet powder low in caffeine, and how to whisk a hojicha latte.",
    publishedAt: "2026-02-18",
    updatedAt: "2026-12-14",
    readMinutes: 5,
    hero: {
      src: "/images/journal/what-is-hojicha.webp",
      alt: "Song-style painting of a tea roaster turning green tea leaves and stems in a clay pan over soft charcoal beside a cup of amber hojicha",
    },
    blocks: [
      {
        type: "p",
        text: "Most green tea makers spend every hour protecting their leaves from high dry heat so the cup stays bright jade and grassy. Hojicha does the exact opposite. It begins as green tea, then goes into a hot roaster until the leaves turn warm russet-brown and smell like toasted grain and dark cocoa.",
      },
      {
        type: "p",
        text: "The craft began in 1920s Kyoto, when a tea merchant faced a practical problem: late-season bancha leaves and stems (kukicha) left over from spring sorting were harder to sell whole. By roasting those leaves and stems slowly in porcelain drums over charcoal, the merchant discovered that harshness disappeared and a comforting, nutty sweetness took its place.",
      },
      {
        type: "h2",
        text: "What roasting changes inside the leaf",
      },
      {
        type: "p",
        text: "Roasting transforms hojicha at the molecular level. High dry heat drives off grassy volatile compounds and triggers two familiar kitchen reactions: caramelization of natural leaf sugars and Maillard reactions between sugars and amino acids.",
      },
      {
        type: "p",
        text: "Those reactions produce aromatic compounds called pyrazines—the same family of aromas you smell in toasted barley, roasted nuts, and dark chocolate. At the same time, roasting temperature sublimates a portion of the leaf's natural caffeine, driving it out as vapour. Combined with mature late-season leaves and stems that already hold less caffeine than spring buds, hojicha settles gently into the evening without leaving you wired.",
      },
      {
        type: "p",
        text: "Because the astringent catechins in green tea also soften under sustained heat, hojicha rarely turns bitter even if you brew it a little hotter or stronger than usual. It feels warm, rounded, and forgiving in the cup.",
      },
      {
        type: "h2",
        text: "Matcha vs. roasted hojicha powder",
      },
      {
        type: "p",
        text: "Just like tencha can be milled into matcha, roasted hojicha leaves can be finely milled into a russet powder that whisks cleanly into hot water or steamed milk without straining. Because you drink the whole milled leaf suspended in liquid rather than discarding steeped leaves, powdered hojicha carries deeper body and richer cocoa-caramel aroma than loose-leaf hojicha.",
      },
      {
        type: "table",
        caption: "Ceremonial Matcha vs. Light-Roast Hojicha",
        headers: ["Trait", "Ceremonial Matcha", "Light-Roast Hojicha"],
        rows: [
          ["Processing", "Shaded, steamed, deveined, finely milled", "High-mountain green tea, lightly roasted, then finely milled"],
          ["Colour", "Luminous jade green", "Bright golden-green"],
          ["Taste", "Fresh spring shoots, grounded earth, crisp high-mountain green tea", "Lightly toasted grain, warm sweetgrass, bright green tea, gentle nutty finish"],
          ["Best time", "Morning or afternoon", "Afternoon, after dinner, or cool evenings"],
        ],
      },
      {
        type: "h2",
        text: "How to whisk hojicha with water and milk",
      },
      {
        type: "p",
        text: "Because roasting has already softened the leaf's astringency, hojicha welcomes slightly warmer water than ceremonial matcha—around 80°C works cleanly to dissolve the powder and release its cocoa-grain aroma. Sift two grams into your bowl, add a small splash of 80°C water, and whisk briskly until smooth.",
      },
      {
        type: "p",
        text: "Our Light-Roast Hojicha takes a gentler path than dark roasts: by pulling the Fanjing Mountain leaves earlier from the heat, the powder keeps a bright golden-green hue and preserves the lively green tea character underneath its warm toasted-grain notes.",
      },
      {
        type: "p",
        text: "For lattes, steamed oat milk highlights light-roast hojicha's toasted grain character, while whole dairy milk rounds out its gentle nutty green-tea finish without needing heavy syrup.",
      },
      { type: "cta", href: "/products/roasted-hojicha", label: "Shop Light-Roast Hojicha" },
      { type: "cta", href: "/brew/hojicha-latte", label: "Make a hojicha latte" },
    ],
    faq: [
      {
        q: "Is hojicha a kind of matcha?",
        a: "No. Both can be milled into fine powder, but matcha is unroasted, shade-grown green tea, whereas hojicha is roasted green tea with warm caramel and cocoa notes.",
      },
      {
        q: "Why does roasted hojicha work so well with milk?",
        a: "Its toasted pyrazine, caramel, and cocoa notes stand up cleanly to steamed oat or dairy milk without turning bitter or needing heavy sweetener.",
      },
      {
        q: "Why is hojicha lower in caffeine than matcha?",
        a: "Hojicha is traditionally made from mature bancha leaves and stems, and high roasting heat sublimates part of the remaining caffeine.",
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
    metaTitle: "Matcha foam in two Japanese tea schools",
    title: "Omotesenke vs. Urasenke: why some bowls have thick foam and others do not",
    category: "history",
    eyebrow: "Tradition",
    dek: "How different tea schools think about surface foam—and why thin tea does not have only one right look.",
    metaDescription:
      "Understand Omotesenke and Urasenke matcha foam styles: why Urasenke favours full microfoam while Omotesenke leaves a quiet crescent of green tea.",
    publishedAt: "2026-02-10",
    updatedAt: "2026-12-12",
    readMinutes: 5,
    hero: {
      src: "/images/journal/omotesenke-vs-urasenke-matcha-foam.webp",
      alt: "Song-style painting comparing two stoneware matcha bowls: deep emerald tea with sparse rim foam beside a bowl crowned with thick pale-jade microfoam",
    },
    blocks: [
      {
        type: "p",
        text: "If you have ever scrolled through photos of whisked matcha, you might assume a good bowl of thin tea (usucha) must look like a green cappuccino—covered edge to edge in thick, uniform foam. Many beginners worry they did something wrong when their bowl shows smooth patches of dark jade liquid.",
      },
      {
        type: "p",
        text: "In classical Japanese chanoyu, however, full foam is only one tradition. Two of the oldest tea lineages—Urasenke and Omotesenke—approach the surface of a bowl of usucha very differently, and both are rooted in centuries of careful practice.",
      },
      {
        type: "h2",
        text: "Where the schools come from: the San-Senke",
      },
      {
        type: "p",
        text: "After the sixteenth-century tea master Sen no Rikyū died, his descendants carried his teachings forward through three main family houses known as the San-Senke: Omotesenke, Urasenke, and Mushakōjisenke. While they share the same core tools, seasonal awareness, and respect for the guest, each school developed its own aesthetic details—including how a bowl of thin tea should look when set down on the tatami.",
      },
      {
        type: "h2",
        text: "Urasenke full microfoam vs. Omotesenke's ike window",
      },
      {
        type: "p",
        text: "Urasenke teaches whisking until the entire surface is blanketed in fine, velvety microfoam with no large bubbles or bare patches. That airy blanket softens the first sip and gives the bowl a gentle, creamy cushion.",
      },
      {
        type: "p",
        text: "Omotesenke prefers restraint. Rather than covering the whole bowl, the host whisks a lighter layer of foam and uses the final wrist motion to draw it slightly aside, leaving a quiet crescent or 'moon-pond' window (called ike, 池) of clear, dark jade tea visible against the foam. The contrast lets the guest admire both the colour of the tea and the glaze of the bowl.",
      },
      {
        type: "table",
        caption: "Traditional usucha foam styles",
        headers: ["Style", "Visual surface", "Mouthfeel"],
        rows: [
          ["Urasenke", "Full, even layer of fine microfoam across the bowl", "Airy, creamy, soft on the first sip"],
          ["Omotesenke", "Lighter foam pulled back to reveal an ike crescent of clear tea", "Slightly denser, brisker, liquid-forward"],
        ],
      },
      {
        type: "h2",
        text: "How wrist finish and chadamari shape the sip",
      },
      {
        type: "p",
        text: "In either school, the powder at the bottom of the bowl must be completely suspended with zero dry clumps—no foam style excuses unwhisked tea. The difference comes down to the final ten seconds of whisking. Lifting the chasen slightly toward the surface and slowing your wrist into a gentle figure-eight gathers stray bubbles and polishes an Urasenke blanket; stopping brisk strokes sooner and drawing the whisk cleanly through the chadamari (the bowl's central tea pool) opens an Omotesenke crescent.",
      },
      {
        type: "p",
        text: "Foam also changes how the tea hits your palate. A full blanket of microfoam traps tiny pockets of air, softening the initial sip so the tea feels cushiony and sweet. A thinner, crescent-topped bowl delivers the liquid straight to the tongue, making the tea feel slightly brisker, warmer, and more direct.",
      },
      {
        type: "p",
        text: "At home, you do not have to belong to either school to enjoy the difference. Try whisking a full foam one morning and a lighter crescent the next with the same tin of tea and the same 75°C water—you will taste immediately how air changes the body on your tongue.",
      },
      { type: "cta", href: "/journal/w-and-m-whisking-motion-for-microfoam", label: "Read the W and M whisking guide" },
      { type: "cta", href: "/brew/usucha", label: "Follow our usucha guide" },
    ],
    faq: [
      {
        q: "Does more foam make matcha taste sweeter?",
        a: "Fine microfoam softens the initial texture on the tongue and makes the bowl feel creamier, though water temperature and spring harvest quality drive actual sweetness.",
      },
      {
        q: "Why does Omotesenke leave an open crescent of tea?",
        a: "That clear crescent, called ike (a pond), lets the drinker see the deep jade colour of the tea and the inner glaze of the bowl alongside a lighter ring of foam.",
      },
    ],
    relatedSlugs: [
      "w-and-m-whisking-motion-for-microfoam",
      "history-of-matcha",
      "how-to-choose-a-matcha-whisk-chasen",
    ],
  },
]
