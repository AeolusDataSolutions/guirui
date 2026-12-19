# Selling playbook: catalog, offers and Klaviyo

> For the launch email configuration and delivery checks, see the [Medusa, Stalwart, and listmonk runbook](runbooks/email-delivery.md). The Klaviyo recipes below document the earlier design.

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
- Create a code with `POST /admin/ambassadors` (see "Ambassador admin API" below), not by hand in Promotions. It creates the promotion (standard, 15% percentage, target order, not automatic, active, code in upper case, 3 to 32 characters: letters, digits, `-`, `_`, starting with a letter or digit) in the single campaign "Ambassador pilot", then the ambassador record, in one workflow. This version of Medusa has no promotion description field, so the ambassador's name and email go in the promotion's `metadata`. The campaign's budget is Usage per attribute, limit 1, attribute `customer_email`, so each email address gets one ambassador discount in total, across all ambassador codes. The campaign comes from the release script `release-2026-12-11-ambassador-pilot-campaign.ts`, which `db:migrate` runs: it creates the campaign when no campaign has the identifier `ambassador-pilot`, and leaves an existing one untouched (it only logs what it has). If the campaign is missing, `POST /admin/ambassadors` answers 400 and nothing is created.
- Changing the cart email to one that already used a code is not a loophole: Medusa recomputes promotions on an email change and drops the code. As a safety net, completion also re-checks every `use_by_attribute` budget on the cart (`assert-promotion-attribute-budgets.ts`, called from the cart completion hook) and refuses with "The code X has already been used with this email address. Remove it to place your order". If that ever shows at checkout, the storefront clears the referral cookie so the code is not put back. See `apps/backend/integration-tests/http/ambassador-promotion-budget.spec.ts`.
- Ambassador codes do not stack with `TRIO`. The campaign's Identifier must be exactly `ambassador-pilot`: a `setPromotionContext` hook (`set-promotion-context.ts`) sets `ambassador_code: "true"` when the cart holds a code from that campaign, and `TRIO` has the rule `ambassador_code ne "true"`. The release script `release-2026-12-10-trio-no-ambassador-stacking.ts` adds that rule on `db:migrate`. Applying an ambassador code to a cart with `TRIO` swaps the bundle discount for the code, and the storefront says so. Other manual codes still stack with `TRIO`. See `ambassador-trio-stacking.spec.ts`.
- The public page is `/ambassadors` (terms from `docs/marketing/ambassador-terms.md`, without the internal notes). Its "Ask to join" form posts to `/store/ambassador-application`, which stores an `ambassador_application` record in Medusa (status `new`) and answers 201. It does not use Klaviyo and does not subscribe the person to any list. A worker subscriber emails a staff notice to `AMBASSADOR_NOTIFY_EMAIL` (default `hello@guiruimatcha.com`, reply-to the applicant); the record is also in Admin → Ambassadors → Applications (`GET /admin/ambassador-applications?status=new`). Set the status to `invited` or `declined` with `POST /admin/ambassador-applications/:id`.

### Ambassador admin API

All routes need an admin session or bearer token. Money is in major units (12.75 is US$12.75), times are UTC. The admin page is built on these.

- `POST /admin/ambassadors` with `{ name, email, country: "US" | "CA", code, payout_email?, notes? }` creates the code and the ambassador. The code is upper-cased; a duplicate (another ambassador, or any existing promotion such as `MATCHA20`) or a missing campaign is a 400 with a message. Answers 201 `{ ambassador }`.
- `GET /admin/ambassadors?status=active|ended&limit&offset` lists them as `{ ambassadors, count, limit, offset }`, each with `code`, `promotion_status` (`active`, `inactive`, `draft` or null) and `payout_to` (the payout email, else the ambassador's email).
- `POST /admin/ambassadors/:id` with any of `{ notes, payout_email, status }` (null clears notes or payout email). `status: "ended"` also sets the promotion inactive so the code stops working. `status: "active"` turns it back on.
- `GET /admin/ambassador-applications?status=new|invited|declined` and `POST /admin/ambassador-applications/:id` with `{ status }`.
- `POST /admin/ambassadors/:id/payouts` with `{ period: "YYYY-MM", amount, currency_code: "usd" | "cad", reference? }` records a payout you made. Record it after you pay, so the balance rolls over correctly.

### Monthly report

Run it in the first days of the month for the month just ended, for example `GET /admin/ambassadors/report?period=2026-11` (or `report.csv?period=2026-11` for a spreadsheet). `?as_of=YYYY-MM-DD` counts up to the end of that day instead, and with neither it uses today.

- An order counts when it used the ambassador's code (on its line-item adjustments), was placed on a retail channel, is not cancelled, and its email is not the ambassador's own. It becomes eligible when its 30-day return window has closed, measured from delivery.
- Delivery is the fulfillment's `delivered_at`. The team has to use "Mark as delivered" on the fulfillment in Medusa Admin, because no carrier feed sets it. If a fulfillment was shipped but never marked delivered, shipped date plus 10 days stands in (the row says `estimated_from_shipped_at`). An order with no shipped fulfillment is listed as pending (`not_shipped`) and earns nothing yet.
- Net is the product subtotal after the discount, without shipping or tax, minus returned units and refunds on the order's payments. Commission is 15% of net, rounded to the cent per order.
- Each ambassador gets one block per currency: eligible orders, commission that became eligible in the period, lifetime commission, total paid, balance, and whether the balance meets the minimum (US$25, C$35). Pending orders (code used, window still open or not shipped) are listed apart and are not in the balance. US ambassadors are paid by PayPal, Canadian ones by Interac e-Transfer, to `payout_to`.
- Pay each ambassador whose `meets_threshold` is true the `payout_due` amount, then record it with `POST /admin/ambassadors/:id/payouts`. Balances under the minimum are left alone and roll over. Payouts recorded for a later period do not change an earlier report.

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
| Delivered Order | backend, `delivery.created` | Delivered email. Fires when staff or the hourly Chit Chats check mark a fulfillment delivered |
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

Partnership inquiries (`POST /store/partnership-inquiry`) are not Klaviyo events. They are stored in Medusa and appear in Admin → Partnerships. A worker subscriber then emails a staff notice to `PARTNERSHIP_NOTIFY_EMAIL` (default `hello@guiruimatcha.com`) with reply-to set to the inquirer; a mail failure is retried and never loses the stored inquiry. The optional newsletter checkbox only starts the listmonk double opt-in and is not stored with the inquiry.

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
