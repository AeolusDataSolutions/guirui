# Retail line-up v3 and the wholesale 1 kg catalog

> Update 2026-12-09: the 12 Sticks format (GR-CM-S12, GR-HJ-S12) was retired. The owner
> found the packaging is not recyclable. Each tea is now a Refillable Tin + 30g Refill and
> a 30g Refill. Mentions of sticks below are historical. Release
> `release-2026-12-14-retire-sticks` removes the variants; past orders keep their line items.

Date: 2026-11-30. Linear: LEON-365 (SKU portfolio), LEON-428 (wholesale portal).

## Why

The owner has replaced the six-grade retail ladder with a short retail line-up: one
matcha, one hojicha, and two pieces of teaware. Wholesale keeps the full 1 kg
ladder. The storefront has to sell the new line-up, and the wholesale portal needs
its 1 kg catalog, which doesn't exist yet.

## Decisions (owner, 2026-11-27 to 2026-11-30)

### Retail products (Default Sales Channel, published)

| Product | Handle | Variant (option "Format") | SKU | USD | CAD | Net | Servings |
| -- | -- | -- | -- | -- | -- | -- | -- |
| Ceremonial Matcha | `ceremonial-matcha` | 30g Refillable Tin | `GR-CM-T30` | 32 | 44 | 30 g | 15 |
| | | 12 Sticks | `GR-CM-S12` | 26 | 36 | 24 g (12 × 2 g) | 12 |
| Roasted Hojicha | `roasted-hojicha` | 30g Refillable Tin | `GR-HJ-T30` | 22 | 30 | 30 g | 15 |
| | | 12 Sticks | `GR-HJ-S12` | 18 | 25 | 24 g (12 × 2 g) | 12 |
| Ritual Preparation Set | `ritual-preparation-set` | (single) | `GR-SET-RP` | 72 | 99 | | |
| Bamboo Whisk | `bamboo-whisk` | (single) | `GR-WHISK` | 24 | 33 | | |

- The matcha is the owner's 3★ (internal "03 Grove") powder. It is positioned and
  labelled **ceremonial grade** on retail. Never show "3★", "03", "Grove" or
  "latte grade" on the retail site. The internal grade names are not marketing copy.
- **30g Refillable Tin:** a brushed stainless steel tin with a replaceable sealed inner
  cartridge, shipped in a square protective box. **12 Sticks:** single-serve 2 g
  sticks in matte white kraft with an aluminium-foil lining. Make no compostable or
  recyclable claims.
- **Ritual Preparation Set:** five pieces: matcha bowl (chawan), bamboo whisk
  (chasen), whisk stand, bamboo spoon (chashaku), tea strainer. It's one SKU, not
  an inventory kit.
- **Bamboo Whisk:** a standalone replacement chasen.
- Tasting notes and the taste profile for the matcha come from the old 03 Grove
  data. For the hojicha they come from the old Ember data.
- The **standalone 30g refill cartridge** is not launching yet. Leave it out.
- **Product photos** for the new formats don't exist yet. Use the closest existing
  images as clearly marked stand-ins (the 03 Grove tin images for matcha, the Ember
  images for hojicha, and the whisk-and-bowl and ritual-starter images for teaware).

### Old retail products

Unpublish (set to draft), never delete: `01-mist-matcha` to `05-summit-matcha`,
`06-ember-hojicha`, `fanjingshan-flight`, `whisk-and-bowl-set`, `ritual-starter`,
`tin-and-refill`. Past orders, reviews and subscriptions keep pointing at real products.

The automatic `TRIO` promotion (buy two tins, third at 50% off) targets the old tin
variants. Retarget it to the two new 30g tin variants.

### Wholesale 1 kg catalog (Wholesale sales channel only)

| Product | Handle | SKU | Wholesale USD / CAD | Suggested retail (base price) USD / CAD |
| -- | -- | -- | -- | -- |
| 01 Mist · 1 kg | `mist-matcha-1kg` | `GR-M01-1KG` | 115 / 160 | 230 / 320 |
| 02 Dew · 1 kg | `dew-matcha-1kg` | `GR-M02-1KG` | 149 / 210 | 298 / 420 |
| 03 Grove · 1 kg | `grove-matcha-1kg` | `GR-M03-1KG` | 195 / 275 | 390 / 550 |
| 04 Ridge · 1 kg | `ridge-matcha-1kg` | `GR-M04-1KG` | 239 / 335 | 478 / 670 |
| 05 Summit · 1 kg | `summit-matcha-1kg` | `GR-M05-1KG` | 299 / 420 | 598 / 840 |
| 07 Ember · 1 kg | `ember-hojicha-1kg` | `GR-E07-1KG` | 115 / 160 | 230 / 320 |

- The base variant price is the suggested retail price (2× wholesale). The wholesale
  price goes on the existing "Wholesale prices" price list, so only approved buyers
  see it.
- `06` is unavailable, so leave it out.
- No minimums, and free shipping on wholesale orders (already settled).
- Label metadata: "For cafés".
- Categories: the five matcha bags go under `matcha` and Ember under `hojicha`, the same
  categories retail uses. Each site's category pages list only its own channel's products.
- Images: cut-outs of the 1 kg packshots in the Easterlies media library
  (`output/faire-wholesale`), shown alone on the soft tile with no background photo
  (owner, 2026-11-30). URLs use `STOREFRONT_URL`; the wholesale app serves its own copies.
- Descriptions and specifications follow `docs/brand-claims.md`. Grade, origin,
  ingredients and storage match the printed label. Tasting notes are the notes already
  published on retail and still need the farm's confirmation. Sourcing, harvest and
  particle size are the owner's, listed per grade in `docs/brand-claims.md`.

## How it ships

- A new migration script, `apps/backend/src/migration-scripts/release-2026-12-02-retail-lineup-v3.ts`,
  runs once per database on deploy. It must sort after `release-2026-12-01-wholesale-setup.ts`,
  because it needs the wholesale channel and price list. It has to work both on a
  fresh database (CI) and on the existing staging and production databases. It
  creates only what's missing, so a second `db:migrate` is a no-op.
- Placeholder stock follows the existing pattern.
- Tax codes: tea products, including the 1 kg bags, map to TEA. The set and the
  whisk map to GENERAL.
- Storefront: every hardcoded reference to the old ladder, the Flight, the pouches,
  the starter kits and the grade quiz moves to the new line-up. The product page
  gains a format picker (tin or sticks). It drops the grade ladder, and it shows
  format, servings and contents details.
- `/find-your-matcha` and the "the-ladder" collection page redirect to `/store`,
  because with a single matcha there's no grade to choose.
