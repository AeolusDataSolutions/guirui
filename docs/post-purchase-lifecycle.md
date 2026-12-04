# Post-purchase lifecycle

> For the launch email configuration and delivery checks, see the [Medusa, Stalwart, and listmonk runbook](runbooks/email-delivery.md). The Klaviyo recipes below document the earlier design.

Everything a customer receives after checkout: the timeline, every event the
backend sends to Klaviyo, and each Klaviyo flow with its filters and copy.
Written from the code in `apps/backend` and `apps/storefront`. Where an
earlier plan differed from the code, the code is documented here.

Related: [returns-policy.md](./returns-policy.md) (the internal runbook),
[review-moderation.md](./review-moderation.md) (how reviews are published),
[brand-claims.md](./brand-claims.md) (every email must pass it),
[selling-playbook.md](./selling-playbook.md) (offers and the existing flows).

## 1. Timeline

`T` is the shipment date (the `ShippedAt` of the fulfillment).

| When | What the customer gets | Type | Triggered by |
| --- | --- | --- | --- |
| Order placed | Confirmation: items, totals, shipping address, return summary, brew guide link, help link, Flight credit code if a Flight was bought | Transactional | `order.placed` (Placed Order) |
| Order canceled | Cancellation and refund note | Transactional | `order.canceled` (Canceled Order) |
| Shipped | Tracking link, delivery estimate, storage tips | Transactional | `shipment.created` (Shipped Order) |
| Delivered (when marked) | No email at launch. The metric is sent for reporting and future flows | n/a | `delivery.created` (Delivered Order) |
| T+4 | "It's arrived: your first bowl." Brew guide by grade, storage, "something wrong?" link. Skipped if they asked for help | Lifecycle | Shipped Order, 4-day delay |
| T+14 (T+7 for a Flight) | Feedback and review request: one 1-5 star button per product. Every rating lands on the same public review form | Lifecycle | Shipped Order, 14-day delay (7 for a Flight) |
| T+21 | Review reminder, only if no review has been submitted | Lifecycle | Shipped Order, 21-day delay |
| Review submitted, rating 3 or less | Personal follow-up from hello@ within 1 business day, plus an internal alert | Internal and human | Submitted Review where `IsLowRating` is true |
| Review approved | Thank-you with a link to the review on the product page | Lifecycle | Review Published |
| T+21 (tin), T+50 (pouch) | Replenishment | Marketing | Shipped Order, filtered on `HasTin` or `HasPouch` |
| T+30 | One step up the matcha ladder | Marketing | Shipped Order, 30-day delay |
| T+90 with no new order | Win-back | Marketing | Shipped Order, 90-day delay |
| Help request received | Receipt and what happens next | Transactional | Requested Order Help |
| Return requested, received, refunded | Instructions, receipt, refund confirmation | Transactional | Return Requested, Return Received, Refunded Order |
| Exchange created or claim created (reship) | What is coming and when | Transactional | Exchange Created, Claim Created |
| Password reset | Reset link | Transactional | Requested Password Reset |

Rules that apply to the whole cycle:

- **Transactional flows** are marked transactional in Klaviyo. Klaviyo must
  approve that marking, so request it before launch.
- **Lifecycle and feedback emails** (arrived, review request and reminder,
  review thank-you) rely on CASL implied consent from a purchase, which lasts
  two years from the purchase date. Every one of them carries an unsubscribe link.
- **Marketing flows** (replenishment, step up, win-back) only go to profiles
  with email marketing consent set to subscribed.
- **Smart Sending stays on** for every lifecycle and marketing flow in this document,
  so the review request and a replenishment email never land in the same week for one
  customer. Transactional flows are not subject to Smart Sending.
- **Policy lines** in every email come from `apps/storefront/src/lib/policies.ts`.
  Copy that is not in that file must pass [brand-claims.md](./brand-claims.md).

### Review requests go to every buyer

The review request is sent to every customer whose order shipped. Nothing
routes a customer away from the public form based on how they feel about the
product: a customer who asked for help, or who rated a product low, gets the
same link as everyone else. This follows the FTC consumer review rule
(16 CFR 465) and the endorsement guides; see
[review-moderation.md](./review-moderation.md). The only filter on the review
flows is `has not Submitted Review since starting this flow`, and it applies
only to the T+21 reminder.

## 2. Links in emails

- Review and help links are opaque tokens. Each token is an AES-256-GCM
  encryption of a short payload (order, product or none, a hash of the email,
  expiry). The order id and the email never appear in a URL.
