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
| **Third tin half price** | Automatic promotion `TRIO`: buy two 30g tins, the cheapest third tin is 50% off. Not combined with an ambassador code (see Referral links). |
| **Flight credit** | Buying the Flight creates a single-use code `FLIGHT-XXXXXXXX` worth what was paid (subscriber `flight-credit.ts`), sent to Klaviyo as the "Earned Flight Credit" event. |
| **Free shipping** | Standard shipping is free from $60 USD / $80 CAD (shipping price rules on `item_total`). |

## Referral links

An ambassador shares `https://guiruimatcha.com/us?ref=MEIQI15`, or any page with `?ref=CODE`. Terms: [ambassador-terms.md](marketing/ambassador-terms.md).

- The middleware strips `ref` with one redirect and stores the code (upper-cased) in the `_guirui_ref` cookie for 30 days. A later link overwrites it (last click wins). A malformed code is dropped without a cookie.
- The code is applied to the cart when the shopper adds something to it. Subscription adds are skipped.
- Medusa needs the cart's email to check the once-per-friend budget. A guest cart has no email when they add to cart, so the code waits in the cookie and is applied when the shopper submits the address step at checkout (logged-in customers have an email already and get it at add-to-cart). Until then the cart and checkout summaries show "Your code MEIQI15 will be applied at checkout."
- A code typed into the cart before an email exists is rejected by Medusa; the storefront saves it in the same cookie and says it will be applied at checkout.
- One code per order: if the cart already has a manual code, the referral code is not applied. If Medusa rejects the code (unknown or expired), or the email already used an ambassador code (Medusa answers 200 and leaves it off), the cookie is cleared. A typed code that does not land shows "Ambassador codes work once per email address". Removing the code from the cart also clears the cookie.
- Create a code in Medusa Admin under Promotions: type standard, percentage 15, target order, not automatic, code in upper case (3 to 32 characters: letters, digits, `-`, `_`). Put the ambassador's name and email in the description. Put it in the single campaign "Ambassador pilot", whose budget is Usage, limit 1, "Limit usage per: Customer Email". Each email address then gets one ambassador discount in total, across all ambassador codes.
- Changing the cart email to one that already used a code is not a loophole: Medusa recomputes promotions on an email change and drops the code. As a safety net, completion also re-checks every `use_by_attribute` budget on the cart (`assert-promotion-attribute-budgets.ts`, called from the cart completion hook) and refuses with "The code X has already been used with this email address. Remove it to place your order". If that ever shows at checkout, the storefront clears the referral cookie so the code is not put back. See `apps/backend/integration-tests/http/ambassador-promotion-budget.spec.ts`.
- Ambassador codes do not stack with `TRIO`. The campaign's Identifier must be exactly `ambassador-pilot`: a `setPromotionContext` hook (`set-promotion-context.ts`) sets `ambassador_code: "true"` when the cart holds a code from that campaign, and `TRIO` has the rule `ambassador_code ne "true"`. The release script `release-2026-12-10-trio-no-ambassador-stacking.ts` adds that rule on `db:migrate`. Applying an ambassador code to a cart with `TRIO` swaps the bundle discount for the code, and the storefront says so. Other manual codes still stack with `TRIO`. See `ambassador-trio-stacking.spec.ts`.
- The public page is `/ambassadors` (terms from `docs/marketing/ambassador-terms.md`, without the internal notes). Its "Ask to join" form posts to `/store/ambassador-application`, which records a Klaviyo profile and the event "Submitted Ambassador Application" without subscribing the person to any list. Create a Klaviyo flow on that metric to notify the team, or nobody hears about requests.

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
| Placed Order | backend, `order.placed` | Confirmation email, revenue, `IsFirstOrder` for new-customer segments |
| Ordered Product | backend, `order.placed`, one per line item | Reporting by SKU only. Replenishment uses Shipped Order |
| Canceled Order | backend, `order.canceled` | Cancellation email |
| Shipped Order | backend, `shipment.created` | Shipping email, arrived email, review request, replenishment (`HasTin`, `HasPouch`), step up, win-back |
| Delivered Order | backend, `delivery.created` | Reporting. Fires only when a fulfillment is marked delivered by hand |
| Return Requested | backend, `order.return_requested` | Return instructions |
| Return Received | backend, `order.return_received` | "We received your return" |
| Refunded Order | backend, `payment.refunded` | Refund confirmation, one per refund |
| Exchange Created | backend, `order.exchange_created` | Replacement email |
| Claim Created | backend, `order.claim_created` | Reship or refund claim email (`ClaimType`) |
| Requested Password Reset | backend, `auth.password_reset` | Reset link email (customers only) |
| Requested Order Help | backend, on a help request | Help receipt. Staff alert via the order's feedback widget |
| Submitted Review | backend, on a review submission | Low-rating alert (`IsLowRating`), review reporting |
| Review Published | backend, on approval | Thank-you email with `ReviewURL` |
| Earned Flight Credit | backend | Flight follow-up email with the `Code` property |
| Submitted Cafe Inquiry | backend | Notify the wholesale team, café nurture |
| Created Account | backend | Welcome for account holders |

Every lifecycle event, its properties and its uniqueId are listed in
[post-purchase-lifecycle.md](./post-purchase-lifecycle.md), section 3.

Quiz answers are stored as profile properties `quiz_grade`, `quiz_drink`,
`quiz_taste` and `quiz_budget`.

### Flows to build in Klaviyo

1. **Welcome** (list: newsletter): origin story, then Find your matcha, then a first-order offer.
2. **Browse / cart / checkout abandonment** on the three storefront events.
3. **Flight follow-up** (Earned Flight Credit): day 3 "Which was your favourite?", linking each grade, with `{{ event.Code }}`.
4. **Replenishment** (Shipped Order): 21 days after shipment for an order with a tin (`HasTin` is true), 50 days for a pouch (`HasPouch` is true), suggesting the pouch for the tin buyer. Anchored to shipment so the timing matches what the customer has in the cupboard. Full copy and filters are in [post-purchase-lifecycle.md](./post-purchase-lifecycle.md), sections 4.9 and 4.10.
5. **One step up** (Shipped Order, 30 days): suggest the next grade on the ladder, for grades 01 to 04 only.
6. **Café inquiry** (Submitted Cafe Inquiry): internal notification plus a reply with wholesale terms.
7. **Win-back** (Shipped Order, 90 days): no new order since shipment.
8. **Post-purchase lifecycle**: confirmation, cancellation, shipped, arrived, review request and reminder, review thank-you, help receipt, returns, refunds, exchanges and password reset. See [post-purchase-lifecycle.md](./post-purchase-lifecycle.md). Transactional flows need Klaviyo approval; request it early.
