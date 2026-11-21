# Meet the family: page draft

Status: DRAFT. Every `[BRACKET]` is a fact only the family can supply. Do not
publish until each bracket is filled with something true or its line is
deleted. Nothing in this draft may be invented to fill a gap.

Route: `/family` (new). Link from the footer, `/origin`, `/quality`, and the
home "Our garden" block. Layout: reuse `PageHeader` and `ContentRow` as on
`/quality`.

## Facts the family must supply

| # | What we need | Used in |
|---|---|---|
| 1 | Names and first names the family wants public, and who does what | Headline, "Who's who" |
| 2 | How many generations have worked this land, or how long the family has grown tea there | Intro, "Our story" |
| 3 | The family's own words on why they grow tea on this mountain (a recorded voice note, translated, is ideal) | Pull quote |
| 4 | One specific thing they do that nobody asked them to (a habit, a rule, a tool) | "A day in the garden" |
| 5 | Photos: the family at work in the garden, hands picking, the stone mill, the drying room. Real, unposed, with permission and a caption | All sections |
| 6 | Whether the family is comfortable with first names, full names, or "the Wang family" style naming | Everywhere |
| 7 | Permission in writing to publish names, photos and quotes | Legal |

## SEO / meta

- Title: `Meet the family behind Guirui matcha | Guirui Matcha`
- Description: `Guirui matcha is grown and made by one family in a tea garden inside the Fanjing Mountain World Heritage Site. Meet the people who pick, steam and stone-mill every batch.`
- Canonical: `/family`

## Page copy

### Header

Eyebrow: Our family

Headline (pick one):

- A: **The family who grows your matcha**: plain and true; says who and what.
- B: **One family. One mountain. Every batch.**: echoes the site line "One mountain. One small farm."
- C: **Meet the people on the other side of the tin**: warmer, but less specific.

Recommended: A. It matches search intent ("who makes this matcha") and does not
need a flourish.

Intro:

> Every tin of Guirui matcha comes from one family's tea garden on Fanjing
> Mountain in Guizhou, China. The same family tends the bushes, picks the
> leaves and makes the matcha. This page is who they are.

Primary CTA: **Shop the matcha** → `/store`

Image: `[PHOTO 1: the family together in the garden]`. Alt text to follow the
real photo, e.g. "`[NAMES]` standing between rows of tea bushes on Fanjing
Mountain".

### Section 1: Our story (label: "Who we are")

Title: **`[FAMILY NAME]`, and the garden we grew up in**

> `[FAMILY NAME]` has grown tea on Fanjing Mountain for `[NUMBER]`
> `[generations / years]`. `[ONE SENTENCE IN THE FAMILY'S WORDS ABOUT HOW IT
> STARTED: who planted first, what it was before, why tea.]`
>
> Today `[N]` of us work the garden: `[NAME]`, who `[ROLE, e.g. decides when
> the first leaves are ready]`; `[NAME]`, who `[ROLE]`; and `[NAME]`, who
> `[ROLE]`.

Annotation: names and roles beat adjectives. A visitor deciding whether to pay
more for matcha is asking "who is this?" Give them names.

### Pull quote

> "`[FAMILY MEMBER'S OWN WORDS, 1–2 sentences, lightly edited for translation,
> never improved.]`"
>
> `[NAME]`, `[ROLE]`

Rule: a quote is only a quote if the person said it. If we only have a
paraphrase, set it as plain text, not in quotation marks.

### Section 2: A day in the garden (label: "How we work")

Title: **What the work looks like**

> Matcha asks for a few things done in a particular order, and the family does
> each of them by hand or on the family's own equipment.
>
> - **Shade.** Before the spring harvest the bushes are shaded, which deepens
>   the colour and the savoury sweetness (umami) of the leaf.
> - **Pick.** The leaves are picked by hand, and the youngest leaves go to the
>   higher grades.
> - **Steam and dry.** `[ONLY IF CONFIRMED: where and by whom]`
> - **Stone-mill.** The dried leaf is slowly ground between stone wheels into
>   fine powder, in small batches.
>
> `[ONE SPECIFIC DETAIL THE FAMILY CARES ABOUT, from fact #4. Example shape:
> "We never mill more than X in a day because ...". Only include a real one.]`

Image: `[PHOTO 2: hands picking]`, `[PHOTO 3: stone mill]`

CTA (secondary link): **See the full process** → `/quality`

Note: steps above are exactly those already approved in `docs/brand-claims.md`
("shade, hand-pick, steam, dry, stone-mill"). Do not add numbers (days of
shade, mill speed, mesh).

### Section 3: The mountain (label: "Where we are")

Title: **A garden inside a World Heritage Site**

> The garden sits inside Fanjing Mountain, a UNESCO Biosphere Reserve since
> 1986 and a World Heritage Site since 2018. The mountain is wrapped in mist
> and forest for much of the year.
>
> Because the site is protected, the garden cannot just be made bigger. The
> mountain sets the size of the harvest, which is why we make matcha in small
> batches. `[IF TRUE AND CONFIRMED: one line on what the family has to follow or
> look after because of the protected status.]`

CTA: **More about the mountain** → `/origin`

Note: this restates facts already on `/quality`. State the UNESCO designation
as fact, text only. No emblem, no "endorsed by" language (see
`docs/brand-claims.md`).

### Section 4: Why we sell directly (label: "Why Guirui")

Title: **Why we're writing to you from the other side of the world**

> `[FAMILY'S OWN REASON for selling matcha abroad. If not supplied, delete this
> section rather than invent one.]`
>
> The tins are packed in China and imported to the United States by Easterlies
> Trading Co in San Francisco, so you can write to us and get a real answer:
> hello@guiruimatcha.com.

Note: importer and contact details come from `brand.ts` and the packaging
label.

### Closing CTA

Title: **Taste what the family makes**

> Five matcha grades and a roasted hojicha, named for the climb from the mist
> at the foot of the mountain to the summit.

Buttons: **Find your matcha** → `/find-your-matcha` (primary) · **Shop all** →
`/store` (secondary)

## Alternatives

| Element | Option A | Option B |
| --- | --- | --- |
| Section 1 title | `[FAMILY NAME]`, and the garden we grew up in | How a family came to grow tea on a sacred mountain *(only if the family describes it that way; "sacred" is already used on /origin)* |
| Closing CTA | Taste what the family makes | Start with the grade that suits you |

## Words and claims to keep out

- "Organic" (not certified in the US/CA; see `docs/brand-claims.md`)
- "Pesticide-free", "pure", "clean", "detox", or any health benefit
- "Lab tested" or any testing claim
- "Ancient", "centuries-old", "traditional recipe" unless the family gives a
  date or fact we can state
- "Only" / "first" / "best" superlatives
- The UNESCO emblem or logo

## Build notes (when brackets are filled)

- New file `apps/storefront/src/app/[countryCode]/(main)/family/page.tsx`,
  modelled on `quality/page.tsx` (metadata with `canonicalUrl("/family")`,
  `PageHeader`, `ContentRow`).
- Add to `learnNav` in `apps/storefront/src/lib/navigation.ts` and to the
  sitemap entries in `apps/storefront/src/lib/data/sitemap-entries.ts`.
- Add `Person`/`Organization` `founder`/`member` JSON-LD only for people who
  have agreed to be named.
- Images go in `public/` or the existing photo registry in `brand.ts`
  (`photos`); alt text describes what is in the photo.