- Tokens are signed with `ORDER_LINK_SECRET`. Set it separately for staging and
  production. Rotating it invalidates every link already emailed.
- A review link opens only the review form for that product. A help link opens
  the guest order page. The help endpoints reject review tokens, and the review
  endpoint rejects help tokens.
- Links expire after 180 days (`ORDER_LINK_TTL_DAYS`).
- If `ORDER_LINK_SECRET` is missing or shorter than 32 characters, the
  `HelpURL` and `ReviewURL` properties are left out and a warning is logged. The
  event still sends.
- The password reset email uses `${STOREFRONT_URL}/<cc>/reset-password?token=<token>`.
  The email address is not in the URL; the page reads it from the token.

## 3. Klaviyo metrics

All events go through `dispatchKlaviyoEvent` (`apps/backend/src/utils/klaviyo.ts`).
With `KLAVIYO_API_KEY` set, the event is sent. Without it, each event is logged
at debug level as `[Klaviyo] KLAVIYO_API_KEY unset; would send <metric>: <json>`,
with email addresses replaced by a hash and signed links and free text
(`Body`, `PrivateFeedback`, `Note`) redacted. That log line is how to check a
payload locally.

"Common order properties" means the set below, sent on every order-scoped event:

| Property | Type | Example |
| --- | --- | --- |
| `OrderId` | string | `order_01JD3K8Z0P7WQ4R2M1X9VNB5TY` |
| `OrderNumber` | number | `1042` |
| `Currency` | string | `usd` |
| `CountryCode` | string | `us` |
| `HelpURL` | string | `https://store.guiruimatcha.com/us/order/help/<token>` |

Line item shapes:

- **Order line** (Placed Order, Canceled Order, Ordered Product): `ProductID`
  `prod_01JD...`, `VariantID` `variant_01JD...`, `SKU` `GR-M03-T30`, `ItemName`
  `03 Grove`, `VariantName` `30g Tin`, `Quantity` `1`, `ItemPrice` `24` (number),
  `ProductURL` `https://store.guiruimatcha.com/us/products/03-grove`,
  `ImageURL` `https://media.guiruimatcha.com/...webp`.
- **Shipment item** (Shipped Order, Delivered Order): `ProductID`, `ItemName`,
  `VariantName`, `SKU`, `Quantity`, `ImageURL`, `ProductURL`, and `ReviewURL`
  (a signed review link, one per distinct product), and `BrewGuideURL` (the
  brewing guide for that item's grade, such as `.../us/brew/usucha`, or the
  `/brew` hub for items with no single guide, like teaware or the Flight). Shipment items do not carry
  `VariantID` or `ItemPrice`.

