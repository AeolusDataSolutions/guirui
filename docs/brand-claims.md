# Brand claims policy

Every customer-facing claim on guiruimatcha.com, in emails, ads and on
packaging has to pass this page. Copy that matters legally lives in one place,
`apps/storefront/src/lib/brand.ts`, so a change there updates the whole site.

## Positioning

> Rare matcha from a small, independent farm inside Fanjing Mountain, a UNESCO
> World Heritage Site in Guizhou, China. Farmed sustainably, in small batches,
> the way the mountain allows.

Short lines: "Home Grown." (landing page headline, owner 2026-12-01),
"One mountain. One small farm." and "Grown inside a UNESCO World
Heritage Site."

## The organic switch

"Organic" may only appear once the farm holds a certificate recognised in the
market we sell into:

- **United States:** USDA National Organic Program (7 CFR 205). Since the 2024
  Strengthening Organic Enforcement rule, selling, labelling or *representing*
  a product as organic without NOP certification carries civil penalties per
  violation.
- **Canada:** Canada Organic Regime (COR) under the Safe Food for Canadians
  Regulations.
- Our current China organic certificate (GB/T 19630) is not recognised in
  either market.

The storefront reads three build-time variables:

| Variable | Meaning |
| --- | --- |
| `NEXT_PUBLIC_ORGANIC_CERTIFIED` | `true` only once the NOP / COR certificate is issued |
| `NEXT_PUBLIC_ORGANIC_CERTIFIER` | Certifying agent's name, shown in the footer and JSON-LD |
| `NEXT_PUBLIC_ORGANIC_CERTIFICATE_ID` | Certificate number |

When `true`, "Sustainably farmed" becomes "Certified Organic" everywhere, the
footer names the certifier, and product structured data includes the
certification. Set the variables in Coolify (build args) and redeploy. Keep the
same rule for packaging, Faire listings, ads and emails.

## Claims table

| Don't say | Say instead |
| --- | --- |
| organic, certified organic (before the switch is on) | small independent farm, sustainably farmed, hand-picked in small batches |
| "zero radiation", "heavy-metal free", "pesticide free", or any "lab tested" / "third-party tested" / "reports published" line | The family-owned garden, the growing environment and the making process. We make no testing claims in copy; add one only when real reports exist to link. |
| "the only UNESCO matcha" | "grown entirely within the Fanjing Mountain World Heritage Site" |
| UNESCO emblem or logo, or the World Heritage Emblem | The name only, stated as fact, with no implied endorsement. UNESCO treats selling goods with its name or logo plus the World Heritage Emblem, chiefly for profit, as commercial use that needs authorisation, and the Emblem may not be altered or used on commercial products without approval. A tea company has no such approval, and the logo would suggest UNESCO endorses the product. |
| stone-milled, stone-ground, ground between stone | finely milled. Our matcha is milled by machine; the craft story is in the garden (hand-picking, rested trees, no pesticide). |
| "eco-friendly", "sustainable packaging", "green", "zero waste", "plastic-free", "100% recyclable", "compostable", or "less waste" without a stated comparison | Name each part, its material and how to dispose of it, from `packaging` in brand.ts. Packaging claims cover tea packaging only, not teaware. |
| health, detox or cure claims | Taste, origin and process |
| cold-chain shipping, specific mesh or shading numbers | Only once the farm or 3PL confirms them in writing. The particle sizes below are the one exception, on the owner's instruction. |

## Lifecycle emails and republished reviews

These rules cover every customer-facing message, not only the site:

- **Lifecycle and transactional emails** (order, shipping, arrived, review request,
  replenishment, returns, password reset) use the same copy and
  must pass this page. The policy lines in those emails come from
  `apps/storefront/src/lib/policies.ts`. See
  [post-purchase-lifecycle.md](./post-purchase-lifecycle.md).
- **Brewing and storage advice in emails** must point to the brew page or the
  FAQ. Do not add brewing amounts, storage periods or taste claims that are not
  already on the site.
- **Reviews we republish** are customer words, not ours. A review that makes a
  health, disease or cure claim is **rejected, not edited**. Editing it would
  make the claim ours. Other reviews are published as written, whatever their
  rating. See [review-moderation.md](./review-moderation.md).
- **Replies to reviews** are our words and follow this page in full.

## Facts we can state

- Fanjing Mountain (Fanjingshan), Guizhou: UNESCO Biosphere Reserve since 1986,
  UNESCO World Heritage Site since 2018.
- The tea garden is inside the World Heritage Site (owner, 2026-11-30). A
  supplier poster places the company at the mountain's western foot, so keep a
  map or deed on file that shows where the garden is.
- Whisked powdered tea was central to Song-dynasty Chinese tea culture; the
  monk Eisai brought tea seeds and the practice to Japan in 1191.
- The tea garden is family-owned, and the family also makes the matcha (shade,
  hand-pick, steam, dry, mill). Milling is by machine: we do **not**
  stone-mill (owner, 2026-11-26). Keep shading and mesh numbers out.
- Leaf and milling by grade (owner, 2026-11-30). All five matchas are single
  origin and single cultivar. Not stated for hojicha.

  | Grade | Harvest | Particle size |
  | --- | --- | --- |
  | 01 Mist | First or second | 15–25 µm |
  | 02 Dew | First or second | 10–15 µm |
  | 03 Grove | First | 10–15 µm |
  | 04 Ridge | First | 5–10 µm |
  | 05 Summit (also the retail Ceremonial Matcha) | First | 5–10 µm |

  These are the owner's figures. Put the farm's written confirmation on file, and
  don't present them as lab results.
- Taste & roast positioning (owner, 2026-12-14):
  - **Matcha:** Vibrant, grassy, and grounded with clean earthiness—close to the
    raw high-mountain green tea leaf from Fanjing Mountain, preserving the
    character of the leaf itself. Stand on what our tea is; avoid direct
    comparison phrasing ("unlike Japanese matcha"). Lead tasting notes with
    "Fresh spring shoots" rather than "fresh spring grass".
  - **Light-Roast Hojicha** (retail title `Light-Roast Hojicha`, wholesale
    `07 Ember · 1 kg` subtitle `Light-roast hojicha`; keep existing handles
    `roasted-hojicha` / `ember-hojicha-1kg` and SKUs): lightly roasted to a
    bright golden-green hue, preserving the fresh high-mountain green tea
    character alongside gentle toasted-grain warmth and mild nuttiness (not dark
    russet/caramel/smoky).
- Packaging (owner, 2026-12-09), tea packaging only, not teaware:
  - Refillable tin: stainless steel, kept and refilled.
  - 30 g refill cartridge: all metal (aluminium can, metal inner lid, aluminium
    foil peel seal).
  - Shipping box: cardboard with a die-cut corrugated cardboard insert, no
    plastic fill.

  12 Sticks were retired because paper laminated to foil isn't recyclable. If
  any component changes (new label, tape, liner), re-check these claims before
  printing or publishing. The copy lives in `packaging` in `brand.ts`.
- Manufacturer: Guizhou Gui Rui Agricultural Development Co., Ltd., Tongren.
  Importer and seller: Easterlies Trading LLC, California (owner, 2026-12-01).
  Packaging that says "Easterlies Trading Co" needs correcting before print.

## Still to confirm with the farm

These are written as placeholders in the catalog seed and should be replaced
with the farm's own data before launch: per-grade harvest dates, cultivar name,
shading days, tasting notes, taste-profile scores and lot codes.
