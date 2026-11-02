# Selling playbook: catalog, offers and Klaviyo

How the store is set up to sell, and what to configure outside the code.

## Catalog (14 SKUs, 8 products)

Defined in `apps/backend/src/scripts/guirui-catalog.ts` and loaded
automatically on deploy by the release scripts in
`apps/backend/src/migration-scripts/` (see README section 7.3). It only creates
what is missing, so edits made in Medusa Admin are kept.

| Product | Variants | SKUs |
| --- | --- | --- |
| 01 Mist · 02 Dew · 03 Grove · 04 Ridge · 05 Summit (matcha) | 30g Tin, 100g Pouch | `GR-M01-T30` … `GR-M05-P100` |
| 06 Ember (hojicha) | 30g Tin, 100g Pouch | `GR-H06-T30`, `GR-H06-P100` |
| The Fanjingshan Flight | Box of 6 × 20g | `GR-FLIGHT-6X20` |
| Whisk & Bowl Set | Set | `GR-SET-WB` |

Grades climb the mountain: 01 is the latte/kitchen grade, 05 the reserve.
Product metadata (`grade_level`, `use`, `taste`, `tasting_notes`, and optional
`harvest`, `cultivar`, `shading_days`, `lot_code`, `coa_url`) drives the spec
label, taste bars, ladder and quiz. Edit it in Medusa Admin under the product's
Metadata section; empty fields are hidden on the site.

Prices are placeholders: check them against landed cost before launch.

## Offers

| Offer | How it works |
| --- | --- |
| **Ritual Starter** | Bundle product, one variant per grade. Each is a Medusa inventory kit (that grade's tin + the Whisk & Bowl Set), priced 10% below the parts. Stock comes off the real SKUs. |
| **Tin + Refill** | Same pattern: a grade's tin + its 100g pouch, 10% off. |
| **Third tin half price** | Automatic promotion `TRIO`: buy two 30g tins, the cheapest third tin is 50% off. |
| **Flight credit** | Buying the Flight creates a single-use code `FLIGHT-XXXXXXXX` worth what was paid (subscriber `flight-credit.ts`), sent to Klaviyo as the "Earned Flight Credit" event. |
| **Free shipping** | Standard shipping is free from $60 USD / $80 CAD (shipping price rules on `item_total`). |

## Klaviyo setup

Backend (`apps/backend/.env` or Coolify):

- `KLAVIYO_API_KEY`: private key with Profiles, Lists, Subscriptions and Events write access
- `KLAVIYO_NEWSLETTER_LIST_ID`: list for newsletter, quiz and journal signups
- `KLAVIYO_CAFE_LIST_ID`: list for cafés that tick the marketing box

Storefront (build arg): `NEXT_PUBLIC_KLAVIYO_COMPANY_ID`, the 6-character public key, which loads onsite tracking.

### Events the store sends

| Event | Sent from | Use it for |
| --- | --- | --- |
| Viewed Product | storefront | Browse abandonment |
| Added to Cart | storefront | Cart abandonment |
| Started Checkout | storefront | Checkout abandonment (has `CheckoutURL`) |
| Completed Matcha Quiz | storefront | Segment by recommended grade |
| Placed Order | backend | Post-purchase, revenue |
| Ordered Product | backend, one per line item | Replenishment by SKU (`T30` tin, `P100` pouch) |
| Earned Flight Credit | backend | Flight follow-up email with the `Code` property |
| Submitted Cafe Inquiry | backend | Notify the wholesale team, café nurture |
| Created Account | backend | Welcome for account holders |

Quiz answers are stored as profile properties `quiz_grade`, `quiz_drink`,
`quiz_taste` and `quiz_budget`.

### Flows to build in Klaviyo

1. **Welcome** (list: newsletter): origin story, then Find your matcha, then a first-order offer.
2. **Browse / cart / checkout abandonment** on the three storefront events.
3. **Flight follow-up** (Earned Flight Credit): day 3 "Which was your favourite?", linking each grade, with `{{ event.Code }}`.
4. **Replenishment** (Ordered Product): about 21 days after a `T30` SKU, about 50 days after a `P100` SKU, suggesting the pouch.
5. **One step up** (Placed Order, 30+ days): suggest the next grade on the ladder.
6. **Café inquiry** (Submitted Cafe Inquiry): internal notification plus a reply with wholesale terms.
7. **Win-back** after 90 days with no order.
