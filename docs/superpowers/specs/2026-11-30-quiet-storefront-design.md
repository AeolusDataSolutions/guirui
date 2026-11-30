# Quiet storefront: a design iteration inspired by La Cabra

Date: 2026-11-30. Follows LEON-431 (the editorial storefront) and the retail line-up v3.

## Intent

The owner wants the storefront to feel the way La Cabra's site feels: minimal, clear,
calm, familiar and authentic. We take its principles, not its brand. Guirui keeps
its wordmark, its Baskervville serif, its own photography and its own voice.

## What we observed (lacabra.com, 2026-11-30)

- **Calm surface.** A warm off-white page, near-black text, a thin dark
  announcement bar, and no saturated colour in the interface. Colour comes from
  photography and packaging.
- **Two typefaces, both quiet.** A light serif for headings at modest sizes, and a
  small, airy sans for everything else. Uppercase is reserved for buttons and the
  occasional tiny eyebrow. There's no monospace.
- **Header.** The wordmark sits left, five or so nav words sit centred in small sans,
  and icon-only search, account and cart sit right.
- **Product cards.** A square tile in a soft tinted ground, with the pack centred.
  Below it: the name, a one-line meta ("Guatemala | 200g, 1kg"), then "From $33.00".
  There are no badges and no extra data.
- **Product page.** The gallery is on the left. The info column holds, in order: an
  eyebrow (origin), the title, a two-line description, the price, size chips, a
  quantity stepper, a dark full-width "Add to cart" and a pale "Subscribe & save".
  Then come accordions: About (open), Technical data, Brewing advice, Shipping.
  Below the fold, large photos alternate with short text blocks that tell the origin
  story, with a lot of whitespace between them.
- **Home.** A full-bleed hero photo with one short headline and a small light button.
  Then a product row (latest releases), image tiles with a title and a "Shop now"
  link, and split image-and-text sections (gift cards, places), with generous
  vertical spacing.
- **Buttons.** Rectangular with no radius, small uppercase letter-spaced text. The
  primary is dark-filled. The secondary is tinted pale, not outlined.
- **Density.** Short copy. Details live in accordions, not on the surface.

## Gap in our current design

The editorial storefront is beautiful but busy. Mono uppercase labels sit on almost
every line, and the product page puts a spec table, taste bars, a full
preparation guide and the grade ladder on the surface. Calls to action are matcha
green, and the header uses words ("Account", "Cart (0)") rather than icons. The
result reads as a spec sheet more than a calm shop.

## Design rules

1. **Tokens.** These come from La Cabra's CSS and are measured, not guessed.
   - Page `#F8F1EC`.
   - Ink `#34352A`, an olive near-black that suits matcha. It's used for text,
     primary buttons and the announcement bar.
   - Muted text `#5B5C53`.
   - Accordion hairlines `#CCC4BF`.
   - Soft fill `#EBE3DE`, for product tiles, the secondary button and soft
     separators.
   - Hover on primary buttons `#414234`.
   - The footer inverts to `#F8F1EC` on `#2E2C29`.
   - Matcha green stays an accent only (a small in-stock dot, a link hover). It's
     never a button fill.
2. **Type.**
   - Headings use **Baskervville** 400, the free stand-in for La Cabra's Anth, with
     -0.02em tracking:
     - display 44px/1.1;
     - section 36px/1.2;
     - product title 32px/1.1;
     - mobile H3 26px/1.3.
   - Body and interface text use **Montserrat**, the free stand-in for Gotham:
     - body 15px/1.8 (13px for small paragraphs);
     - card names 16px/24px at weight 500;
     - card meta 13px, muted.
   - Use sentence case everywhere. Buttons are the exception: Montserrat 500,
     13px, uppercase, 0.15em tracking.
   - Remove IBM Plex Mono and the Oswald display font from the interface. Inter is
     replaced by Montserrat.
3. **Spacing.**
   - Sections sit 96–128px apart on desktop and 64px apart on mobile.
   - The container caps at 1500px, with a 50px gutter on desktop and 15px on mobile.
     A narrow text wrapper caps at 726px.
   - Grid gaps are 24px on desktop and 16px on mobile. Text measures stay under 60ch.
   - On the product page, the gallery and the info column split about 60/40, and
     the info column caps at 600px.
4. **Header.**
   - A dark announcement bar of 32px with one message.
   - A 64px header: wordmark left; nav centred (Shop, Matcha, Hojicha, Teaware,
     Brew, Origin, Cafés); icons right (search, account, cart with count).
   - Drop the mega menu in favour of a simple dropdown or none.
5. **Buttons and fields.**
   - Primary: ink fill, page-colour text, 45px tall, no radius, hover `#414234`
     over 0.15s.
   - Secondary: soft fill `#EBE3DE` with ink text.
   - Inputs: no radius, 1px hairline, 45px tall.
   - Text links: underlined, with the underline offset.
6. **Product card.** A square tile in the tile colour with the product centred.
   Name in serif 18–20px. One meta line in 13px soft text ("Ceremonial grade · 30g
   tin, 12 sticks"). Then "From $26.00". No mono, and no per-bowl maths on the card.
7. **Shop page.** A short serif title with a one-line intro. A grid of 3 columns on
   desktop and 2 on mobile, with filters as a quiet text row if they're needed at
   all. Teaware shows after tea.
8. **Product page info column.**
   - Order: eyebrow (Fanjing Mountain, Guizhou), serif title, a 1–2 sentence
     description, the price with a small "≈ $2.13 a bowl" beside it, format chips
     (pill outline; the selected chip is ink-filled), a quantity stepper, then
     **Add to cart** (primary) and **Subscribe & save** (secondary) for tea.
   - Accordions follow:
     - **About** (open): tasting notes and best for.
     - **Details**: format, net weight, servings, ingredients, storage.
     - **How to prepare**: three short steps and a link to the Brew guide.
     - **Shipping & returns.**
   - Taste bars and the grade ladder leave the page.
9. **Product page below the fold.**
   - Two or three alternating image-and-text story blocks: the garden on Fanjing
     Mountain, the refillable tin, how to whisk.
   - Then a quiet "Pairs well with" row of up to 4 cards.
   - Reviews after that, in plain type.
10. **Home.**
    - A full-bleed hero with one headline and a small light button.
    - "The tea" row: the four retail products as cards.
    - Category image tiles with an overlaid title and a "Shop now" link (Matcha,
      Hojicha, Teaware, Brew guides).
    - Split image-and-text blocks: Origin, For cafés (wholesale), Journal.
    - A quiet footer.
11. **Photography.** Prefer the real garden and preparation photos on a warm
    ground. Product shots sit on the tile colour. No drop shadows, gradients or
    borders around images.
12. **Copy.** Short. One idea per block. Details go in accordions.
13. **Motion.** Subtle fades only, and respect reduced motion.
14. **Consistency.** Account, cart, checkout, brew, journal, origin and cafés pages
    inherit the same tokens, buttons and type. Where they use mono labels or green
    buttons, swap them.

## Non-goals

- No new brand identity, logo or palette beyond the token shift above.
- No copying of La Cabra copy, images, layout code or iconography.
- No changes to wholesale behaviour, pricing visibility or data.

## Wholesale (added 2026-11-30)

The owner asked for the same design in the wholesale app. `apps/wholesale` takes the
same tokens, fonts, buttons, fields, header, footer, card and product-page treatment as
retail, and keeps all of its wholesale features: price visibility, bulk variant tables,
quotes, approvals and company accounts. Its catalog lists only categories that have
products in the wholesale channel.
