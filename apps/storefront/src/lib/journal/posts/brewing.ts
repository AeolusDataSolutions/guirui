import type { JournalArticle } from "../types.ts"

export const BREWING_ARTICLES: JournalArticle[] = [
  {
    slug: "koicha-vs-usucha",
    metaTitle: "Koicha vs. usucha: thick and thin matcha",
    title: "Koicha vs. usucha: two ways to drink matcha straight",
    category: "brewing",
    eyebrow: "Brewing",
    dek: "One tea, two bowls: how water and whisking change the texture, and which bowl to make first.",
    metaDescription:
      "Compare koicha and usucha by water, temperature, and whisk motion. Start with Guirui’s ratios and learn when to choose each bowl.",
    publishedAt: "2026-12-09",
    updatedAt: "2026-12-15",
    readMinutes: 4,
    hero: {
      src: "/images/journal/koicha-vs-usucha.webp",
      alt: "Song-style painting comparing two ceramic matcha bowls side by side: glossy deep-emerald koicha on the left and frothy pale-jade usucha on the right beside a bamboo whisk",
    },
    blocks: [
      {
        type: "p",
        text: "Koicha is thick, glossy matcha; usucha is a lighter bowl with fine foam. Both use matcha and water. Koicha uses more powder and less water, and you knead it slowly. Usucha uses less powder and more water, and you whisk it briskly. If you’re making your first bowl of matcha without milk, start with usucha.",
      },
      { type: "h2", text: "How the two bowls compare" },
      {
        type: "table",
        caption: "Guirui’s starting points for one bowl",
        headers: ["", "Usucha (thin matcha)", "Koicha (thick matcha)"],
        rows: [
          ["Matcha and water", "2 g in 70 mL", "4 g in 30–40 mL"],
          ["Water temperature", "75°C / 167°F", "70°C / 158°F"],
          ["Whisk motion", "Brisk strokes for 15–20 seconds", "Slow back-and-forth kneading"],
          ["Texture to look for", "Light with fine surface bubbles", "Glossy, slow-pouring, little or no foam"],
        ],
      },
      {
        type: "p",
        text: "These are starting ratios, not rules for every tea. The difference is large enough to feel before taking a sip. Tilt an usucha bowl and the tea moves freely; tilt a koicha bowl and it should run in a thicker ribbon. A clean pour matters more than a particular shade of green.",
      },
      { type: "h2", text: "Which bowl should you make?" },
      {
        type: "p",
        text: "Use usucha if you’re getting to know a new tin. It gives you a lighter bowl and a chance to notice whether you enjoy the matcha on its own. Fast strokes from the wrist help work in air, but the aim is a fine layer of bubbles, not whipped froth. A well-mixed bowl with a little less foam is still a bowl worth drinking.",
      },
      {
        type: "p",
        text: "Choose koicha when you already enjoy the tea straight and want a slower, more concentrated bowl. The smaller amount of water brings the character of the tea forward, including any bitterness you noticed in usucha. If you’ve never made it before, start at the upper end of the water range. If the whisk barely moves, add a little of that measured water and work it in slowly.",
      },
      { type: "h2", text: "Try the same matcha both ways" },
      {
        type: "p",
        text: "Start with the same tin and water. Sift each portion and prepare the bowls one after the other so you can taste them while warm. Notice how the tea moves at the rim, how it feels on the first sip, and what flavour stays after swallowing. Since the recipes change concentration, temperature, and motion together, use the comparison to choose a bowl you like, not to tell you which single variable caused a difference.",
      },
      { type: "cta", href: "/brew/usucha", label: "Make a bowl of usucha" },
      { type: "cta", href: "/brew/koicha", label: "Make a bowl of koicha" },
      {
        type: "cta",
        href: "/journal/how-to-buy-quality-matcha-us-canada",
        label: "Choose a tin for the bowl you brew",
      },
      {
        type: "cta",
        href: "/journal/water-temperature-and-water-quality-for-matcha",
        label: "Read about water temperature for matcha",
      },
    ],
    faq: [
      {
        q: "Can I use the same matcha for both?",
        a: "Yes. Start with a tea you enjoy straight in usucha, then try it in koicha. If it tastes too intense when concentrated, you can keep that tin for usucha.",
      },
      {
        q: "Does koicha need foam?",
        a: "No. Work the tea slowly with your whisk until it looks smooth and glossy. Brisk whisking introduces air and gives a different texture.",
      },
    ],
    relatedSlugs: [
      "water-temperature-and-water-quality-for-matcha",
      "whisk-without-lumps",
    ],
  },
  {
    slug: "whisk-without-lumps",
    metaTitle: "How to whisk matcha without lumps",
    title: "How to whisk matcha without lumps",
    category: "brewing",
    eyebrow: "Brewing",
    dek: "Sifting, warming the bowl, water temperature and the W-shaped whisk, step by step.",
    metaDescription:
      "Learn how to whisk matcha without lumps: sifting 5–15 µm powder, warming your bowl, 75°C water temperature, pre-pasting, and brisk W-shaped strokes.",
    publishedAt: "2026-11-23",
    updatedAt: "2026-12-15",
    readMinutes: 5,
    hero: {
      src: "/images/journal/whisk-without-lumps.webp",
      alt: "Song-style still life of a fine-mesh tea sifter resting over a crackle-glazed celadon chawan with a soft mound of sifted jade matcha and a bamboo scoop",
    },
    blocks: [
      {
        type: "p",
        text: "Lumps are the most common trouble in a morning bowl of matcha, and they rarely come from poor whisking. They start in the tin. Matcha is finely milled to roughly 5 to 15 microns—smaller than flour, and fine enough that individual leaf particles carry a slight electrostatic charge. In a closed tin, those particles cling to one another in tight little clusters.",
      },
      {
        type: "p",
        text: "When hot water hits an unsifted cluster, the outer surface wets immediately and forms a thin gel-like skin. That skin seals the dry powder inside, so a bamboo whisk simply pushes the intact bead around the bowl instead of breaking it open.",
      },
      { type: "h2", text: "Sifting and warming the bowl" },
      {
        type: "p",
        text: "Two quiet habits before you pour prevent almost every clump. First, warm your chawan with a splash of hot water, swirl it to heat the ceramic, pour it out, and wipe the inside completely dry with a clean linen cloth. A warm bowl keeps your tea from cooling too fast, while a dry floor ensures sifted powder does not stick to damp ceramic and form stubborn paste before the whisk arrives.",
      },
      {
        type: "p",
        text: "Second, set a fine stainless-steel sieve over the dry bowl and measure 2 g of matcha (one generously heaped bamboo scoop, or about one level teaspoon) into the mesh. Tap the rim gently, then press any remaining beads through with the back of your scoop. The powder should land in the bowl looking light and airy, like fresh snow.",
      },
      { type: "h2", text: "The 75°C pour and the pre-paste trick" },
      {
        type: "p",
        text: "For usucha, pair 2 g of sifted matcha with 70 ml of soft water at 75°C (167°F). Boiling water scorches delicate spring leaves and pulls out sharp astringency; letting a boiled kettle rest lid-off for two to three minutes brings it right into range.",
      },
      {
        type: "p",
        text: "If your kitchen is humid or your tin has been open for a few weeks, even sifted matcha can try to ball up when poured all at once. In that case, use the pre-paste method: pour only 15 to 20 ml of your 75°C water over the powder first. Gently work the tea and water together with the whisk for three or four seconds until you have a smooth, glossy green paste with zero dry specks, then pour in the remaining 50 to 55 ml of water.",
      },
      {
        type: "image",
        src: "/images/brew/step-3-whisk.webp",
        alt: "A bamboo whisk moving through bright green matcha in a dark bowl",
        caption: "Quick strokes from the wrist, tines hovering just clear of the bottom.",
      },
      { type: "h2", text: "W-whisking and troubleshooting" },
      {
        type: "p",
        text: "With the water in the bowl, hold the chasen lightly and move it briskly back and forth in a tight W or M pattern. Snap from the wrist rather than swinging your whole forearm, and keep the bamboo tips hovering roughly one millimetre above the bowl floor so they do not grind against the glaze. Fifteen to twenty seconds of steady wrist movement builds a tight, jade-green microfoam.",
      },
      {
        type: "p",
        text: "To finish, lift the whisk slightly into the surface layer and trace one slow circle to gather any larger bubbles, then draw the whisk straight up from the centre so a slight dome rests on top.",
      },
      {
        type: "list",
        items: [
          "Lumps already in the bowl: press each visible bead gently against the inner wall of the chawan with the side of the whisk until it smears smooth, then whisk briskly for five seconds.",
          "No foam on top: usually caused by too much water or slow circular stirring. Measure 70 ml of water and snap back and forth across the bowl.",
          "Bitter or dry finish: check that your water was not above 80°C and that you did not keep whisking past 20 to 25 seconds.",
          "Thin or watery cup: use a full 2 g scoop, or drop water to 35 ml with 4 g of tea for thick, syrupy koicha.",
        ],
      },
      { type: "cta", href: "/brew/usucha", label: "Follow the usucha guide" },
      { type: "cta", href: "/journal/koicha-vs-usucha", label: "Compare the two bowls" },
      { type: "cta", href: "/brew/tools", label: "Meet the tools" },
    ],
    faq: [
      {
        q: "Can I skip sifting if I whisk longer?",
        a: "Whisking longer cannot break open tightly packed static clumps once hot water seals their outer layer. Five seconds of sifting before pouring solves clumping cleanly and keeps you from over-whisking.",
      },
      {
        q: "Do I need a special matcha sifter, or will a kitchen strainer work?",
        a: "Any fine-mesh tea strainer or small baking sieve works well, provided the mesh is tight enough to break up small beads when you press them through with a scoop or spoon.",
      },
    ],
    relatedSlugs: [
      "w-and-m-whisking-motion-for-microfoam",
      "why-does-matcha-taste-bitter",
      "essential-matcha-tools-guide",
    ],
  },
  {
    slug: "why-does-matcha-taste-bitter",
    metaTitle: "Six fixes for bitter matcha",
    title: "Why does my matcha taste bitter? Six simple fixes",
    category: "brewing",
    eyebrow: "Troubleshooting",
    dek: "From water over 80°C and over-whisking to humidity oxidation—every common cause of bitterness has a clear fix.",
    metaDescription:
      "Fix bitter matcha cleanly: cool water to 75°C, stop whisking at 20 seconds, tune tea-to-water ratios, sift clumps, and check harvest grade and freshness.",
    publishedAt: "2026-08-21",
    updatedAt: "2026-12-15",
    readMinutes: 5,
    hero: {
      src: "/images/journal/why-does-matcha-taste-bitter.webp",
      alt: "Song-style still life of a dark-clay yuzamashi cooling pitcher with gentle steam beside a celadon stoneware chawan of jade matcha and a bamboo scoop",
    },
    blocks: [
      {
        type: "p",
        text: "Good matcha has a quiet, pleasant briskness like steamed greens or walnut skin, never a harsh bite that dries out your tongue. When a homemade bowl tastes sharp or chalky, the leaf is rarely to blame. Almost every bitter cup comes down to how hot the water was, how long the whisk stayed in the bowl, or how long the tin sat open on the counter.",
      },
      { type: "h2", text: "Why heat and time turn sweet leaves sharp" },
      {
        type: "p",
        text: "Tea leaves carry two competing flavour families: sweet, savoury amino acids built during pre-harvest shading, and brisk polyphenols called catechins. Amino acids dissolve easily in warm water around 70°C to 75°C. Catechins and caffeine, by contrast, extract far more aggressively once water climbs past 80°C.",
      },
      {
        type: "p",
        text: "Pouring water straight from a boiling kettle onto fine matcha powder extracts those sharp catechins in seconds, burying the sweetness underneath. Over-whisking past 20 to 25 seconds creates a similar problem: extended mechanical agitation keeps pulling astringent compounds out of the suspended leaf while cooling and collapsing your microfoam.",
      },
      { type: "h2", text: "Ratios, clumps, and stale tins" },
      {
        type: "p",
        text: "Ratio matters just as much as temperature. Stretching a small pinch of matcha into 120 ml of water leaves the cup thin and watery, where astringency stands out without enough creamy body to balance it. Keeping 2 g of matcha to 70 ml of water gives usucha the concentration it needs to taste rounded.",
      },
      {
        type: "p",
        text: "Storage and harvest grade make up the rest of the picture. Once a tin is opened, humidity, oxygen, and light gradually dull the sweet top notes, leaving flat bitterness behind—keep the lid sealed tight in a cool, dark cupboard and finish an open tin within roughly six weeks. And if you are drinking second-harvest summer matcha straight with water, expect a livelier, more assertive bite; summer leaves are meant to cut through milk, while first-harvest spring leaves are picked for straight water.",
      },
      { type: "h2", text: "First harvest vs. second harvest expectations" },
      {
        type: "p",
        text: "When you troubleshoot bitterness, it helps to know what your tin was picked for. First-harvest spring leaves grow slowly after winter and spend their final weeks under shade, storing amino acids that give bowls of straight water a calm, brothy sweetness. Second-harvest summer leaves grow faster in warmer sun and carry higher natural catechins—brisker and firmer, designed to stand up to milk, ice, and baking rather than be sipped plain.",
      },
      { type: "h2", text: "Six causes and how to fix each one" },
      {
        type: "table",
        caption: "Six causes of bitter matcha and their fixes",
        headers: ["Cause", "What happens", "Fix"],
        rows: [
          ["Boiling water (85–100°C)", "Catechin extraction spikes past 80°C, masking sweet umami", "Cool boiled water for 2–3 minutes down to 75°C (167°F)"],
          ["Over-whisking past 25 s", "Extra agitation over-extracts astringency and breaks foam", "Whisk briskly for 15–20 seconds, polish once, and lift out"],
          ["Under-dosed tea ratio", "Too much water thins out body and highlights dryness", "Measure 2 g of powder to 70 ml of water for usucha"],
          ["Unsifted dry clumps", "Intact pockets of raw powder hit the tongue", "Sift through a fine mesh sieve before pouring water"],
          ["Humidity-oxidized tin", "Sweet aromatics fade, leaving flat, woody bitterness", "Store airtight away from light and finish within ~6 weeks"],
          ["Second-harvest leaf in water", "Natural summer briskness feels sharp without milk", "Reserve first-harvest spring matcha for straight bowls"],
        ],
      },
      { type: "cta", href: "/journal/water-temperature-and-water-quality-for-matcha", label: "Read our water temperature guide" },
      { type: "cta", href: "/products/ceremonial-matcha", label: "Try first-harvest Ceremonial Matcha" },
    ],
    faq: [
      {
        q: "Does adding a pinch of salt reduce bitterness?",
        a: "Salt can blunt harshness on the tongue, but fixing water temperature to 75°C and using fresh first-harvest tea removes bitterness at the source without masking natural tea flavour.",
      },
      {
        q: "Why does the last sip at the bottom of the bowl taste sharper?",
        a: "Matcha is a suspension rather than a true solution, so the heaviest leaf particles settle toward the bottom if the bowl sits. Drink usucha soon after whisking, and give the bowl a gentle swirl before the final sip.",
      },
      {
        q: "Can using a bigger bowl help reduce bitterness?",
        a: "A wider chawan gives your whisk room to aerate the tea in 15 seconds instead of 30, and its ceramic walls help shed excess heat slightly if your water was a few degrees too warm.",
      },
    ],
    relatedSlugs: [
      "water-temperature-and-water-quality-for-matcha",
      "whisk-without-lumps",
      "how-to-store-matcha-for-freshness",
    ],
  },
  {
    slug: "why-matcha-latte-looks-dull-or-brownish",
    metaTitle: "Why your matcha latte turns brown",
    title: "Why your matcha latte looks dull or brownish (and how to fix it)",
    category: "brewing",
    eyebrow: "Troubleshooting",
    dek: "Scalding water, oxidized powder, cold-milk speckles, and beige oat milk all mute jade green into muddy olive.",
    metaDescription:
      "Stop your matcha latte from looking dull or brownish: protect chlorophyll from scalding heat and light, whisk a 75°C paste first, and adjust for oat milk.",
    publishedAt: "2026-08-13",
    updatedAt: "2026-12-15",
    readMinutes: 5,
    hero: {
      src: "/images/journal/why-matcha-latte-looks-dull-or-brownish.webp",
      alt: "Song-style still life of a crackle-glazed katakuchi pouring luminous jade-green matcha into a clear glass of warm ivory milk",
    },
    blocks: [
      {
        type: "p",
        text: "A well-made matcha latte should look clear and jade-green, even softened by milk. When your cup turns khaki, olive, or brownish, the leaf's chlorophyll has either broken down before it reached your spoon or taken a hit from excessive heat and poor dispersion inside the cup.",
      },
      { type: "h2", text: "How chlorophyll turns to olive pheophytin" },
      {
        type: "p",
        text: "Matcha gets its vivid colour from chlorophyll accumulated during weeks of pre-harvest shading. At the centre of each chlorophyll molecule sits a fragile magnesium ion. High heat—especially pouring boiling water over dry powder or steaming milk past 75°C—and ultraviolet light knock that magnesium ion loose, converting bright green chlorophyll into dull olive-brown pheophytin.",
      },
      {
        type: "p",
        text: "Check your dry powder in good daylight before you even heat water. If it already looks yellow-olive or dusty brown in the tin, no whisking technique can bring back bright green. That dullness usually means one of two things: the powder is unshaded green tea rather than true shaded matcha, or the tin sat in a warm, sunlit spot where oxygen and UV light degraded the leaf.",
      },
      { type: "h2", text: "Why cold-milk dumping leaves muddy speckles" },
      {
        type: "p",
        text: "Even fresh, shaded first-harvest matcha can look muddy if you dump dry powder straight into a glass of cold milk and stir with a spoon. Cold milk fat and protein coat dry clumps immediately, leaving dark, undissolved speckles floating through pale liquid.",
      },
      {
        type: "p",
        text: "Instead, always sift 2.5 to 3 g of matcha into a bowl first and whisk it with 35 to 40 ml of 75°C water into a dense, smooth shot. Once the leaf is evenly suspended in that warm concentrate, pouring it into warm milk (steamed to around 60°C, never scalding) or cold milk over ice keeps the colour even and luminous.",
      },
      { type: "h2", text: "Dairy milk vs. oat milk contrast" },
      {
        type: "p",
        text: "Your choice of milk also changes how bright the green reads to the eye. Whole dairy milk is bright white, which acts like a clean canvas and makes jade tones pop. Many barista oat milks carry a warm beige or greyish tint from toasted oats; mixed with a light 1.5 g dose of matcha, that beige base mutes the green into a flat sage. Almond and soy milks sit somewhere in between, though thin almond milk can look watery if you under-dose the tea.",
      },
      {
        type: "p",
        text: "Sweeteners and syrups can shift the colour too. Dark brown sugar, molasses, or unrefined honey tint the milk amber, pulling bright green toward olive even when the matcha is fresh. If you like a lightly sweetened latte and want to keep the emerald hue clear, use plain simple syrup, maple syrup sparingly, or a light white sugar syrup.",
      },
      {
        type: "list",
        items: [
          "Use 2.5 to 3 g of shaded matcha when making oat-milk lattes so the green stays saturated.",
          "Keep whisking water at 75°C and steamed milk around 60–65°C to protect chlorophyll.",
          "Whisk a 35–40 ml concentrated shot first—never stir dry powder directly into a full glass of milk.",
          "Store open tins in an opaque, airtight container away from sunny windowsills and stove heat.",
        ],
      },
      { type: "cta", href: "/brew/matcha-latte", label: "Follow the matcha latte recipe" },
      { type: "cta", href: "/journal/matcha-color-myth-bright-green", label: "Read about matcha colour" },
    ],
    faq: [
      {
        q: "Does oat milk make matcha look duller than dairy milk?",
        a: "Yes. Beige oat milks slightly mute pale greens compared to bright white dairy milk, so using 2.5 to 3 g of vibrant shaded matcha helps the colour stay clear.",
      },
      {
        q: "Can a dull-looking matcha latte still taste fine?",
        a: "If the dullness came from beige oat milk or brown sugar syrup, it will taste completely normal. If the powder itself turned olive-brown from age, sun exposure, or boiling water, the flavour will usually taste flat or stale as well.",
      },
      {
        q: "Does frothing matcha with a handheld electric milk frother change the colour?",
        a: "An electric frother works well for dispersing matcha into milk, provided the water or milk is not scalding. Just whisk in a tall vessel with a small 40 ml splash first so dry powder does not cling to the sides.",
      },
    ],
    relatedSlugs: [
      "matcha-vs-green-tea-powder",
      "how-to-store-matcha-for-freshness",
      "iced-matcha-latte-ratios-for-melting-ice",
    ],
  },
  {
    slug: "w-and-m-whisking-motion-for-microfoam",
    metaTitle: "Whisking matcha for fine foam",
    title: "The W- and M-shaped whisking motion: how to build fine microfoam",
    category: "brewing",
    eyebrow: "Technique",
    dek: "Why circular stirring leaves flat tea—and how brisk wrist back-and-forth strokes trap tight jade bubbles.",
    metaDescription:
      "Learn the W- and M-shaped bamboo whisking motion to build velvety matcha microfoam in 15–20 seconds without scraping your chawan.",
    publishedAt: "2026-04-07",
    updatedAt: "2026-12-15",
    readMinutes: 4,
    hero: {
      src: "/images/journal/w-and-m-whisking-motion-for-microfoam.webp",
      alt: "Song-style painting of a hand-carved golden bamboo chasen poised above a dark stoneware chawan with swirling pale-jade microfoam",
    },
    blocks: [
      {
        type: "p",
        text: "When people struggle to raise foam on their morning usucha, the culprit is usually the shape of the stroke. Stirring in steady circles feels natural—it is how we stir coffee or soup—but in a matcha bowl it leaves the surface flat with a ring of large, soapy bubbles around the rim.",
      },
      { type: "h2", text: "Shear aeration vs. circular stirring" },
      {
        type: "p",
        text: "Circular stirring creates laminar flow: the water simply spins in one direction alongside the bamboo tines, slipping past them without much resistance. To build microfoam, you need shear—forcing liquid rapidly through the dozens of fine outer and inner tines of a chasen so air is sliced into microscopic, uniform bubbles.",
      },
      {
        type: "p",
        text: "A tight back-and-forth W or M motion reverses direction every fraction of a second. Each reversal slams the tines back through moving tea, aerating 70 ml of water evenly in fifteen seconds without sloshing over the rim. The difference shows up right away on the surface: circular stirring leaves thin, pale tea with big bubbles clustered at the edge, while W and M strokes build a continuous, velvety cap that coats the tongue.",
      },
      { type: "h2", text: "Choosing the right bowl width for your stroke" },
      {
        type: "p",
        text: "Your chawan gives the whisk its runway. A narrow mug or steep-sided cereal bowl traps your wrist so you end up stirring in tight circles anyway. A proper matcha bowl—wide at the base and flaring gently toward the rim—gives you six or seven centimetres of flat floor to snap the whisk back and forth cleanly.",
      },
      { type: "h2", text: "Three phases of a great bowl" },
      {
        type: "p",
        text: "Good whisking is short and deliberate, broken into three distinct speeds rather than one frantic scramble from start to finish.",
      },
      {
        type: "list",
        items: [
          "1. Disperse (3 seconds): Before snapping fast, sweep the whisk gently across the bottom of the bowl to wet and suspend the sifted 2 g of powder into the 75°C water.",
          "2. Aerate in W/M strokes (15 seconds): Relax your shoulder and snap from the wrist in a tight, rapid W or M pattern. Keep the bamboo tips hovering roughly 1 mm off the ceramic floor—never press down.",
          "3. Surface polish and centre lift (3 seconds): Raise the whisk slightly so only the outer tines skim the top foam layer. Trace one slow circle or figure-eight to sweep away any large bubbles, pause in the middle, and lift straight out from the centre.",
        ],
      },
      { type: "h2", text: "Protecting your tines and keeping the wrist loose" },
      {
        type: "p",
        text: "If your forearm aches after ten seconds, your grip is too tight or your whole arm is moving. Hold the handle lightly between thumb and first two fingers, almost like a paintbrush, and let the wrist hinge freely. Keeping the tines that single millimetre clear of the bowl floor also protects your whisk: grinding wet bamboo against glazed stoneware bends and snaps the curled tips long before their time.",
      },
      {
        type: "p",
        text: "Before every session, soak the whisk tines in warm water for ten seconds so the dry bamboo softens and flexes rather than cracking under brisk strokes. Afterward, rinse the whisk under warm running water—never with soap—shake it dry, and rest it upright on a ceramic kusenaoshi stand so the tines keep their tulip curve.",
      },
      { type: "cta", href: "/brew/usucha", label: "Practice with usucha" },
      { type: "cta", href: "/journal/omotesenke-vs-urasenke-matcha-foam", label: "Explore tea foam styles" },
    ],
    faq: [
      {
        q: "Should the whisk touch the bottom of the bowl?",
        a: "Keep the tines hovering roughly a millimetre clear of the bottom during brisk strokes so the delicate tips do not bend or grind against glazed stoneware.",
      },
      {
        q: "Does a higher tine count make finer foam?",
        a: "Yes. An 80- or 100-prong chasen shears liquid more finely than a 64-prong whisk, making it easier to raise dense usucha microfoam quickly.",
      },
      {
        q: "Why do large bubbles keep appearing even when I whisk fast?",
        a: "Large bubbles form naturally during the rapid 15-second aeration phase. Slowing down at the surface for the final 3 seconds pops those wide bubbles and leaves uniform microfoam.",
      },
    ],
    relatedSlugs: [
      "whisk-without-lumps",
      "how-to-choose-a-matcha-whisk-chasen",
      "omotesenke-vs-urasenke-matcha-foam",
    ],
  },
  {
    slug: "water-temperature-and-water-quality-for-matcha",
    metaTitle: "Water quality and temperature for matcha",
    title: "Water temperature and water quality for matcha: why 75°C works",
    category: "brewing",
    eyebrow: "Brewing",
    dek: "How soft water and 75°C heat bring out creamy umami instead of flat astringency, plus easy kettle cooling math.",
    metaDescription:
      "Get matcha water right: why 75°C (167°F) brings out creamy umami, how soft 30–80 ppm water affects foam, and vessel-transfer cooling math.",
    publishedAt: "2026-03-30",
    updatedAt: "2026-12-15",
    readMinutes: 5,
    hero: {
      src: "/images/journal/water-temperature-and-water-quality-for-matcha.webp",
      alt: "Song-style still life of a dark cast-iron kettle pouring a slender arc of gently steaming water into a celadon chawan beside a smooth river stone",
    },
    blocks: [
      {
        type: "p",
        text: "Over 95% of a bowl of usucha is water. Even fresh first-harvest leaves grown in mountain mist taste flat or metallic when whisked in heavily chlorinated or mineral-hard tap water, or when poured straight from a rolling boil.",
      },
      { type: "h2", text: "Soft water vs. hard tap water" },
      {
        type: "p",
        text: "Water chemistry shapes both flavour and foam. Ideal water for matcha is soft, around 30 to 80 ppm total dissolved solids (TDS), with neutral pH and no chlorine smell. In soft water, sweet amino acids shine cleanly and the bamboo whisk raises a tight, lasting jade cap.",
      },
      {
        type: "p",
        text: "Hard tap water loaded with calcium and magnesium flattens delicate umami, dulls green colour, and leaves a faint chalky film that keeps microfoam from holding. Chlorine is even more intrusive: a trace of municipal disinfectant masks the fresh, rain-washed aroma of shaded tea leaves. A simple carbon pitcher filter or soft bottled spring water solves both issues at once.",
      },
      { type: "h2", text: "Vessel-transfer cooling math without a thermometer" },
      {
        type: "p",
        text: "You do not need a variable-temperature kettle to hit 75°C reliably. Every time you pour hot water into an unheated ceramic vessel—a pouring pitcher, a spare teacup, or your chawan—the ceramic absorbs heat and drops the water temperature by roughly 8°C to 10°C.",
      },
      {
        type: "p",
        text: "Pouring boiling 100°C water into a room-temperature pitcher brings it to about 90°C; pouring from that pitcher into a second unheated vessel (or resting the pitcher open for one minute) lands right around 75°C to 80°C. Alternatively, bring your kettle to a boil, open the lid, and wait two to three minutes before pouring. If you already warmed your chawan first, remember that warm ceramic sheds less heat, so aim for 75°C in the pitcher before pouring.",
      },
      {
        type: "p",
        text: "Notice how forgiving this rhythm becomes once you practice it for a week: kettle to pitcher, pitcher to bowl, and you land in the sweet spot every morning without staring at a digital screen.",
      },
      { type: "h2", text: "Temperatures by preparation" },
      {
        type: "p",
        text: "Different tea ratios and roast levels ask for slightly different heat. Thick koicha doubles the leaf dose to 4 g in 35 to 40 ml of water, so it needs gentler 70°C water to keep concentrated catechins calm and let creamy sweetness lead. Usucha and matcha lattes sit comfortably at 75°C, where microfoam forms readily and colour stays bright. Roasted hojicha, by contrast, benefits from 80°C water to open up its toasted caramel and nutty aromatics.",
      },
      {
        type: "table",
        caption: "Target water temperature by drink",
        headers: ["Method", "Temperature", "Why"],
        rows: [
          ["Koicha (thick tea)", "70°C / 158°F", "Doubled 4 g leaf dose needs gentle heat so sweetness shines"],
          ["Usucha & matcha latte", "75°C / 167°F", "Balances creamy umami with clean microfoam and vivid green"],
          ["Hojicha latte", "80°C / 176°F", "Roasted stems and leaves release caramel notes cleanly slightly hotter"],
        ],
      },
      { type: "cta", href: "/brew", label: "Compare all brew temperatures" },
      { type: "cta", href: "/journal/koicha-vs-usucha", label: "Compare koicha with usucha" },
      { type: "cta", href: "/journal/why-does-matcha-taste-bitter", label: "Fix bitter bowls" },
    ],
    faq: [
      {
        q: "How do I cool boiling water without a variable-temp kettle?",
        a: "Each pour from a kettle into an unheated ceramic vessel drops water roughly 8–10°C. Transferring once to a pouring pitcher and then into your bowl brings boiling water right near 75–80°C.",
      },
      {
        q: "Is distilled water good for matcha?",
        a: "Pure distilled water has zero minerals and can taste slightly hollow or flat. Soft filtered tap water or low-mineral spring water (30–80 ppm TDS) gives the best balance of sweetness and body.",
      },
      {
        q: "Can I re-boil yesterday's water in the kettle?",
        a: "Fresh cold water holds more dissolved oxygen, which gives brewed tea a livelier, cleaner finish. Empty stale kettle water and draw fresh filtered water each morning.",
      },
    ],
    relatedSlugs: [
      "why-does-matcha-taste-bitter",
      "cold-whisked-and-cold-brew-matcha",
      "whisk-without-lumps",
    ],
  },
  {
    slug: "cold-whisked-and-cold-brew-matcha",
    metaTitle: "Cold-whisked vs. cold-brew matcha",
    title: "Cold-whisked and cold-brew matcha: brewing without hot water",
    category: "brewing",
    eyebrow: "Iced Brewing",
    dek: "How cold water slows catechin extraction, softens astringency, and works directly in chilled water or milk.",
    metaDescription:
      "Make cold-whisked matcha without hot water: why cold water softens astringency, the 20 ml paste-first method, cold milk vs. water, and jar shaking.",
    publishedAt: "2026-03-22",
    updatedAt: "2026-12-16",
    readMinutes: 5,
    hero: {
      src: "/images/journal/cold-whisked-and-cold-brew-matcha.webp",
      alt: "Song-style painting of a celadon bowl with bamboo whisk, glass carafe of cool water, chilled glass of emerald cold-whisked matcha over ice, and fresh bamboo leaves on a pale stone tea table",
    },
    blocks: [
      {
        type: "p",
        text: "You do not always need a kettle to make a clean cup of matcha. Whisking straight into cold water or chilled milk produces a noticeably softer, crisper drink than hot-whisked tea poured over ice, with very little astringency.",
      },
      { type: "h2", text: "Why cold water tastes mellower—and why it clumps" },
      {
        type: "p",
        text: "Catechins, the compounds responsible for tea's brisk bite, have low solubility in cold water. Amino acids still dissolve, and the finely milled leaf particles still suspend in the liquid, so cold-whisked matcha tastes rounder and naturally sweet even if you normally find straight usucha a touch sharp.",
      },
      {
        type: "p",
        text: "The catch is surface tension. Cold water has higher surface tension and less molecular motion than 75°C water, so dry 5 to 15 µm powder beads up and floats stubbornly on top of a full cold glass. Sifting first and whisking a tiny paste before adding the full pour solves that barrier completely.",
      },
      { type: "h2", text: "The 20 ml paste-first method" },
      {
        type: "list",
        items: [
          "1. Sift 2 g of matcha into a wide, dry bowl.",
          "2. Pour in just 20 ml of cold filtered water or cold milk—enough to wet the powder without letting it float away.",
          "3. Whisk slowly for five seconds until the tea forms a smooth, glossy paste with no dry specks.",
          "4. Add the remaining 60 to 100 ml of cold water or milk and whisk briskly in W-strokes for 20 seconds, then pour over clear ice.",
        ],
      },
      { type: "h2", text: "Cold water vs. cold milk and jar shaking" },
      {
        type: "p",
        text: "Cold water and cold milk behave differently under the whisk. Cold water yields a crisp, refreshing tea with a light, transient froth that settles quickly. Cold milk—especially whole dairy or barista oat milk—contains fats and proteins that coat the leaf particles and trap air, building a surprisingly thick, velvety foam even straight from the fridge.",
      },
      {
        type: "p",
        text: "If you do not have a bamboo whisk handy, a tightly sealed glass jar or shaker bottle works well for cold matcha. Sift 2 g into the dry jar, add 30 ml of cold water or milk, swirl or shake briefly to smooth the paste, then drop in a few ice cubes and the rest of your liquid. Shake hard for 10 to 15 seconds and pour.",
      },
      { type: "h2", text: "When to choose cold-whisked vs. hot-whisked iced matcha" },
      {
        type: "p",
        text: "Both approaches make a great chilled drink, depending on what you want in the glass. Whisking a 35 to 40 ml shot in 75°C water and pouring it over milk and ice gives you deeper roasted-green aroma and a thicker microfoam cap. Cold-whisking directly in chilled water or milk skips the kettle altogether, keeps the drink crisp and mild, and avoids melting your ice cubes.",
      },
      {
        type: "p",
        text: "If you are using a bamboo chasen in ice-cold liquid, take an extra five seconds to wet the tines in cool tap water first so they flex smoothly, and drink right away before the suspended leaf settles.",
      },
      { type: "cta", href: "/brew/cold-whisked-matcha", label: "Open the cold-whisked recipe" },
      { type: "cta", href: "/brew/iced-matcha", label: "Compare hot-whisked iced matcha" },
    ],
    faq: [
      {
        q: "Can you shake matcha in a jar with ice instead of whisking?",
        a: "Yes. A tightly sealed jar or shaker bottle works well on the go—just sift first and shake with a small 30 ml splash to form a smooth paste before adding ice and the remaining liquid.",
      },
      {
        q: "Does cold-whisked matcha need a higher tea dose?",
        a: "A standard 2 g dose works nicely for straight cold water over a small handful of ice. For a tall iced milk latte, bump the dose to 2.5 or 3 g so the tea stays clear through the milk.",
      },
      {
        q: "Can I cold-brew matcha overnight in a pitcher like loose-leaf sencha?",
        a: "Matcha is whole milled leaf, so it does not steep and strain like loose leaves—it stays suspended in the cup. Whisking or shaking fresh right before drinking keeps the texture smooth instead of settling into thick sediment overnight.",
      },
    ],
    relatedSlugs: [
      "iced-matcha-latte-ratios-for-melting-ice",
      "how-to-layer-iced-matcha-drinks",
      "water-temperature-and-water-quality-for-matcha",
    ],
  },
  {
    slug: "iced-matcha-latte-ratios-for-melting-ice",
    metaTitle: "How to fix a watery iced matcha latte",
    title: "Iced matcha latte too watery? Ratios that hold up to melting ice",
    category: "brewing",
    eyebrow: "Lattes",
    dek: "Why 70 ml of hot water plus crushed ice washes out your latte—and how a concentrated 3 g shot keeps flavour bright.",
    metaDescription:
      "Fix watery iced matcha lattes with balanced ratios: whisk 3 g in 35–40 ml water, use large solid ice cubes, and pair with 140–160 ml cold milk.",
    publishedAt: "2026-03-14",
    updatedAt: "2026-12-16",
    readMinutes: 4,
    hero: {
      src: "/images/journal/iced-matcha-latte-ratios-for-melting-ice.webp",
      alt: "Song-style painting of a dark stoneware spouted bowl pouring a concentrated jade-green matcha shot over large solid ice cubes and creamy milk in a tall clear glass",
    },
    blocks: [
      {
        type: "p",
        text: "Most watery iced matcha lattes fail before the tea even touches the glass. People whisk a full 70 to 100 ml bowl of hot usucha, pour it straight onto a glass packed with small ice cubes, and top it off with milk. By the time you take three sips, the drink tastes like pale green water.",
      },
      { type: "h2", text: "The thermodynamics of pouring hot tea over ice" },
      {
        type: "p",
        text: "When 75°C tea hits ice, heat transfers rapidly from the liquid into the frozen cubes. Melting 35 to 40 g of ice adds another 35 to 40 ml of plain meltwater on top of the water you already used for whisking. Combined with 200 ml of milk, a standard 2 g scoop of matcha is stretched across more than 300 ml of liquid.",
      },
      {
        type: "p",
        text: "The fix is to account for meltwater in your initial shot. Whisk 2.5 to 3 g of sifted matcha in just 35 to 40 ml of 75°C water—roughly half the water of a hot bowl. Let the concentrated shot rest for ten seconds in the bowl to shed a little heat, then pour it gently over cold milk and ice rather than directly onto bare ice cubes.",
      },
      { type: "h2", text: "Ice size and milk-to-ice balance" },
      {
        type: "p",
        text: "Ice shape controls how fast your glass dilutes. Crushed ice or small refrigerator pellets pack huge surface area into the cup and melt rapidly; large, solid ice cubes chill the milk thoroughly while melting slowly over twenty minutes.",
      },
      {
        type: "p",
        text: "Keep your cold milk between 140 and 160 ml in a 300 ml glass filled roughly two-thirds with large cubes. That leaves room for your 40 ml matcha shot and keeps the tea-to-milk balance crisp from the first sip to the last. Pre-chilling your glass in the freezer for two minutes—or swirling a cube inside it and draining the melt before pouring milk—also cuts down on initial ice loss.",
      },
      {
        type: "p",
        text: "If you prefer your iced latte lightly sweetened, stir honey or sugar into the warm 40 ml matcha shot while it is still in the bowl, or use liquid simple syrup in the cold milk. Granulated sugar and thick honey will not dissolve once they hit ice-cold milk.",
      },
      { type: "h2", text: "Watery vs. balanced iced latte ratios" },
      {
        type: "table",
        caption: "Iced matcha latte dilution comparison",
        headers: ["Variable", "Watery latte", "Balanced latte"],
        rows: [
          ["Matcha dose", "1.5–2 g", "2.5–3 g"],
          ["Whisking water", "80–100 ml", "35–40 ml concentrated shot"],
          ["Ice", "Small crushed ice (melts fast)", "Large solid cubes in chilled milk"],
          ["Cold milk", "220 ml+", "140–160 ml"],
        ],
      },
      { type: "cta", href: "/brew/iced-matcha-latte", label: "Make our iced matcha latte" },
      { type: "cta", href: "/journal/how-to-layer-iced-matcha-drinks", label: "Layer iced matcha drinks" },
    ],
    faq: [
      {
        q: "Should I pour milk into matcha or matcha over milk?",
        a: "Add ice and cold milk to the glass first, then pour your whisked matcha shot slowly on top. The cold milk absorbs the shot's warmth gently without melting as much ice.",
      },
      {
        q: "Can I cold-whisk the shot instead to avoid melting ice?",
        a: "Yes. Whisking 2.5–3 g of matcha in 40 ml of cold milk or cold water eliminates hot-pour meltwater altogether, though a 75°C shot builds slightly thicker microfoam.",
      },
      {
        q: "How much ice should go into an iced matcha latte?",
        a: "Fill the glass roughly two-thirds full with large, solid ice cubes. Paradoxically, using too little ice makes the cubes melt faster and water down the drink more quickly than a generously packed glass.",
      },
    ],
    relatedSlugs: [
      "how-to-layer-iced-matcha-drinks",
      "cold-whisked-and-cold-brew-matcha",
      "why-matcha-latte-looks-dull-or-brownish",
    ],
  },
  {
    slug: "how-to-layer-iced-matcha-drinks",
    metaTitle: "Layering iced matcha with milk and fruit",
    title: "How to layer iced matcha drinks cleanly with milk and fruit",
    category: "brewing",
    eyebrow: "Recipes",
    dek: "Specific gravity, solid ice baffles, and concentrated whisked shots—how to keep purée, milk, and matcha distinct.",
    metaDescription:
      "Layer iced strawberry matcha lattes cleanly: use specific gravity order, a solid ice barrier, and a 35–40 ml whisked shot poured slowly over ice.",
    publishedAt: "2026-03-06",
    updatedAt: "2026-12-16",
    readMinutes: 4,
    hero: {
      src: "/images/journal/how-to-layer-iced-matcha-drinks.webp",
      alt: "Song-style painting of a layered iced strawberry matcha latte with distinct bands of berry purée, cold milk over ice, and emerald matcha beside a celadon spouted bowl and two strawberries",
    },
    blocks: [
      {
        type: "p",
        text: "When a layered iced matcha drink turns muddy in two seconds, it is not bad luck—it is physics. Keeping fruit purée, cold milk, and emerald matcha stacked in clean bands comes down to liquid density and slowing down the pour.",
      },
      { type: "h2", text: "Specific gravity and density order" },
      {
        type: "p",
        text: "Every layer sits where its specific gravity puts it. Sugar-rich strawberry purée or simple syrup is the densest liquid in the glass, so it belongs on the bottom. Cold dairy or oat milk sits in the middle—noticeably denser than water-based tea, especially when chilled straight from the fridge.",
      },
      {
        type: "p",
        text: "A concentrated 35 to 40 ml whisked matcha shot, lightly aerated with microfoam, has the lowest effective density of the three. As long as it does not plunge straight down with heavy momentum, it naturally floats right on top of the cold milk.",
      },
      { type: "h2", text: "Four steps to clean layers" },
      {
        type: "list",
        items: [
          "1. Base layer: Spoon 2 to 3 tablespoons of cold strawberry purée or syrup onto the bottom of a chilled glass.",
          "2. Ice cushion: Fill the glass roughly three-quarters full with large, solid ice cubes. The ice acts as a physical baffle that breaks the fall of anything poured on top.",
          "3. Milk middle: Pour 140 to 160 ml of cold milk gently over the ice, stopping about 3 cm below the rim.",
          "4. Top shot: Pour your 35 to 40 ml concentrated whisked matcha slowly over the back of a spoon—or directly onto the crest of a top ice cube—so it fans outward across the milk surface instead of diving downward.",
        ],
      },
      { type: "h2", text: "Why spouted bowls help, and stirring before sipping" },
      {
        type: "p",
        text: "A thin, controlled stream is much easier to aim onto an ice crest from a spouted katakuchi bowl than from a wide, rimless chawan. Without a spout, liquid sheets over the curved rim and drops in a heavy splash that punches straight through the milk layer.",
      },
      {
        type: "p",
        text: "Watch the consistency of your fruit purée too. Fresh strawberries mashed with a fork and cooked down for two minutes with a spoonful of sugar sit thick and tidy at the base, whereas watery store-bought juice floats upward into the milk almost immediately. Once your drink is poured and settled, remember that layers are only for presentation and temperature control—give the glass a gentle stir with a straw or spoon before sipping so the sweetness at the bottom, the milk, and the tea meet in every mouthful.",
      },
      { type: "cta", href: "/brew/strawberry-matcha-latte", label: "Try the strawberry matcha latte recipe" },
      { type: "cta", href: "/products/ritual-preparation-set", label: "Pour cleanly with our spouted chawan" },
    ],
    faq: [
      {
        q: "Do you stir a layered matcha latte before drinking?",
        a: "Yes. Layers keep pouring neat and milk chilled, then a gentle stir with a straw or spoon before sipping balances sweetness, milk, and tea.",
      },
      {
        q: "Why does my matcha layer still sink into almond milk?",
        a: "Unsweetened almond milk is mostly water and has almost the same density as whisked tea. Whole dairy milk or barista oat milk has higher solids, creating a much cleaner density step.",
      },
      {
        q: "Should I chill the whisked matcha shot before pouring it on top?",
        a: "Letting the 40 ml shot sit for 15 to 20 seconds in the bowl—or whisking it cold—keeps it from melting the top ice cubes and blurring the boundary between tea and milk.",
      },
    ],
    relatedSlugs: [
      "iced-matcha-latte-ratios-for-melting-ice",
      "spouted-katakuchi-vs-traditional-chawan",
      "cold-whisked-and-cold-brew-matcha",
    ],
  },
  {
    slug: "baking-with-matcha-and-hojicha",
    metaTitle: "Baking with matcha and hojicha",
    title: "Baking and cooking with matcha and hojicha — and why matcha fades",
    category: "brewing",
    eyebrow: "Kitchen",
    dek: "Why oven heat and baking soda turn green batter olive, how to protect no-bake creams from light, and why hojicha thrives in the oven.",
    metaDescription:
      "Bake better with matcha and roasted hojicha: understand chlorophyll breakdown above 160°C and alkaline pH, light protection in creams, and grade choice.",
    publishedAt: "2026-02-26",
    updatedAt: "2026-12-16",
    readMinutes: 5,
    hero: {
      src: "/images/journal/baking-with-matcha-and-hojicha.webp",
      alt: "Song-style painting of a vivid green matcha cream pastry slice and golden tea shortbread beside bowls of bright honey-amber hojicha powder, emerald matcha powder, and a brass mesh sifter",
    },
    blocks: [
      {
        type: "p",
        text: "Many home bakers spend extra on first-harvest ceremonial matcha expecting bright jade sponge cakes, only to pull golden-olive loaves from the oven. Understanding how tea pigments react to heat, alkalinity, and light saves both budget and disappointment.",
      },
      { type: "h2", text: "Why oven heat and baking soda dull matcha" },
      {
        type: "p",
        text: "Matcha's bright green comes from chlorophyll, which breaks down rapidly when exposed to temperatures above 160°C (320°F) for twenty minutes or more. Under prolonged oven heat, chlorophyll loses its central magnesium atom and shifts into olive-brown pheophytin. Alkaline leaveners like baking soda speed up that colour shift, pushing batter toward muted khaki.",
      },
      {
        type: "p",
        text: "When baking matcha sponges, cookies, or financiers, keep oven temperatures modest (160°C to 170°C), lean on neutral baking powder rather than heavy baking soda, and sift the matcha thoroughly with your dry flour so it disperses without streaks. Shielding the top of a loaf loosely with foil halfway through baking also slows surface browning.",
      },
      { type: "h2", text: "Protecting colour in no-bake creams and ganache" },
      {
        type: "p",
        text: "For vivid green desserts, skip the oven entirely. Folding sifted matcha into whipped cream, mascarpone tiramisu, pastry cream after it cools, or white chocolate ganache keeps chlorophyll intact and fragrant. Because UV and bright kitchen light also fade green pigments over hours, store finished no-bake desserts covered in opaque containers inside the fridge.",
      },
      { type: "h2", text: "Why everyday matcha or Light-Roast Hojicha beats ceremonial tea in ovens" },
      {
        type: "p",
        text: "Delicate first-harvest ceremonial matcha is milled for straight water, where subtle spring umami has room to breathe. Inside a cake batter rich with butter, sugar, and eggs, those quiet notes vanish. Everyday and café grades bring fuller leaf character and strong colour at a sensible price for kitchen use.",
      },
      {
        type: "p",
        text: "Light-Roast Hojicha is even more at home in the oven. Because the leaves are already lightly roasted, baking heat does not dull them—instead, warm toasted-grain and gentle nutty notes pair cleanly with browned butter, choux pastry, and custard while keeping a lively tea character. You can whisk hojicha directly into warm milk for puddings or sift it straight into shortbread dough without worrying about colour loss.",
      },
      {
        type: "p",
        text: "For dosing, start with roughly 2% to 4% matcha or hojicha by weight of your dry flour in baked goods, or 1 to 2 teaspoons per 250 ml of cream in no-bake fillings. Always sift the tea powder together with your flour or sugar twice so tiny static clumps do not bake into bitter green specks.",
      },
      {
        type: "table",
        caption: "Choosing matcha or hojicha by dessert type",
        headers: ["Dessert", "Best choice", "Kitchen tip"],
        rows: [
          ["No-bake tiramisu, whipped cream, white chocolate ganache", "Matcha (everyday to ceremonial grade)", "Keeps vivid green with zero oven heat; store covered in the dark"],
          ["Baked sponge, cookies, financiers", "Matcha (everyday or café grade) or Light-Roast Hojicha", "Bake at 160–170°C, avoid heavy baking soda, and sift into flour"],
          ["Puddings, choux pastry, shortbread", "Light-Roast Hojicha", "Gentle toasted-grain and nutty tea notes hold up cleanly under oven heat"],
        ],
      },
      { type: "cta", href: "/products/roasted-hojicha", label: "Bake with Light-Roast Hojicha" },
      { type: "cta", href: "/journal/what-is-hojicha", label: "Learn more about hojicha" },
    ],
    faq: [
      {
        q: "Should I bake with expensive ceremonial matcha?",
        a: "Usually no. Subtle spring notes disappear behind butter, flour, and sugar—save ceremonial matcha for bowls and lattes, and use an everyday or café grade, or Light-Roast Hojicha, for baking.",
      },
      {
        q: "Why did my matcha white chocolate ganache turn dull in a clear jar?",
        a: "Even cold matcha pigments oxidize when exposed to refrigerator or kitchen light. Store matcha creams and glazes in opaque, airtight containers until serving.",
      },
      {
        q: "Can I replace cocoa powder 1-for-1 with matcha or hojicha in brownies?",
        a: "Matcha is much more concentrated than cocoa powder, so a 1-for-1 swap tastes overly grassy and bitter. Replace only 15% to 25% of the cocoa or flour weight with matcha or hojicha, and adjust sugar slightly to balance.",
      },
    ],
    relatedSlugs: [
      "what-is-hojicha",
      "how-matcha-is-graded",
      "why-matcha-latte-looks-dull-or-brownish",
    ],
  },
]