| Klaviyo metric | Medusa event | `uniqueId` | Properties (type, example) |
| --- | --- | --- | --- |
| Placed Order | `order.placed` | `<order id>` | Common order properties; `Items` (array of order lines); `ItemNames` (array of strings, `["03 Grove"]`); `SKUs` (array of strings, `["GR-M03-T30"]`); `ItemCount` (number, `2`); `TotalValue` (number, `58`); `Subtotal` (number, `54`); `ShippingTotal` (number, `4`); `TaxTotal` (number, `0`); `DiscountTotal` (number, `0`); `ShippingAddress` (object: `FirstName`, `LastName`, `Address1`, `Address2`, `City`, `Province`, `PostalCode`, `CountryCode`, strings); `IsFirstOrder` (boolean, `true`); `FlightCreditCode` (string, `FLIGHT-3F9A0C1B`, only when a Flight was bought); `ReturnsPolicyURL` (string, `.../us/policies/returns`); `BrewGuideURL` (string, `.../us/brew`). Event `value` is the order total. |
| Ordered Product | `order.placed` | `<order id>-<line index>` | `OrderId` (string) plus the order line fields above. One event per line. Event `value` is unit price times quantity. Reporting only; no flow uses it after this change. |
| Canceled Order | `order.canceled` | `canceled-<order id>` | Common order properties; `Items`; `ItemNames`; `ItemCount` (number); `CanceledAt` (ISO time string, `2026-11-08T15:02:11.000Z`). |
| Shipped Order | `shipment.created` | `shipped-<fulfillment id>` | Common order properties; `FulfillmentId` (string, `ful_01JD...`); `ShippedAt` (ISO time); `Tracking` (array of `{ Number, URL }`, `Number` string, `URL` string or absent); `TrackingNumber` (string, first label); `TrackingURL` (string, first label); `EstimatedDeliveryFrom` (`YYYY-MM-DD`, `2026-11-12`); `EstimatedDeliveryTo` (`YYYY-MM-DD`, `2026-11-16`); `Items` (array of shipment items); `BrewGuideURL` (string, `.../us/brew/usucha`, the guide for the first item that has one, else `.../us/brew`); `IsFlight` (boolean); `HasTin` (boolean, any SKU ending `-T30`); `HasPouch` (boolean, any SKU ending `-P100`); `ReviewDelayDays` (number, `14`, or `7` when `IsFlight`). |
| Delivered Order | `delivery.created` | `delivered-<fulfillment id>` | Common order properties; `FulfillmentId`; `DeliveredAt` (ISO time); `Items`; `BrewGuideURL` (string, `.../us/brew/usucha`, same rule as Shipped Order); `IsFlight`; `HasTin`; `HasPouch`. Sent when a fulfillment is marked delivered in Medusa. No carrier feed marks deliveries yet. |
| Return Requested | `order.return_requested` | `return-requested-<return id>` | Common order properties; `ReturnId` (string, `ret_01JD...`); `ReturnRequestedAt` (ISO time); `ReturnItems` (array of `{ ItemName, SKU, Quantity (number), Reason (string, reason label) }`). |
| Return Received | `order.return_received` | `return-received-<return id>` | Common order properties; `ReturnId`; `ReceivedAt` (ISO time); `ReturnItems` (same shape). |
| Refunded Order | `payment.refunded` | `refunded-<refund id>` | Common order properties; `RefundId` (string, `refund_01JD...`); `RefundAmount` (number, `24`); `RefundedAt` (ISO time). Event `value` is the refund amount. One event per refund. |
| Exchange Created | `order.exchange_created` | `exchange-<exchange id>` | Common order properties; `ExchangeId` (string, `exc_01JD...`); `ExchangeItems` (array of `{ ItemName, SKU, Quantity (number) }`). |
| Claim Created | `order.claim_created` | `claim-<claim id>` | Common order properties; `ClaimId` (string, `claim_01JD...`); `ClaimType` (string, `refund` or `replace`); `ClaimItems` (array of `{ ItemName, SKU, Quantity (number), Reason (string) }`). |
| Earned Flight Credit | `order.placed` (flight-credit subscriber) | `flight-credit-<order id>` | `Code` (string, `FLIGHT-3F9A0C1B`); `Amount` (number, `58`); `Currency` (string, `usd`); `OrderId` (string). Profile is email only. Sent only when the order has a Flight. |
| Requested Order Help | `order_help_request.created` | `order-help-<help request id>` | Common order properties; `Reference` (string, `ohr_01JD...`); `Reason` (string: `damaged`, `wrong_item`, `lost` or `other`); `Note` (string, free text); `ItemNames` (array of strings); `PhotoCount` (number, `2`). |
| Submitted Review | `product_review.submitted` | `review-submitted-<review id>` | `ReviewId` (string, `prev_01JD...`); `ProductID` (string); `ProductName` (string, `03 Grove`); `Rating` (number, `2`); `Title` (string or absent); `Body` (string or absent); `HasPrivateFeedback` (boolean); `PrivateFeedback` (string or absent); `VerifiedPurchase` (boolean, `true`); `OrderId` (string); `OrderNumber` (number, `1042`); `AdminURL` (string, `https://api.guiruimatcha.com/app/reviews`); `IsLowRating` (boolean, `true` when rating is 3 or less). Profile email is the reviewer's order email. |
| Review Published | `product_review.published` | `review-published-<review id>` | `ReviewId`; `ProductID`; `ProductName`; `Rating` (number); `ReviewURL` (string, `.../us/products/03-grove#reviews`). Sent once, on first approval. |
| Requested Password Reset | `auth.password_reset` | `password-reset-<first 16 hex of sha256(token)>` | `ResetURL` (string, `.../us/reset-password?token=...`); `CountryCode` (string); `ExpiresInMinutes` (number, `15`). Customer resets only. Profile email only. |
| Created Account | `customer.created` | `<customer id>` | `CustomerId` (string, `cus_01JD...`). Profile carries name and phone. |
| Submitted Cafe Inquiry | route `POST /store/cafe-inquiry` (not an event bus event) | none | `business_name`, `city`, `country` (`US`, `CA` or `Other`), `monthly_volume`, `grades_of_interest` (array of strings), `message` (string or absent), `Source` (string, `Cafe inquiry`). Not order-scoped. |

