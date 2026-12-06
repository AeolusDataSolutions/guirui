# Plan: "Ways to prepare" and matcha education

**Problem.** Customers say they don't know how to make matcha at home. Today the
site has one `/brew` page with four short recipes and a generic "How to brew" tab
on product pages. That tab shows the same three steps for every matcha grade.

**Goal.** Show every customer, at the moment they're deciding, exactly how to
prepare the grade in front of them. Then give them a guide they can open in the
kitchen with a bowl in hand.

---

## 1. What Ippodo does (reference, read 2026-11-22)

**Product page (Ummon 40g).** The section order is description, specifications,
tasting notes, **Ways to Prepare**, accessories, related products, reviews and
FAQ.

- "Ways to Prepare" is an accordion. The first method (Usucha) is open and the
  others (Koicha, Iced Matcha, Cold-Whisked) are collapsed.
- Each method has a one-line summary, then **3 to 4 numbered steps**.
- Every step has a short title, icon-led specs (grams with a scoop equivalent,
  mL, °C/°F, seconds), one sentence of how-to, and a small photo thumbnail on
  the right.
- Each method has a "See the full recipe" link and a "Play video" button.
- An "Accessories" row sits just below it: sieve "For Sifting", whisk "For
  Whisking", bowl "For Matcha", each with Add to bag.
- The specifications table includes serving sizes per method (Usucha 2g, Koicha
  4g).

**Recipe page (Usucha).** It opens with a hero photo, category eyebrow, title, a
summary and when to drink it.

- The same 3-step spec block appears with a video.
- A long "Tips and advice" section follows: 7 numbered foam techniques (ratio,
  sift, use a chasen, practise with water, whisk fast then slow, don't
  over-whisk, drink soon).
- After that come "Essentials" product cards, a "case for foam-free" variation
  and an FAQ (cold foam, latte).
