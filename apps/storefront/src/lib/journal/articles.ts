export type ArticleBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "list"; items: string[] }
  | { type: "image"; src: string; alt: string; caption?: string }
  | { type: "cta"; href: string; label: string }

export type JournalArticle = {
  slug: string
  title: string
  eyebrow: string
  dek: string
  /** YYYY-MM-DD */
  publishedAt: string
  readMinutes: number
  hero: { src: string; alt: string }
  blocks: ArticleBlock[]
}

/** Newest first. */
export const JOURNAL_ARTICLES: JournalArticle[] = [
  {
    slug: "whisk-without-lumps",
    title: "How to whisk matcha without lumps",
    eyebrow: "Brewing",
    dek: "Sifting, water temperature and the W-shaped whisk, step by step.",
    publishedAt: "2026-11-23",
    readMinutes: 4,
    hero: {
      src: "/images/brew/step-1-sift.webp",
      alt: "Hands sifting bright green matcha through a fine sieve into a dark tea bowl",
    },
    blocks: [
      {
        type: "p",
        text: "Lumps are the most common problem with a first bowl of matcha, and they are easy to fix. They come from the powder, not from anything you did wrong.",
      },
      { type: "h2", text: "Why matcha clumps" },
      {
        type: "p",
        text: "Matcha is stone-milled to a very fine powder. Powder that fine clings together, and it settles into small clumps in the tin. Water cannot get inside a clump quickly, so a dry core survives the whisk.",
      },
      {
        type: "p",
        text: "Sift the powder straight into the bowl with a fine sieve. Warm the bowl first with hot water, then pour that water out. Press any stubborn clumps through the mesh with the back of your scoop.",
      },
      {
        type: "p",
        text: "For usucha, use 2 g of matcha (one heaped bamboo scoop) and 70 ml of water at 75°C (167°F). Never use boiling water. Let boiled water rest for a few minutes first.",
      },
      {
        type: "p",
        text: "Move the whisk quickly in a W-shape, brisk from the wrist rather than the whole arm. Keep the tines just off the bottom of the bowl so they do not scrape it. Whisk for 15 to 20 seconds, until a fine foam forms.",
      },
      {
        type: "image",
        src: "/images/brew/step-3-whisk.webp",
        alt: "A bamboo whisk moving through bright green matcha in a dark bowl",
        caption: "Quick strokes from the wrist, tines just clear of the bottom.",
      },
      { type: "h2", text: "If you already have lumps" },
      {
        type: "list",
        items: [
          "Press the lumps against the side of the bowl with the whisk, then whisk again.",
          "Next time, make a paste first: add a splash of water, work the powder smooth, then add the rest of the water.",
        ],
      },
      {
        type: "list",
        items: [
          "No foam: usually too much water or a slow whisk. Stick to 70 ml for usucha.",
          "Bitter taste: the water is probably too hot, or you whisked longer than about 20 seconds.",
          "Weak or watery: use a full heaped scoop (2 g) and less water. For something richer, try koicha.",
        ],
      },
      { type: "cta", href: "/brew/usucha", label: "Follow the usucha guide" },
      { type: "cta", href: "/brew/tools", label: "Meet the tools" },
    ],
  },
  {
    slug: "latte-or-ceremonial",
    title: "Latte grade or ceremonial grade?",
    eyebrow: "Choosing",
    dek: "What the labels mean, and how to pick the matcha that suits how you drink it.",
    publishedAt: "2026-11-23",
    readMinutes: 4,
    hero: {
      src: "/images/brew/method-latte.webp",
      alt: "A matcha latte with a leaf pattern beside a whisked matcha shot and a small milk pitcher",
    },
    blocks: [
      {
        type: "p",
        text: "Shops often sort matcha into \"ceremonial\" and \"latte\" or \"culinary\". These are trade labels. They are not regulated grades, and different sellers use them in different ways.",
      },
      { type: "h2", text: "Start with how you drink it" },
      {
        type: "p",
        text: "A more useful question is how you will drink the tea. Whisked on its own, as usucha or koicha, matcha shows every detail of the leaf. With milk, the tea is softened and carried by the milk, so the details matter less.",
      },
      { type: "h2", text: "How the Guirui ladder maps" },
      {
        type: "list",
        items: [
          "01 Mist and 02 Dew: for lattes.",
          "03 Grove and 04 Ridge: for usucha, the everyday whisked bowl.",
          "05 Summit: for koicha, the thick, slow bowl.",
          "06 Ember: roasted hojicha, for evening lattes.",
        ],
      },
      {
        type: "p",
        text: "You can drink any of them any way you like. This is simply the pairing we suggest as a starting point.",
      },
      { type: "h2", text: "If you are not sure" },
      {
        type: "p",
        text: "Try the Flight, which lets you taste across the ladder before you choose a tin. Our short guide to finding your matcha can also point you to a place to begin.",
      },
      { type: "cta", href: "/find-your-matcha", label: "Find your matcha" },
      { type: "cta", href: "/brew/matcha-latte", label: "Make a matcha latte" },
      { type: "cta", href: "/brew/usucha", label: "Whisk a bowl of usucha" },
    ],
  },
  {
    slug: "whisked-tea-song-china",
    title: "Whisked tea began in Song-dynasty China",
    eyebrow: "Origins",
    dek: "Before the Japanese tea ceremony, there was diancha: powdered tea whisked in a bowl.",
    publishedAt: "2026-11-23",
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
  },
]

export function getArticle(slug: string): JournalArticle | undefined {
  return JOURNAL_ARTICLES.find((a) => a.slug === slug)
}

/** Planned articles that are not written yet. */
export const UPCOMING: { title: string; blurb: string }[] = [
  {
    title: "Guizhou matcha: a new name from an old tea province",
    blurb: "Why the high, misty mountains of Guizhou suit shade-grown tea.",
  },
  {
    title: "Chinese and Japanese matcha, side by side",
    blurb: "Where whisked tea began, how it travelled, and how they taste today.",
  },
]