Partnership inquiries (`POST /store/partnership-inquiry`) are not Klaviyo events. They are stored in Medusa and appear in Admin → Partnerships. A worker subscriber then emails a staff notice to `PARTNERSHIP_NOTIFY_EMAIL` (default `hello@guiruimatcha.com`) with reply-to set to the inquirer; a mail failure is retried and never loses the stored inquiry. The optional newsletter checkbox only starts the listmonk double opt-in and is not stored with the inquiry.

Profile properties set on the Klaviyo profile at checkout and account creation
(`medusa_customer_id`, quiz answers) are not events and are not listed here.

## 4. Flows

Filter wording below is what to type or select in Klaviyo. Klaviyo's labels
change between releases; check them against the flow editor when building.
Smart Sending is on for every lifecycle and marketing flow; it does not apply to transactional flows.

### 4.1 Order confirmation (transactional)

- **Trigger:** Placed Order.
- **Delay:** none.
- **Filters:** none.
- **Transactional:** yes. Smart Sending does not apply.
- **Content outline:** thank-you line; items with images; totals; shipping address; what happens next (packing in 1 to 2 business days, tracking when it ships); returns summary; Flight credit block if `FlightCreditCode` is present; brew guide and help links.
- **Subject:** `Your order {{ event.OrderNumber }} is confirmed`
- **Preview:** `Packed within 1 to 2 business days. Tracking follows by email.`
- **Body:**

  > Thank you, {{ event.ShippingAddress.FirstName }}.
  >
  > Order {{ event.OrderNumber }} is confirmed. We pack every order within 1 to 2 business days, and you will get a tracking link by email as soon as it ships.
  >
  > {% for item in event.Items %}
  > {{ item.Quantity }} × {{ item.ItemName }}, {{ item.VariantName }}
  > {% endfor %}
  >
  > Subtotal {{ event.Subtotal }}. Shipping {{ event.ShippingTotal }}. Total {{ event.TotalValue }} {{ event.Currency }}.
  >
  > Shipping to {{ event.ShippingAddress.Address1 }}, {{ event.ShippingAddress.City }}.
  >
  > {% if event.FlightCreditCode %}
  > You bought the Fanjingshan Flight, so your next order carries a single-use credit for what you paid. Code: {{ event.FlightCreditCode }}.
  > {% endif %}
  >
  > Damaged, wrong or lost? We reship or refund, no return needed. Unopened items can be returned within 30 days. Opened tea can't be returned.
  >
  > Brewing guide: {{ event.BrewGuideURL }}
  > Something to check? Get help with this order: {{ event.HelpURL }}