- The page ends with star ratings, visitor tips (one reads, roughly, that they
  couldn't make matcha before and the video fixed it), "Matcha for this recipe"
  product links and a newsletter signup.

**Recipe hub.** "How to Brew" is a card grid filtered by **tea type** and
**method** (Hot, Cold Brew, Iced, Boiling Hot, Latte). Each card has a photo,
eyebrow, title, summary and "Read recipe".

**What to take from it:**
1. The **same step-spec component** is reused on the product page, the recipe
   page and the hub, so the numbers never drift.
2. Specs come as **icons plus numbers** (g, mL, °C, s) with a scoop or teaspoon
   equivalent for people without a scale.
3. Methods are **per product**, and the product page links to the full guide.
4. **Tools are sold in context**, right where the recipe names them.
5. The long guide fixes problems customers actually hit (no foam, lumps,
   bitterness).

## 2. Where we are

| Surface | Today | Gap |
| --- | --- | --- |
| `app/[countryCode]/(main)/brew/page.tsx` | 3 photos, 4 hardcoded recipes (usucha, koicha, latte, hojicha latte) | No per-method pages, no specs-at-a-glance, no troubleshooting, no illustrations |
| `modules/products/components/product-tabs/index.tsx` `BrewTab` (L118) | Same 3 steps for every matcha; only a hojicha switch | Ignores the grade's `use` metadata. Numbers are duplicated from `/brew` and can drift |
| `lib/util/grade.ts` `USE_LABELS` | Seed already stores `use` per grade (latte, baking, usucha, koicha) | Not used for prep content |
| `journal/page.tsx` | "Coming soon" cards, including "How to whisk matcha without lumps" | No `/journal/[slug]` route |
| `lib/mega-menu-data.ts` L92-102 | "The First Bowl Guide" and "Chawan & Chasen Care" both point to `/brew` | Placeholder links |
| `docs/brand-claims.md` L63-65 | Emails may only give brewing advice that is already on the site | A single on-site source makes this easy to follow |

No backend changes are needed for phase 1. The `use` metadata already says which
methods suit each grade.

## 3. Information architecture

```
/brew                          Hub: "Your first bowl" + method grid + tools + troubleshooting
/brew/usucha                   Everyday thin tea           (03 Grove, 04 Ridge, 02 Dew)
/brew/koicha                   Thick tea                    (05 Summit, 04 Ridge)
/brew/iced-matcha              Whisk hot, pour over ice     (02 Dew, 03 Grove)
/brew/matcha-latte             Hot or iced latte            (01 Mist, 02 Dew)
/brew/hojicha-latte            Evening, low caffeine        (06 Ember)
/brew/tools                    Chasen, chashaku, sieve, bowl, plus whisk care
/journal/whisk-without-lumps   Troubleshooting long read (exists as "coming soon")
/journal/latte-or-ceremonial   Grade choice (exists as "coming soon")
/journal/whisked-tea-song-china  Story: whisked tea (diancha) was a Song dynasty art
```

Possible later additions: cold-whisked matcha and baking with matcha (01 Mist and
06 Ember already list `baking`).

**Navigation.** Point the mega menu's "The First Bowl Guide" to `/brew#first-bowl`
and "Chawan & Chasen Care" to `/brew/tools#care`. `learnNav` keeps "How to brew".

## 4. Single source of truth: `lib/preparation.ts`

All prep copy and numbers live in one typed module, matching how the repo already
keeps copy in `lib/brand.ts` and `lib/policies.ts` (no CMS).

```ts
export type PrepMethodId =
  | "usucha" | "koicha" | "iced-matcha" | "matcha-latte" | "hojicha-latte"

export type PrepStep = {
  title: string                 // "Sift"
  grams?: number                // 2
  scoops?: string               // "1 heaped bamboo scoop or 1/2 tsp"
  waterMl?: number              // 70
  tempC?: number                // 75 (render °F alongside)
  seconds?: string              // "15-20"
  body: string                  // one sentence
  illustration: string          // /images/brew/step-1-sift.webp
}

export type PrepMethod = {
  id: PrepMethodId
  name: string                  // "Usucha"
  gloss: string                 // "thin tea"
  summary: string
  whenToDrink: string
  temperature: "hot" | "iced" | "latte" | "low-caffeine"
  kind: "matcha" | "hojicha"
  useKey: string                // maps to product metadata `use`
  illustration: string          // method card art
  steps: PrepStep[]
  tips: { title: string; body: string }[]
  faq: { q: string; a: string }[]
}

export const PREP_METHODS: Record<PrepMethodId, PrepMethod>
export function methodsForProduct(product): PrepMethod[]   // reads getGradeMeta().use + kind
```

`methodsForProduct` lists the grade's `use` methods first (marked "Recommended").
For matcha it then adds iced-matcha and matcha-latte, and for hojicha it adds
hojicha-latte. It skips `baking` until that guide exists.

**Numbers.** Keep the numbers already on the site (2g / 70ml / 75°C / 15-20s
W-shaped whisk, koicha 4g / 30-40ml / 70°C). Moving them into one module removes
the duplication between `/brew` and `BrewTab`. Iced-matcha numbers are new and
need farm sign-off under `brand-claims.md` before launch.

## 5. Components (in `modules/brew/`)

| Component | Used on | Notes |
| --- | --- | --- |
| `PrepSpecs` | everywhere | Icon row: scoop (g + scoop equivalent), droplet (mL), thermometer (°C/°F), timer (s). Mono font, `tracking-label`. |
| `PrepSteps` | PDP, method page, hub | Numbered steps (`01`, `02` style already used). Each row has title, `PrepSpecs`, a sentence and a square illustration thumbnail that opens a lightbox. |
| `WaysToPrepare` | PDP | Accordion with the first method open (reuse `product-tabs/accordion`). Each item has the summary, `PrepSteps`, a "Full guide" link to `/brew/<id>`, and a "Recommended for this grade" chip when the method is in `use`. |
| `PrepToolsRow` | PDP, method page | Sieve "for sifting", whisk "for whisking", bowl "for whisking in", linking to `whisk-and-bowl-set` and the `ritual-starter` bundle. Hidden if the customer already has the set in their cart. |
| `MethodCard` | hub, method page footer | Illustration (4:5), eyebrow (Hot / Iced / Latte / Evening), title, summary, best grades. |
| `MethodFilter` | hub | Client-side chips: All, Hot, Iced, Latte, Low caffeine. No route change. |
| `GradesForMethod` | method page | Product cards for the grades whose `use` includes the method (server fetch through the existing `lib/data/products`). |

**Product page changes** (`modules/products/templates/index.tsx`):
- Add `<WaysToPrepare>` between `ProductSpecs` and `ProductTabs`, in the right
  column so it sits next to Add to bag.
- Remove the "How to brew" item from `ProductTabs` (it's replaced, not
  duplicated).
- Add "Serving size: Usucha 2g · Koicha 4g" to `ProductSpecs` for matcha grades.
- `CompleteTheRitual` stays. `PrepToolsRow` is the in-context version of it.

**Method page** (`app/[countryCode]/(main)/brew/[method]/page.tsx`):
- `generateStaticParams` over `PREP_METHODS`.
- Layout: hero illustration, eyebrow and title, when to drink, `PrepSpecs`
  summary strip, `PrepSteps` with large illustrations, "Tips" (numbered), "If
  it goes wrong" (lumps, no foam, bitter, too weak), `PrepToolsRow`,
  `GradesForMethod`, FAQ, and two other `MethodCard`s.
- Add `Recipe` JSON-LD (`recipeIngredient`, `recipeInstructions` as
  `HowToStep` with `image`, `totalTime`) so the guides can show as rich results.
- Use `canonicalUrl("/brew/<id>")` like the other pages.

**Hub** (`/brew`):
- Hero illustration with the headline in the empty upper-left of the painting.
- A "Your first bowl" anchor section: three large step illustrations (sift,
  pour, whisk) using usucha.
- A filterable `MethodCard` grid.
- A tools teaser, troubleshooting (the most common questions as an accordion)
  and a link to the quiz ("Not sure which grade? Find your matcha").

## 6. Illustration system: classical Chinese painting

**Why this style fits.** The brand is Chinese (Fanjing Mountain, Guizhou).
Whisked powdered tea (点茶, diancha) was a refined art in Song dynasty China
before it reached Japan. Painting the guides as Song album leaves (fine gongbi
line, mineral greens and blues on warm silk, Jian-ware "hare's fur" bowls, a
Song porcelain ewer) tells that origin story without a word of copy. It also
sets Guirui apart from the photo-led Japanese brands. The warm silk ground sits
well with the site's `paper` (#F2EEE3) token.

**How the images are made.** Each brief is a long subject description plus a
shared style block (`style.txt`). The briefs live in
`docs/plans/brew-illustrations/` so the set can be extended in the same style.
Every brief was rendered twice, from the same text:

- **Gemini** through the `agy` CLI's `image-generator` subagent. It takes about
  90 seconds per image and returns roughly 1024 px squares and a 1376 px wide
  hero. The daily quota ran out after 11 images.
- **Codex** through `codex exec` with its built-in `image_generation` tool.
  Images land in `~/.codex/generated_images/<session-id>/`.

**Decision (2026-11-22): the Codex set is used for all ten images.** It reads
closer to a genuine Song silk painting, it's more consistent across the set and
it's higher resolution (1254 px squares, 1122x1402 cards, 1672 px hero). The
WebP exports are in `apps/storefront/public/images/brew/`. The hero is
1672 px wide, so it will look soft at 2x on wide screens. Re-render it larger
before launch if that shows. Gemini's version drew the split Golden Summit more
clearly; keep that in mind if the farm wants the landmark more recognisable.

| File | Ratio | Used for |
| --- | --- | --- |
| `hero-brew` | 16:9 | `/brew` hero. Fanjingshan's split Golden Summit, shaded tea terraces, scholar whisking in a pavilion |
| `step-1-sift`, `step-2-pour`, `step-3-whisk` | 1:1 | Step thumbnails on PDP, method pages, "Your first bowl" |
| `method-usucha`, `method-koicha`, `method-iced`, `method-latte`, `method-hojicha-latte` | 4:5 | Method cards and method page heroes |
| `tools` | 3:2 | `/brew/tools`. Each object is spaced apart so it can be labelled in HTML with hotspots |

**Rules:**
- No text, calligraphy or seals in the images. All labels are HTML, so they stay
  accessible and translatable for fr-CA.
- Export as WebP at 2x the largest display size into
  `apps/storefront/public/images/brew/`. Every image gets a descriptive `alt`.
- Steps that need different art per method (koicha "knead slowly", iced "pour
  over ice") get their own step images in phase 2. Phase 1 reuses the three
  usucha steps where the action is the same.
- The farm and brand owner should approve the set before launch, especially the
  Golden Summit hero, since it shows a real landmark.

## 7. Phasing

**Phase 1: the fix for the pain point (one PR)**
1. `lib/preparation.ts` with usucha, koicha, iced-matcha, matcha-latte and
   hojicha-latte, using today's numbers.
2. `modules/brew/` components: `PrepSpecs`, `PrepSteps`, `WaysToPrepare`,
   `PrepToolsRow`.
3. Add `WaysToPrepare` to the PDP and remove `BrewTab`.
4. Rebuild `/brew` from the registry (hero, first bowl, method grid, tools).
5. Wire up the illustrations already exported to `public/images/brew/`, each
   with descriptive `alt` text.

**Phase 2: depth and search**
1. `/brew/[method]` pages with tips, troubleshooting, FAQ, `GradesForMethod`
   and Recipe JSON-LD.
2. `/brew/tools` with labelled tools illustration and chasen care.
3. Fix the mega menu links. Quiz results link to the matching method.
4. Per-method step art (koicha kneading, pouring over ice, latte milk).

**Phase 3: reach**
1. `/journal/[slug]` route and the three articles above.
2. A "Your first bowl" email after delivery that links to `/brew/<method>` for
   the grade bought (fits `brand-claims.md` L63-65, since it points to the site).
3. A printed recipe card in the box: the illustrated 3 steps and a QR code to
   `/brew`.
4. Home page `brew-steps` section switches to the step illustrations.
5. Optional: short silent looping videos of each step for the "Play" slot
   Ippodo uses.

**Status (2026-11-23).** Phase 1 is in PR #29. Phases 2 and 3 are built on
`claude/matcha-prep-phase-2-3`, except phase 3 item 5 (step videos), which stays
optional and is not started. Notes on what shipped:
- The arrived email is a Klaviyo flow, so phase 3 item 2 adds a per-grade
  `BrewGuideURL` to the Shipped Order and Delivered Order events
  (`apps/backend/src/utils/brew-guide.ts`). The flow copy in Klaviyo still has
  to switch to `{{ event.BrewGuideURL }}` (see post-purchase-lifecycle.md).
- The printed card is in `docs/print/recipe-card/` (A6 PDF, regenerate with
  `render.sh`).
- New art: `step-koicha-knead`, `step-iced-pour`, `step-latte-milk`,
  `step-hojicha-whisk`, `tools-care` and `journal-diancha` (briefs in
  `brew-illustrations/`).
- The Song-dynasty article mentions Jian ware bowls, which are not yet in
  brand-claims.md "Facts we can state". Sign-off item 5 below applies.

## 8. Decisions needed

1. **Iced-matcha recipe numbers.** These would be new claims, so the farm needs
   to sign them off.
2. **W-shape or M-shape whisking.** The site says W today. Pick one and use it
   everywhere.
3. **fr-CA copy.** Should prep content be translated in phase 1 or follow later?
   Today the TS copy is English-only.
4. **Landmark hero sign-off.** The style and the Codex set are chosen. The farm
   and brand owner should still approve showing the real Golden Summit.
5. **Song-dynasty origin story.** Historical claims go through
   `brand-claims.md` before the journal article ships.

## 9. Verification

- The storefront has no test suite (see `AGENTS.md`). Add a small unit test for
  `methodsForProduct` if a test runner is added. Otherwise verify in the browser.
- In the browser, check that every grade's product page shows the right
  recommended methods (01 shows latte first, 05 shows koicha first, 06 shows
  hojicha-latte only).
- Check the accordion with keyboard and a screen reader, that images lazy-load
  below the fold, and that Lighthouse scores don't drop on the PDP.
- Validate the JSON-LD with Google's Rich Results Test.
