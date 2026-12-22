import type { JournalArticle } from "../types.ts"

export const CRAFT_ARTICLES: JournalArticle[] = [
  {
    slug: "how-green-tea-is-turned-into-matcha",
    metaTitle: "How matcha is made from leaf to tin",
    title: "How green tea is turned into matcha: every step from shade to tin",
    category: "craft",
    eyebrow: "Craft",
    dek: "From spring shading and hand-picking to steaming, air-drying flat tencha, and fine micron milling.",
    metaDescription:
      "Follow every step that turns green tea leaves into matcha: pre-harvest shading, hand-picking, quick steaming, deveined tencha drying, and fine milling.",
    publishedAt: "2026-10-16",
    updatedAt: "2026-12-07",
    readMinutes: 6,
    hero: {
      src: "/images/journal/how-green-tea-is-turned-into-matcha.webp",
      alt: "Song-style courtyard scroll showing shaded tea rows, hand-picked shoots, steamed drying trays, and milled jade-green matcha",
    },
    blocks: [
      {
        type: "p",
        text: "Loose-leaf green tea and matcha come from the exact same plant, Camellia sinensis, yet they taste and behave nothing alike in the bowl. Because you whisk and swallow the entire milled leaf rather than steeping and discarding spent leaves, every step in the garden and mill shows up directly on your palate.",
      },
      {
        type: "p",
        text: "On Fanjing Mountain, where our family tends decades-old tea trees alongside our village, turning fresh spring shoots into bright, smooth matcha follows five deliberate stages. Skipping or rushing any of them leaves a trace in the cup—whether as dull olive colour, woody bitterness, or chalky grit.",
      },
      {
        type: "h2",
        text: "1. Shading the bushes before harvest",
      },
      {
        type: "p",
        text: "Before harvest, dark netting is stretched over the tea rows to filter 80–90% or more of direct sunlight. High on Fanjingshan, frequent rain and mountain mist already soften harsh glare; the shade cloth pushes that shelter further. Deprived of bright sun, the bushes slow down the conversion of sweet amino acids into bitter catechins and pack the new shoots with extra chlorophyll so they can capture scarce light.",
      },
      {
        type: "h2",
        text: "2. Hand-picking the tender flush",
      },
      {
        type: "p",
        text: "Once the shaded shoots reach peak tenderness, our village pickers harvest by hand—in spring for the first flush and again in summer for the second. Hand-picking takes only the young, supple leaves at the tips and leaves coarse, woody growth behind on the branch. Unlike mechanical shearing, which slices old and new leaves together, hand-picking keeps the raw leaf uniform and unbruised. We also rest trees in rotation so each bush recovers between harvests.",
      },
      {
        type: "h2",
        text: "3. Brief steaming and flat tencha-ro drying",
      },
      {
        type: "p",
        text: "Freshly picked leaves begin to oxidize the moment they leave the branch. To deactivate polyphenol oxidase enzymes and lock in vivid green colour, the leaves are steamed briefly—measured in seconds—rather than pan-fired in a hot wok. After steaming, they travel through a tencha-ro, a tall flat-belt air dryer. Unlike sencha or gyokuro, which are rolled and kneaded into tight needles so flavour infuses in a teapot, tencha leaves dry completely flat and unrolled.",
      },
      {
        type: "h2",
        text: "4. Air-classifying, deveining, and cold storage",
      },
      {
        type: "p",
        text: "Flat-dried raw leaf still carries stems, petioles, and thick central midribs that would taste woody and mill unevenly. Air-classifiers and fine cutters separate the heavy veins from the paper-thin leaf blade, leaving pure deveined tencha. Because whole tencha flakes expose far less surface area to oxygen than powder, they are held in cold storage until milling.",
      },
      {
        type: "h2",
        text: "5. Small-batch milling and light-tight sealing",
      },
      {
        type: "p",
        text: "When it is time to pack, small batches of tencha are finely milled by machine—never stone-milled, and we state that plainly—to a 5–25 µm particle range depending on the grade, with careful temperature control so friction heat never scorches the aroma. Once milled, surface area multiplies dramatically, so the fresh jade powder goes straight into opaque, sealed tins or foil pouches to block light, air, and moisture.",
      },
      {
        type: "table",
        caption: "Stages of turning green tea into matcha",
        headers: ["Stage", "What happens", "Why it matters"],
        rows: [
          ["1. Shade", "Netting filters 80–90%+ direct sun before harvest", "Preserves sweet L-theanine and boosts chlorophyll"],
          ["2. Pick", "Tender young shoots picked by hand in spring or summer", "Avoids woody mature stems and bruised leaves"],
          ["3. Steam & dry", "Brief steam halts polyphenol oxidase; tencha-ro dries flat", "Locks in bright jade colour without rolling"],
          ["4. Sort (tencha)", "Air-classifying strips stems and coarse midribs", "Leaves pure, fragile leaf blade for smooth mouthfeel"],
          ["5. Mill & seal", "Cold-stored tencha milled in small batches and sealed light-tight", "Suspends cleanly in water and protects fresh aroma"],
        ],
      },
      { type: "cta", href: "/journal/what-is-tencha", label: "Learn what tencha is" },
      { type: "cta", href: "/origin", label: "See our garden process" },
    ],
    faq: [
      {
        q: "Can you make matcha out of regular green tea leaves?",
        a: "Grinding pan-fired or unshaded loose green tea produces a coarse, olive-yellow powder that settles fast and tastes sharply bitter. True matcha requires shaded, steamed, deveined tencha milled to micron scale.",
      },
      {
        q: "Why is tencha stored cold before milling instead of milled all at once?",
        a: "Whole tencha flakes have a fraction of the exposed surface area of fine powder, so they hold their colour and aroma much longer in cold storage. Milling in small batches keeps each tin fresher.",
      },
      {
        q: "Why is matcha steamed instead of pan-fired like most Chinese green teas?",
        a: "Brief steaming deactivates oxidizing enzymes quickly while keeping the leaf bright jade green and clean-tasting. High-heat pan-firing creates toasty notes and shifts chlorophyll toward olive.",
      },
    ],
    relatedSlugs: [
      "why-shade-growing-matters-for-matcha",
      "what-is-tencha",
      "stone-milling-vs-fine-milling-matcha",
    ],
  },
  {
    slug: "how-matcha-is-graded",
    metaTitle: "What ceremonial grade matcha means",
    title: "How matcha is graded — and why ceremonial grade is not regulated",
    category: "craft",
    eyebrow: "Grading",
    dek: "What actually separates ceremonial, café, and baking matcha when no legal authority regulates the word 'ceremonial'.",
    metaDescription:
      "Learn how matcha is graded by harvest, shading, leaf sorting, and micron size—and why the term 'ceremonial grade' has no legal standard.",
    publishedAt: "2026-08-05",
    updatedAt: "2026-12-12",
    readMinutes: 5,
    hero: {
      src: "/images/journal/how-matcha-is-graded.webp",
      alt: "Song-style painting of five pale-celadon porcelain tasting dishes in an arc holding matcha grades from luminous spring jade to warm olive green beside a bamboo scoop",
    },
    blocks: [
      {
        type: "p",
        text: "Walk down a tea aisle or browse online shops and you will see tins stamped 'ceremonial,' 'imperial,' 'premium,' and 'AAA.' It is natural to assume a tea board checks those labels before a tin reaches the shelf. To be frank, nobody does. No government agency or international standard legally defines what 'ceremonial grade' or 'culinary grade' means.",
      },
      {
        type: "p",
        text: "Because those words are marketing conventions rather than regulated seals, two tins carrying the exact same claim on the front can taste worlds apart—one creamy and sweet straight with water, the other dull, chalky, or astringent. Looking at how the leaf was grown, sorted, and milled tells you far more than any adjective on a lid.",
      },
      {
        type: "h2",
        text: "Why letter grades like 'AAA' fall short",
      },
      {
        type: "p",
        text: "A seller can print 'AAA' on second-harvest powder or even unshaded green tea powder without breaking a single grading rule, because no shared rubric exists. Instead of chasing letter rankings, ask four concrete questions: Which harvest was picked? How well was the bush shaded? Were stems and midribs cleanly removed? And how fine is the final particle size?",
      },
      {
        type: "h2",
        text: "What actually drives matcha grade",
      },
      {
        type: "p",
        text: "Every meaningful difference you taste in the bowl traces back to four measurable choices made in the garden and the mill.",
      },
      {
        type: "list",
        items: [
          "Harvest season: First spring buds carry gentle sweetness, rich umami, and creamy body; summer harvests bring brisker cut that stands up well to milk and ice.",
          "Shading duration: Adequate pre-harvest shading keeps bitter catechins low and chlorophyll high, giving straight bowls a soft, rounded finish.",
          "Deveining purity: Stripping stems and coarse leaf veins out of tencha removes woody astringency and lets the mill produce uniform powder.",
          "Particle size in microns: Finer milling (5–15 µm) suspends longer in water and coats the tongue smoothly without chalkiness.",
        ],
      },
      {
        type: "h2",
        text: "How we grade our matcha",
      },
      {
        type: "p",
        text: "Rather than hiding behind vague labels, we publish the harvest window and micron range behind every grade we sell. Every grade comes from our family garden on Fanjing Mountain; they differ by harvest selection and how finely each batch is milled.",
      },
      {
        type: "table",
        caption: "Matcha grades by harvest and particle size",
        headers: ["Grade", "Harvest", "Particle size", "Best use"],
        rows: [
          ["Everyday", "First or second", "15–25 µm", "Everyday lattes and baking"],
          ["Café", "First or second", "10–15 µm", "Cafés, iced lattes, daily bowls"],
          ["Ceremonial", "First harvest", "10–15 µm", "Everyday usucha and refined lattes"],
          ["Fine ceremonial", "First harvest", "5–10 µm", "Usucha and thick koicha"],
          ["Flagship ceremonial", "First harvest", "5–10 µm", "Koicha and straight tasting"],
        ],
      },
      {
        type: "h2",
        text: "Matching the grade to your morning cup",
      },
      {
        type: "p",
        text: "A finer grade is not automatically better for every recipe. If you whisk matcha into oat milk or bake it into shortbread, an everyday or café grade brings clean tea character that holds its own beside dairy and sugar. If you drink straight usucha with just warm water—or knead thick koicha—a ceremonial grade gives you the velvety suspension and quiet sweetness that straight water demands.",
      },
      {
        type: "p",
        text: "When you know the harvest and the micron range, you no longer have to guess what 'ceremonial' means on someone else's label. You can pick the tin that fits how you actually drink.",
      },
      { type: "cta", href: "/journal/first-harvest-vs-second-harvest-matcha", label: "First vs. second harvest" },
      { type: "cta", href: "/products/ceremonial-matcha", label: "Shop Ceremonial Matcha" },
    ],
    faq: [
      {
        q: "Is 'AA' or 'AAA' matcha grade real?",
        a: "No universal standard exists for letter grades like AA or AAA. Always check harvest timing, origin, deveining quality, and intended preparation instead.",
      },
      {
        q: "Should I use a flagship ceremonial grade for iced lattes?",
        a: "You can, though milk and ice mute subtle first-harvest aromatics. Café and ceremonial grades are milled to blend smoothly into milk while keeping bright green colour and clean tea body.",
      },
    ],
    relatedSlugs: [
      "first-harvest-vs-second-harvest-matcha",
      "stone-milling-vs-fine-milling-matcha",
      "how-to-buy-quality-matcha-us-canada",
    ],
  },
  {
    slug: "stone-milling-vs-fine-milling-matcha",
    metaTitle: "Stone vs. modern milling for matcha",
    title: "Stone milling vs. modern fine milling: particle size, heat and honesty",
    category: "craft",
    eyebrow: "Milling",
    dek: "How granite mills and modern precision mills work, what micron size means for your palate, and why we state how we mill.",
    metaDescription:
      "Compare granite stone milling and modern fine milling for matcha: particle size in microns, heat control, shelf freshness, and Guirui's transparent approach.",
    publishedAt: "2026-07-20",
    updatedAt: "2026-12-07",
    readMinutes: 5,
    hero: {
      src: "/images/journal/stone-milling-vs-fine-milling-matcha.webp",
      alt: "Song-style painting of a carved stone tea mill resting beside a clean fine-milled jade tea dish on a wooden workbench",
    },
    blocks: [
      {
        type: "p",
        text: "Ask most tea drinkers how matcha is ground and they picture two heavy granite wheels turning slowly in a quiet room. Granite stone mills—ishi-usu—are a respected craft, and they earned their reputation for good reason. To be frank, though, Guirui's matcha is finely milled by machine, and we never claim it is stone-milled.",
      },
      {
        type: "p",
        text: "Many brands print 'stone-ground' on every tin simply because shoppers expect the phrase, even when commercial factories mill with modern steel, ceramic, or air equipment. For our family, telling the truth about how our tea is made matters more than borrowing a romantic label.",
      },
      {
        type: "h2",
        text: "How granite ishi-usu mills work",
      },
      {
        type: "p",
        text: "A traditional granite ishi-usu turns slowly, producing roughly 30 to 40 grams of matcha per hour. That slow pace is not about nostalgia—it is about friction heat control. When tencha warms up during grinding, volatile aromatics flash off and bright chlorophyll dulls toward olive. The trade-off is tiny output: filling a single café order takes hours per mill, which can push producers to mill batches weeks ahead and store finished powder rather than whole leaf.",
      },
      {
        type: "h2",
        text: "How modern precision bead and jet mills work",
      },
      {
        type: "p",
        text: "Modern cooled bead and jet mills achieve tight particle distributions—down to 5–15 µm—while keeping milling temperatures low and steady. Instead of crushing leaves between heavy stones, air-jet and precision ceramic systems shear deveined tencha cleanly without heat spikes. Because cooled modern mills handle small batches quickly and consistently, we can hold whole tencha in cold storage and mill close to packing rather than letting powder sit on a shelf.",
      },
      {
        type: "h2",
        text: "Suspension physics on the tongue",
      },
      {
        type: "p",
        text: "Unlike sugar or instant coffee, matcha does not dissolve in water. Every sip is a physical suspension of solid leaf particles floating in warm water. When particles are coarse—above 25–30 µm—gravity pulls them to the bottom of the bowl within seconds, and your tongue registers grit or chalkiness. Milled cleanly to 5–15 µm, particles catch in bamboo-whisked microfoam, stay suspended far longer, and coat the palate softly.",
      },
      {
        type: "table",
        caption: "Milling particle size and cup feel",
        headers: ["Particle range", "Suspension & mouthfeel", "Typical application"],
        rows: [
          ["5–10 µm", "Velvety, slow to settle, creamy koicha texture", "Straight bowls (usucha and koicha)"],
          ["10–15 µm", "Smooth, bright microfoam, easy whisking", "Everyday ceremonial bowls and café drinks"],
          ["15–25 µm", "Clean green-tea body, blends easily into milk", "Lattes, iced drinks, and baking"],
        ],
      },
      {
        type: "h2",
        text: "Why freshness after milling matters more than the mill",
      },
      {
        type: "p",
        text: "Once tencha becomes micron-scale powder, its surface area increases dramatically, making it vulnerable to oxygen, light, and moisture. A freshly milled, cooled batch of shaded first-harvest tencha sealed right away in a light-tight tin will always taste brighter and sweeter than stone-milled powder that sat unsealed for months. The craft starts in the garden and continues with honest, careful handling.",
      },
      { type: "cta", href: "/journal/how-matcha-is-graded", label: "Explore matcha grades" },
      { type: "cta", href: "/origin", label: "Read how our garden works" },
    ],
    faq: [
      {
        q: "Does stone milling automatically taste better than machine milling?",
        a: "Leaf quality, pre-harvest shading, clean deveining, and keeping milling temperatures cool matter far more than the mill casing. Freshly milled, shaded first-harvest tencha tastes sweet and smooth regardless.",
      },
      {
        q: "Why do so many matcha tins say 'stone-ground'?",
        a: "It has become a default marketing phrase in the tea trade, even though most commercial supply is milled on modern equipment. We prefer to call ours finely milled and let you taste the leaf.",
      },
      {
        q: "Can you taste a difference between 5–10 µm and 15–25 µm?",
        a: "Yes, especially when whisked straight with warm water. At 5–10 µm the suspension feels creamy and lingering on the tongue; at 15–25 µm it feels brisker and mixes easily into milk or batter.",
      },
    ],
    relatedSlugs: [
      "how-green-tea-is-turned-into-matcha",
      "how-matcha-is-graded",
      "what-is-tencha",
    ],
  },
  {
    slug: "why-shade-growing-matters-for-matcha",
    metaTitle: "How shade changes matcha leaves",
    title: "Why shade-growing matters: how blocking sunlight transforms tea leaves",
    category: "craft",
    eyebrow: "Cultivation",
    dek: "What happens inside a Camellia sinensis leaf under dark netting—and why unshaded powder tastes bitter.",
    metaDescription:
      "Discover why matcha bushes are shaded before harvest: how reducing sunlight boosts chlorophyll and L-theanine sweetness while keeping catechins gentle.",
    publishedAt: "2026-06-02",
    updatedAt: "2026-12-15",
    readMinutes: 5,
    hero: {
      src: "/images/journal/why-shade-growing-matters-for-matcha.webp",
      alt: "Song-style painting of woven bamboo-and-reed shade canopies stretched over terraced high-mountain tea bushes in misty Guizhou",
    },
    blocks: [
      {
        type: "p",
        text: "If you take ordinary sun-grown green tea, grind it into dust, and whisk it with hot water, the first sip will make you wince. Yet a bowl of true matcha tastes brothy, round, and gently sweet. That difference is not added in the kitchen—it is grown into the leaf under dark shade netting weeks before picking.",
      },
      {
        type: "p",
        text: "Because matcha is consumed as a whole-leaf suspension rather than a brief water infusion, every compound inside the leaf ends up in your bowl. Shading changes the chemistry of the living shoot so that the whole leaf tastes balanced instead of punishingly dry.",
      },
      {
        type: "h2",
        text: "From roots to shoots: how L-theanine builds",
      },
      {
        type: "p",
        text: "During winter dormancy and early spring, Camellia sinensis bushes synthesize L-theanine in their roots. As soil warms, the plant translocates that amino acid upward through the stems into the swelling buds and young spring shoots. L-theanine is the compound responsible for matcha's savoury umami depth and soft, lingering sweetness.",
      },
      {
        type: "h2",
        text: "How sunlight turns sweetness into catechins",
      },
      {
        type: "p",
        text: "Once those young shoots open to direct spring sunlight, photosynthesis accelerates and enzymes—chiefly phenylalanine ammonia-lyase—begin converting L-theanine into polyphenols called catechins, including EGCG. Catechins help protect the plant from UV stress, and in a steeped teapot of sencha they give a crisp, refreshing snap. In a whisked bowl where you swallow the whole leaf, high catechin levels read as harsh bitterness and dry astringency.",
      },
      {
        type: "h2",
        text: "What blocking direct light changes inside the leaf",
      },
      {
        type: "p",
        text: "Drape shade netting over the rows to filter 80–90% or more of direct sun, and the plant shifts strategy. With less light reaching the leaves, catechin conversion slows sharply, leaving L-theanine intact. At the same time, the bush compensates for dim light by producing dense concentrations of chlorophyll a and chlorophyll b, turning the leaf blade thin, supple, and deep emerald. Pickers can feel the difference immediately—shaded shoots are softer and more pliable between thumb and forefinger.",
      },
      {
        type: "list",
        items: [
          "Richer umami: L-theanine remains in the shoot, lending savoury broth-like sweetness.",
          "Softer astringency: Fewer bitter catechins form, keeping straight usucha and koicha smooth.",
          "Deep jade colour: Extra chlorophyll a and b make whisked microfoam glow vibrant green.",
        ],
      },
      {
        type: "h2",
        text: "Mountain mist and shade cloth on Fanjing Mountain",
      },
      {
        type: "p",
        text: "On Fanjingshan, rain and low mountain clouds naturally diffuse harsh glare across our tea rows for much of the spring. Adding dark netting ahead of harvest deepens that natural shelter, giving the leaves the calm, low-light stretch they need before hand-picking. After harvest, the netting comes off and the trees rest in open mountain air so they can rebuild strength for the next season.",
      },
      { type: "cta", href: "/journal/tea-species-for-matcha-camellia-sinensis", label: "Read about tea species" },
      { type: "cta", href: "/journal/matcha-vs-green-tea-powder", label: "Compare matcha vs. green tea powder" },
    ],
    faq: [
      {
        q: "Can natural mountain mist replace shade netting?",
        a: "Frequent mountain mist softens sunlight naturally, and stretches of dark netting before harvest push that shade effect further for bright colour and umami.",
      },
      {
        q: "Why does shaded matcha taste sweeter than steeped green tea?",
        a: "Shading preserves L-theanine in the leaf instead of letting sunlight convert it into bitter catechins, and whisking the whole leaf delivers all of that amino acid directly to your palate.",
      },
      {
        q: "Does shading hurt the tea tree over time?",
        a: "If a tree is shaded too long or picked without rest, it weakens. That is why we remove shade cloth promptly after harvest, feed the soil with composted leaves and plant ash, and rest trees in rotation.",
      },
    ],
    relatedSlugs: [
      "how-green-tea-is-turned-into-matcha",
      "matcha-vs-green-tea-powder",
      "tea-species-for-matcha-camellia-sinensis",
    ],
  },
  {
    slug: "what-is-tencha",
    metaTitle: "What is tencha, the leaf behind matcha?",
    title: "What is tencha? The unmilled leaf behind every tin of matcha",
    category: "craft",
    eyebrow: "Leaf Craft",
    dek: "Why matcha starts as flat, unrolled, deveined tea leaves—and why you rarely see tencha brewed in a teapot.",
    metaDescription:
      "Learn what tencha is, how it differs from sencha and gyokuro by skipping rolling and removing stems, and why pure tencha makes smooth matcha.",
    publishedAt: "2026-05-25",
    updatedAt: "2026-12-15",
    readMinutes: 5,
    hero: {
      src: "/images/journal/what-is-tencha.webp",
      alt: "Song-style botanical study of flat, deveined deep-jade tencha leaf flakes beside whole steamed tea leaves and a separated stem on a woven bamboo tray",
    },
    blocks: [
      {
        type: "p",
        text: "Every tin of true matcha begins as tencha—flat, paper-thin flakes of shade-grown green tea that almost nobody brews in a teapot. Tencha is not a separate tea plant; it is an unfinished leaf stage crafted specifically to feed the mill.",
      },
      {
        type: "p",
        text: "Understanding tencha explains almost everything about why real matcha costs more and tastes smoother than ordinary green tea powder. Once you know what gets left out of tencha—and why the leaf is never rolled—you can spot shortcuts right away.",
      },
      {
        type: "h2",
        text: "Why tencha skips rolling completely",
      },
      {
        type: "p",
        text: "If you look closely at loose-leaf teas like sencha or gyokuro, every leaf has been steamed, kneaded, and rolled into tight, glossy needles. Rolling intentionally breaks leaf cells so flavour infuses quickly when hot water hits the teapot. Tencha skips rolling entirely. After a brief steam to lock in bright green chlorophyll, the leaves drift gently through a tencha-ro air dryer so they dry completely flat, preserving their fragile cellular structure for clean milling.",
      },
      {
        type: "p",
        text: "Because the leaves are never twisted or bruised, the dried blade stays crisp, light, and papery. Pick up a handful of finished tencha and it crumbles easily between your fingers—the exact opposite of the wiry, springy needles of rolled green tea. That brittleness is intentional: fragile flat flakes shear cleanly in the mill without needing excessive force or heat.",
      },
      {
        type: "h2",
        text: "From ara-tencha to deveined tencha",
      },
      {
        type: "p",
        text: "Fresh out of the dryer, raw tencha—known as ara-tencha—still holds stems, petioles, and thick central leaf veins. Before milling, air-classifiers, cutters, and sieves separate those woody parts from the tender leaf blade, removing roughly a third of the dried weight. Skipping this step would leave fibrous stems in the powder, adding woody astringency and uneven, gritty particles that refuse to mill down cleanly.",
      },
      {
        type: "p",
        text: "What remains after deveining is pure mesophyll—the soft, chlorophyll-rich tissue of the leaf blade where sweet amino acids are concentrated. Leaving a third of the harvest weight behind is one of the main reasons true matcha takes far more leaf per gram than ordinary green tea.",
      },
      {
        type: "table",
        caption: "How tencha differs from steeped green teas",
        headers: ["Tea", "Shaded?", "Rolled?", "Stems removed?"],
        rows: [
          ["Tencha (for matcha)", "Yes", "No (dried flat)", "Yes (deveined before milling)"],
          ["Gyokuro", "Yes", "Yes (tight needles)", "No"],
          ["Sencha", "Usually no", "Yes (rolled needles)", "No"],
        ],
      },
      {
        type: "h2",
        text: "What pure tencha means in the bowl",
      },
      {
        type: "p",
        text: "When you whisk matcha milled from clean, deveined tencha, you notice the difference in two places: the aroma rising off warm water and the texture on your tongue. Without stems or midribs, the foam stays creamy and uniform, and the finish lingers sweet rather than dry.",
      },
      {
        type: "h2",
        text: "Why whole tencha keeps fresher than milled matcha",
      },
      {
        type: "p",
        text: "Once tencha is milled down to 5–25 µm, its exposed surface area jumps thousands of times over, leaving delicate aromas vulnerable to oxygen, humidity, and light. Storing whole, unmilled tencha flakes in cold storage preserves fresh sweetness and vibrant colour far longer—letting us mill small batches close to when each tin is sealed.",
      },
      { type: "cta", href: "/glossary#tencha", label: "Read tencha in the glossary" },
      { type: "cta", href: "/journal/how-green-tea-is-turned-into-matcha", label: "See the full process" },
    ],
    faq: [
      {
        q: "Why does tencha stay fresher than milled matcha?",
        a: "Whole tencha flakes have far less exposed surface area than micron powder, so producers store tencha cold and mill small batches close to packing.",
      },
      {
        q: "Can you steep tencha in a teapot?",
        a: "You can, though because tencha is unrolled, water extracts flavour slowly and lightly compared to rolled gyokuro. It is made to be milled and whisked whole.",
      },
      {
        q: "What happens to the stems and veins removed from tencha?",
        a: "In tea gardens, separated stems and midribs are never wasted—they can be roasted into stem tea (karigane or kukicha) or returned to the garden compost cycle.",
      },
    ],
    relatedSlugs: [
      "how-green-tea-is-turned-into-matcha",
      "stone-milling-vs-fine-milling-matcha",
      "why-shade-growing-matters-for-matcha",
    ],
  },
  {
    slug: "matcha-vs-green-tea-powder",
    metaTitle: "Matcha vs. green tea powder",
    title: "Matcha vs. regular green tea powder: how to tell them apart",
    category: "craft",
    eyebrow: "Comparison",
    dek: "Spot the difference between true shaded matcha and ground unshaded green tea (funmatsu-cha) by colour, foam, and taste.",
    metaDescription:
      "Tell true matcha apart from regular green tea powder (funmatsu-cha): compare shading, stems, milling texture, colour, and behaviour in the bowl.",
    publishedAt: "2026-05-17",
    updatedAt: "2026-12-12",
    readMinutes: 5,
    hero: {
      src: "/images/journal/matcha-vs-green-tea-powder.webp",
      alt: "Song-style study of two celadon saucers comparing ultra-fine luminous jade matcha powder with coarser yellowish-olive green tea powder",
    },
    blocks: [
      {
        type: "p",
        text: "Not every green powder in a jar or café shaker is matcha. Because unshaded sencha or bancha costs a fraction as much to grow and mill as shaded tencha, many budget tubs sell funmatsu-cha—ordinary green tea ground whole—under packaging that looks like matcha.",
      },
      {
        type: "h2",
        text: "Tencha-milled matcha vs. funmatsu-cha",
      },
      {
        type: "p",
        text: "True matcha is milled exclusively from shaded, steamed, and deveined tencha, leaving only pure leaf blade rich in L-theanine and chlorophyll. Funmatsu-cha is typically made from unshaded, pan-fired or steamed whole leaves milled stems-and-all. Without shading or deveining, the powder carries higher catechins and woody stems straight into your cup.",
      },
      {
        type: "h2",
        text: "Why stems and pan-firing change the cup",
      },
      {
        type: "p",
        text: "Leaving stems and midribs in the mill creates uneven, fibrous grit that resists breaking down to 5–15 µm. Meanwhile, sun exposure and high-heat pan-firing convert bright green chlorophyll into olive-toned pheophytin while leaving sharp catechins intact. The result is a powder that tastes brisk and astringent rather than brothy and sweet.",
      },
      {
        type: "h2",
        text: "Four ways to tell them apart",
      },
      {
        type: "p",
        text: "You do not need a laboratory to spot the difference. Colour, a quick pinch between dry fingers, and how the powder behaves in warm water give it away in seconds.",
      },
      {
        type: "list",
        items: [
          "Chlorophyll vs. pheophytin colour: Shaded, steamed matcha glows vivid jade green from dense chlorophyll. Unshaded, pan-fired green tea powder shifts toward dull olive, khaki, or brownish-yellow pheophytin.",
          "Dry-finger smudge test: Rub a pinch between dry fingers or across white paper. Fine 5–15 µm matcha smears into a smooth, velvety pastel streak; coarser funmatsu-cha feels sandy and leaves gritty specks.",
          "Suspension vs. sediment: Whisked in water, fine matcha stays suspended smoothly. Coarse green tea powder drops rapidly to the bottom of the bowl.",
          "Froth stability and taste: True matcha builds a tight layer of creamy microfoam and tastes sweet and round. Funmatsu-cha forms large, fast-popping bubbles and finishes sharply bitter.",
        ],
      },
      {
        type: "table",
        caption: "Matcha vs. regular green tea powder",
        headers: ["Test", "True Matcha", "Green Tea Powder (Funmatsu-cha)"],
        rows: [
          ["Leaf", "Shaded, steamed, deveined tencha", "Unshaded green tea, often pan-fired or steamed whole"],
          ["Colour", "Vibrant jade green", "Dull olive, khaki, or yellowish-green"],
          ["Texture", "Silky, smooth smudge between dry fingers", "Sandy or gritty between fingers"],
          ["In water", "Suspends cleanly in tight microfoam", "Settles fast with thin, disappearing bubbles"],
        ],
      },
      {
        type: "h2",
        text: "When each powder makes sense",
      },
      {
        type: "p",
        text: "Funmatsu-cha is not a bad ingredient when it is labelled honestly—it is simply powdered steeped tea, useful if you want a brisk green-tea note in a sweet smoothie or a quick cold-water bottle. When you want a calm morning bowl of usucha, a clean unsweetened latte, or creamy microfoam without sediment, shaded tencha matcha is worth the difference.",
      },
      { type: "cta", href: "/journal/how-to-buy-quality-matcha-us-canada", label: "Read our buying checklist" },
      { type: "cta", href: "/products/ceremonial-matcha", label: "Shop pure Ceremonial Matcha" },
    ],
    faq: [
      {
        q: "Can I use regular green tea powder in lattes?",
        a: "It works in heavily sweetened drinks, though you will taste sharp bitterness and notice sandy sediment at the bottom of the glass.",
      },
      {
        q: "Is regular green tea powder the same as culinary matcha?",
        a: "No. Genuine culinary-grade matcha is still grown under shade and milled from deveined tencha—just from later harvests or slightly larger 15–25 µm particle ranges suited to baking and lattes.",
      },
      {
        q: "Why does true matcha clump in the tin if it is so fine?",
        a: "Static electricity makes ultra-fine 5–15 µm particles cling softly together into airy little clouds. A quick tap through a fine mesh sifter breaks those clumps right before whisking.",
      },
    ],
    relatedSlugs: [
      "what-is-tencha",
      "why-shade-growing-matters-for-matcha",
      "matcha-color-myth-bright-green",
    ],
  },
]