- **CTA:** "View your order" (order page on the storefront; the account page or the guest order link, whichever the flow's configuration uses). Use `HelpURL` as the secondary link.
- **Policy sources:** `returnsPolicy.summary`, `shippingPolicy.processing`, `shippingPolicy.tracking`, `returnsPolicy.openedNotReturnable`.

### 4.2 Order canceled (transactional)

- **Trigger:** Canceled Order. **Delay:** none. **Filters:** none.
- **Transactional:** yes.
- **Content outline:** confirm the cancellation; refund amount follows in its own email from the refund flow; the policy line for cancellation.
- **Subject:** `Order {{ event.OrderNumber }} is cancelled`
- **Preview:** `Your refund is on its way. Nothing else to do.`
- **Body:**

  > Order {{ event.OrderNumber }} has been cancelled before it shipped, so nothing was sent to you.
  >
  > You will get a separate email when your refund is issued. Your bank then takes 5 to 10 business days to show it.
  >
  > Cancelling before shipment is always a full refund. If you did not ask for this, reply to this email or write to hello@guiruimatcha.com with your order number.
  >
  > Reply within 1 business day: we are available Monday to Friday, US Pacific time.

- **CTA:** none (text only). **Policy source:** `returnsPolicy.cases` entry `cancel`, `supportPromise.responseTime`.

### 4.3 Shipped (transactional)

- **Trigger:** Shipped Order. **Delay:** none. **Filters:** none.
- **Transactional:** yes.
- **Content outline:** tracking link and number; delivery estimate; items; storage tips; help link.
- **Subject:** `Your matcha is on its way`
- **Preview:** `Estimated arrival {{ event.EstimatedDeliveryFrom }} to {{ event.EstimatedDeliveryTo }}.`
- **Body:**

  > Your order {{ event.OrderNumber }} shipped on {{ event.ShippedAt }}.
  >
  > {% for item in event.Items %}
  > {{ item.Quantity }} × {{ item.ItemName }}
  > {% endfor %}
  >
  > Tracking: {{ event.TrackingNumber }}
  > Estimated arrival: {{ event.EstimatedDeliveryFrom }} to {{ event.EstimatedDeliveryTo }}
  >
  > Keep it cool and dark once it arrives.
  >
  > Keep it sealed in a cool, dry, dark place and use it within about six weeks of opening. Let a refrigerated tin come to room temperature before opening it.
  >
  > Something wrong when it arrives? Get help with this order: {{ event.HelpURL }}

- **CTA:** "Track your parcel" → `{{ event.TrackingURL }}`. If the TrackingURL is absent, use the help link as the CTA.
- **Note:** `ShippedAt` renders as an ISO time; format it in the template, or change the wording to omit the time.
- **Policy sources:** `shippingPolicy.ambient`, `shippingPolicy.tracking`.

### 4.4 Arrived: your first bowl (lifecycle)

- **Trigger:** Shipped Order.
- **Delay:** 4 days after the trigger.
- **Filters:** `has not Requested Order Help since starting this flow` (a customer
  who already asked for help gets the help receipt, not a brewing email).
- **Transactional:** no. **Lifecycle:** CASL implied consent, unsubscribe link required.
- **Content outline:** brew guide for their grade (`event.BrewGuideURL`, and `item.BrewGuideURL` for each item in the `Items` loop); storage; "something wrong?" link.
- **Subject:** `It's arrived: your first bowl`
- **Preview:** `A simple way to brew {{ event.Items.0.ItemName }}, and what to do if it is not right.`
- **Body:**

  > Your matcha has had a few days to settle in. Here is a simple way to start.
  >
  > Whisk {{ event.Items.0.ItemName }} the way the brewing guide shows for your grade. Adjust from there.
  >
  > Brewing guide: {{ event.BrewGuideURL }}
  >
  > Not what you expected? Tell us. We reply personally with brewing help.
  >
  > [Unsubscribe]

- **CTA:** "Read the brewing guide" → `{{ event.BrewGuideURL }}`, the guide for the grade they bought. Secondary link: `HelpURL`.
- **Brand check:** no health or wellness claims. "It's arrived" and brewing steps only. Pass brand-claims.md.
- **Brewing steps:** this email must only point to the brew page. Do not put brewing amounts in the email unless the brew page states them.

### 4.5 Review request (lifecycle), two branches

- **Trigger:** Shipped Order.
- **Delay:** 14 days. A Flight branch waits 7 days. Build it as a conditional split
  on `IsFlight` (true goes to the 7-day branch, false to the 14-day branch).
  `ReviewDelayDays` carries the same value for reporting.
- **Filters:** none. Every buyer of a shipped order gets the request. Do not add a
  filter on Requested Order Help or on previous ratings.
- **Transactional:** no. **Lifecycle:** CASL implied consent, unsubscribe link required.
- **Content outline:** one star-button row per product in `Items`; each button is the
  product's `ReviewURL` with `?rating=n` appended; short line explaining that every
  genuine review is published, whatever the rating.
- **Subject:** `How is {{ event.Items.0.ItemName }}?`
- **Preview:** `One tap to rate it. Every honest review is published, whatever the rating.`
- **Body:**

  > Your order {{ event.OrderNumber }} has been in your kitchen for a little while.
  >
  > How is it? Tap a rating and tell us what you think. Every genuine review is published on the product page, whatever the rating, so the ones that did not go as hoped count too.
  >
  > {% for item in event.Items %}
  > {{ item.ItemName }}: [1] [2] [3] [4] [5]
  > {% endfor %}
  >
  > [Unsubscribe]

- **CTA:** the star buttons. Each button is the item's `ReviewURL` with `?rating=n`
  appended for n from 1 to 5. `ReviewURL` has no query string, so the suffix is
  always `?rating=n`. Build one button per rating per item in the template.
- **Note:** the review link opens `/review/<token>`, which prefills the rating from
  `?rating=` and accepts 1 to 5 only. There is no gating by rating anywhere in the
  flow or in the form.

### 4.6 Review reminder (lifecycle)

- **Trigger:** Shipped Order.
- **Delay:** 21 days.
- **Filters:** `has not Submitted Review since starting this flow`.
- **Transactional:** no. **Lifecycle:** CASL implied consent, unsubscribe link required.
- **Content outline:** short reminder; same star-button row as 4.5.
- **Subject:** `Still time to tell us about {{ event.Items.0.ItemName }}`
- **Preview:** `It takes a minute. Every genuine review is published.`
- **Body:**

  > A few weeks ago your order {{ event.OrderNumber }} arrived. If you have had a few cups, we would like to hear how it went.
  >
  > {% for item in event.Items %}
  > {{ item.ItemName }}: [1] [2] [3] [4] [5]
  > {% endfor %}
  >
  > [Unsubscribe]

- **CTA:** the star buttons, as in 4.5.

### 4.7 Review submitted, rating 3 or less (internal)

- **Trigger:** Submitted Review.
- **Filters:** `IsLowRating` is true.
- **Delay:** none.
- **Transactional:** not applicable. This flow sends to the internal recipient
  only, never to the customer.
- **Recipient:** hello@ (internal).
- **Content:** subject `Low rating: {{ event.ProductName }} ({{ event.Rating }} of 5)`; body lists `ReviewId`, `OrderNumber`, the rating, title, body and `PrivateFeedback` (staff only), with `AdminURL`.
- **Subject:** `Low rating: {{ event.ProductName }} ({{ event.Rating }} of 5)`
- **Body:**

  > Review {{ event.ReviewId }} on {{ event.ProductName }}, order {{ event.OrderNumber }}, rated {{ event.Rating }} of 5.
  >
  > Title: {{ event.Title }}
  > Review: {{ event.Body }}
  > Private feedback (staff only): {{ event.PrivateFeedback }}
  >
  > Reply within 1 business day with brewing help. No refund for opened tea.
  > Moderate here: {{ event.AdminURL }}

- **Human follow-up:** a personal email from hello@ within 1 business day, written
  by a person, not a template. Brewing help first; the opened-tea policy line from
  `returnsPolicy.lowRating` if it comes up. Do not publish, reject or edit the review
  on the basis of the rating. Moderation follows [review-moderation.md](./review-moderation.md).
- **Template for the personal reply:**

  > Hi {{ first name from the order }},
  >
  > Thank you for telling us about {{ product }}. Not loving a grade is useful to know. [One or two specific brewing suggestions for that grade, from the brew page.]
  >
  > If you want to try a different grade, the Fanjingshan Flight lets you taste six before you commit to a tin. We can't refund opened tea, but we are glad to help you find what suits you.
  >
  > Reply to this email any time.

### 4.8 Review published, thank-you (lifecycle)

- **Trigger:** Review Published.
- **Delay:** none.
- **Filters:** none.
- **Transactional:** no. **Lifecycle:** CASL implied consent, unsubscribe link required.
- **Content outline:** thanks; link to the review; one line on how to add a photo or a note later (not supported at launch; omit if not true).
- **Subject:** `Thank you for your review of {{ event.ProductName }}`
- **Preview:** `It is live on the product page now.`
- **Body:**

  > Your review of {{ event.ProductName }} is now live on the product page. Thank you for taking the time.
  >
  > See it here: {{ event.ReviewURL }}
  >
  > [Unsubscribe]

- **CTA:** "See your review" → `ReviewURL`.

### 4.9 Replenishment, tin (marketing)

- **Trigger:** Shipped Order.
- **Delay:** 21 days.
- **Filters:** `HasTin is true`; `has not Placed Order since starting this flow`;
  email marketing consent is subscribed.
- **Transactional:** no. **Marketing:** requires consent.
- **Content outline:** refill reminder for the tin in the order; the Tin + Refill
  offer (tin plus 100 g pouch, 10% off, see selling-playbook.md); link to the product.
- **Subject:** `Time for a refill of {{ event.Items.0.ItemName }}?`
- **Preview:** `Your tin should be about due. The pouch is the same grade for less.`
- **Body:**

  > By now your tin of {{ event.Items.0.ItemName }} should be close to finished.
  >
  > If you want the same grade again, the 100 g pouch refills your tin. The Tin + Refill offer on the product page saves 10% against buying them separately.
  >
  > [Shop {{ event.Items.0.ItemName }}]
  >
  > [Unsubscribe]

- **CTA:** "Shop {grade}" → the grade's product URL (from `ProductURL` in `Items`).

### 4.10 Replenishment, pouch (marketing)

- **Trigger:** Shipped Order.
- **Delay:** 50 days.
- **Filters:** `HasPouch is true`; `has not Placed Order since starting this flow`; marketing consent subscribed.
- **Transactional:** no. **Marketing:** requires consent.
- **Content outline:** pouch refill suggestion for the grade in the order; tin on a second look.
- **Subject:** `Running low on {{ event.Items.0.ItemName }}?`
- **Preview:** `The 100 g pouch is the refill.`
- **Body:**

  > If your pouch of {{ event.Items.0.ItemName }} is getting low, the 100 g pouch is the refill for your grade.
  >
  > [Shop {{ event.Items.0.ItemName }}]
  >
  > [Unsubscribe]

- **CTA:** "Shop {grade}" → the grade's product URL.

### 4.11 One step up (marketing)

- **Trigger:** Shipped Order.
- **Delay:** 30 days.
- **Filters:** `has not Placed Order since starting this flow`; marketing consent subscribed; `Items` contains a matcha grade 01 to 04 (a conditional split on the item's grade, one branch per step: 01 to 02, 02 to 03, 03 to 04, 04 to 05).
- **Excluded:** 05 Summit (top of the ladder), 06 Ember (hojicha, not on the ladder), the Flight, the Whisk & Bowl Set and the kits.
- **Transactional:** no. **Marketing:** requires consent.
- **Content outline:** the next grade up, with its subtitle (for example "Premium latte & first bowl" for 02) and a link to the product.
- **Subject:** `The next step up from {{ event.Items.0.ItemName }}`
- **Preview:** `If you have enjoyed this grade, the next one up is worth a look.`
- **Body:**

  > If {{ event.Items.0.ItemName }} has become part of your routine, the next grade up on the ladder is the natural step.
  >
  > [Shop {next grade}]
  >
  > Each grade climbs the mountain, from the latte grade to the reserve.
  >
  > [Unsubscribe]

- **CTA:** "Shop {next grade}" → that grade's product URL.
- **Brand check:** taste and origin only. No "more health" or "more antioxidants" lines.

### 4.12 Win-back (marketing)

- **Trigger:** Shipped Order.
- **Delay:** 90 days.
- **Filters:** `has not Placed Order since starting this flow`; marketing consent subscribed.
- **Transactional:** no. **Marketing:** requires consent.
- **Content outline:** short "we miss you" note; the grade they had; a single link.
- **Subject:** `Your {{ event.Items.0.ItemName }} is still here`
- **Preview:** `Whenever you want the next bowl.`
- **Body:**

  > It has been a while since your order {{ event.OrderNumber }}. Whenever you want the next bowl, {{ event.Items.0.ItemName }} is still available.
  >
  > [Shop the range]
  >
  > [Unsubscribe]

- **CTA:** "Shop the range" → the storefront home page.

### 4.13 Help request received (transactional)

- **Trigger:** Requested Order Help.
- **Delay:** none. **Filters:** none.
- **Transactional:** yes.
- **Content outline:** receipt with `Reference`; items named; what happens next: we reply within 1 business day; the policy line for the reason (reship or refund for damaged, wrong or lost; the returns runbook sets the actual remedy).
- **Subject:** `We have your request for order {{ event.OrderNumber }}`
- **Preview:** `Reference {{ event.Reference }}. We reply within 1 business day.`
- **Body:**

  > Thank you for telling us. We have your request about {{ event.ItemNames }} on order {{ event.OrderNumber }}, with {{ event.PhotoCount }} photo(s).
  >
  > Reference: {{ event.Reference }}
  >
  > We reply within 1 business day. Damaged, wrong or lost? We reship or refund, shipping included. You don't need to send anything back.
  >
  > Reply to this email or write to hello@guiruimatcha.com with the reference.

- **Note:** the note text stays in Klaviyo's event data and is not repeated in the email.
- **Policy source:** `supportPromise.responseTime`, `returnsPolicy.cases[0].remedy`.

### 4.14 Return requested (transactional)

- **Trigger:** Return Requested. **Delay:** none. **Filters:** none. **Transactional:** yes.
- **Content outline:** what was returned; return postage paid by the customer; the return address (see open input in returns-policy.md); the refund timing line.
- **Subject:** `Your return for order {{ event.OrderNumber }}`
- **Preview:** `Send it back with tracking. We refund within 3 business days of receipt.`
- **Body:**

  > We have your return for order {{ event.OrderNumber }}.
  >
  > {% for item in event.ReturnItems %}
  > {{ item.Quantity }} × {{ item.ItemName }}
  > {% endfor %}
  >
  > Please send the parcel back with tracking. Return postage is paid by you. Keep the receipt for the postage.
  >
  > Return address: [RETURN ADDRESS, pending]
  >
  > We refund within 3 business days of receiving your return. Your bank then takes 5 to 10 business days to show it on your card.

- **Policy sources:** `returnsPolicy.refundTiming`, `returnsPolicy.cases[1].remedy`.

### 4.15 Return received (transactional)

- **Trigger:** Return Received. **Delay:** none. **Filters:** none. **Transactional:** yes.
- **Content outline:** we have it; refund coming within 3 business days.
- **Subject:** `We received your return`
- **Preview:** `Your refund follows within 3 business days.`
- **Body:**

  > We have received your return for order {{ event.OrderNumber }} on {{ event.ReceivedAt }}.
  >
  > Your refund is issued within 3 business days. Your bank then takes 5 to 10 business days to show it on your card.

### 4.16 Refunded (transactional)

- **Trigger:** Refunded Order. **Delay:** none. **Filters:** none. **Transactional:** yes.
- **Content outline:** amount and date; bank timing.
- **Subject:** `Your refund for order {{ event.OrderNumber }}`
- **Preview:** `{{ event.RefundAmount }} {{ event.Currency }} is on its way to your card.`
- **Body:**

  > We have issued a refund of {{ event.RefundAmount }} {{ event.Currency }} for order {{ event.OrderNumber }} on {{ event.RefundedAt }}.
  >
  > Your bank then takes 5 to 10 business days to show it on your card.
  >
  > Questions? Write to hello@guiruimatcha.com with your order number. We reply within 1 business day.

- **Note:** a partial refund (a bundle with some parts returned) sends one event per refund.

### 4.17 Exchange or reship (transactional)

- **Trigger:** Exchange Created, and Claim Created (for a reship). **Delay:** none. **Filters:** none. **Transactional:** yes.
- **Content outline:** what is coming and what happens to the item that was wrong; tracking follows as a Shipped email.
- **Subject:** `We're sending the right order for {{ event.OrderNumber }}`
- **Preview:** `Your replacement is on its way. Tracking follows.`
- **Body:**

  > We are sending you a replacement for order {{ event.OrderNumber }}.
  >
  > {% for item in event.ExchangeItems %}
  > {{ item.Quantity }} × {{ item.ItemName }}
  > {% endfor %}
  >
  > You don't need to send anything back. Tracking follows by email as soon as it ships.

- **Claim variant:** the same flow handles both claim types, branched on `ClaimType`: `replace` (a reship) uses the replacement copy above with `ClaimItems`; `refund` uses the refund email in 4.16 and needs no separate flow.
- **Note:** the plan's transactional list did not include the claim flow; it is included here because `Claim Created` is sent and a reship needs a receipt.

### 4.18 Password reset (transactional)

- **Trigger:** Requested Password Reset. **Delay:** none. **Filters:** none. **Transactional:** yes.
- **Content outline:** reset button; expiry; "if you did not ask, ignore this email."
- **Subject:** `Reset your password`
- **Preview:** `This link works for 15 minutes.`
- **Body:**

  > Someone asked to reset the password for your account. If that was you, use the button below. The link works for {{ event.ExpiresInMinutes }} minutes.
  >
  > [Reset password]
  >
  > If you did not ask for this, ignore this email. Your password stays the same.

- **CTA:** "Reset password" → `{{ event.ResetURL }}`.

## 5. Notes for launch

- **Klaviyo approval.** Ask Klaviyo to approve the transactional marking for the
  nine transactional flows in sections 4.1 to 4.3 and 4.13 to 4.18 early. Expect a review cycle.
- **Consent.** Confirm where marketing consent is captured at checkout before
  turning on replenishment, step up and win-back. Lifecycle flows do not need it.
- **Lawyer's pass.** Privacy and terms are still to be reviewed before production.
- **Kits count as tins and pouches.** Kit SKUs (`GR-KIT-RS-…`, `GR-KIT-TR-…`)
  don't end in `-T30`/`-P100`, so they are matched by kit: Ritual Starter sets
  `HasTin`, Tin + Refill sets `HasTin` and `HasPouch`. Kit buyers get the same
  replenishment as tin and pouch buyers.
- **Delivered Order.** Only fires when a fulfillment is marked delivered by hand.
  Add a carrier integration for real delivered events; until then the review
  request is timed from shipment, not from delivery.
- **Delivery windows** are business-day estimates (US 3 to 5, other countries 5 to 8,
  Monday to Friday). Holidays are not excluded.
