# Returns runbook

Internal. How staff apply [the returns policy](https://guiruimatcha.com/us/policies/returns)
in Medusa Admin. The customer-facing wording lives in
`apps/storefront/src/lib/policies.ts`. If a rule here and that file disagree,
the file is the promise and this page is wrong: fix this page.

Related: [post-purchase-lifecycle.md](./post-purchase-lifecycle.md) (the emails
each step triggers), [review-moderation.md](./review-moderation.md) (low ratings).

## 1. The policy in one table

| Case | Remedy | Customer does | Window | Source of the window |
| --- | --- | --- | --- | --- |
| Damaged, leaking, wrong item, lost in transit | Reship, or refund in full including shipping. No return needed. | "Report a problem" with a photo and the order number | 14 days from delivery; lost: 14 days after the expected delivery date | `returnsPolicy.problemWindowDays` |
| Unopened sealed tea, or an unused Whisk & Bowl Set in its original packaging | Refund to the original payment method, minus the original shipping. Customer pays return postage. | "Start a return" | 30 days from delivery | `returnsPolicy.returnWindowDays` |
| Opened tin or pouch (including "not to taste") | No return, no refund. | Nothing | n/a | `returnsPolicy.cases` key `opened` |
| The Fanjingshan Flight | Covered for damage, wrong items and lost parcels, as above. Opened pouches are not returnable. | "Report a problem" | 14 days from delivery | `returnsPolicy.cases` key `flight` |
| Bundles and kits | Unopened components refunded pro rata (see section 5). | "Start a return" | 30 days | `returnsPolicy.cases` key `bundle` |
| Cancellation | Full refund before shipment. | Email hello@ with the order number | Until the order ships | `returnsPolicy.cases` key `cancel` |
| Low rating | Personal reply with brewing help. No refund. | Writes in | n/a | `returnsPolicy.lowRating` |

Refund timing: within 3 business days of approving a report or receiving a
return (`returnsPolicy.refundTiming`). The bank then takes 5 to 10 business days.

Canada: same terms. Return postage to the US warehouse is at the customer's cost,
so unless an item arrived damaged the policy suggests keeping it
(`returnsPolicy.canada`).

**The windows are not enforced by code.** No backend route checks the 14-day or
30-day window. Staff check the delivery date on the order (the Shipped and
Delivered records) before approving. Decide what to do when the window has
passed on a damaged-item report before answering; the policy does not say.

## 2. Where things live in Medusa Admin

- **Orders**: open the order. Use the fulfillment section for shipments and
  the returns, claims, exchanges and refunds sections for the rest.
- **Reviews and help requests**: the order's detail page has a feedback widget
  ("Reviews for this order"). It lists the help requests with reason, items, note,
  and photos. Photos open through the staff-only route, never a public link.
- **Return reasons** (created by the returns setup script, section 6):

  | Value | Label shown to the customer | Use |
  | --- | --- | --- |
  | `damaged` | Damaged or leaking | Damage in transit |
  | `wrong_item` | Wrong item | We sent the wrong thing |
  | `lost` | Lost in transit | Parcel never arrived |
  | `unopened` | Unopened, changed my mind | The only reason the guest form uses |
  | `other` | Other | Anything else; read the note |

- **Return shipping option**: "Return by mail (you arrange postage)", type
  `return-mail`, flat price 0 in USD and CAD, provider `manual_manual`, with the
  rule `is_return = true`. Customers pay the postage themselves.

## 3. Case runbook

### 3.1 Damaged, leaking, wrong item or lost

No return is needed. Decide the remedy from the photos and the note.

1. Open the order's feedback widget. Read the help request. Look at the photos
   through the widget only.
2. Check the delivery date against the 14-day window (section 1).
3. Choose one:
   - **Reship:** create a claim on the order for the replacement items. The
     claim fires `order.claim_created`, and the customer gets the "exchange or
     reship" email (lifecycle doc, 4.17). Ship the replacement from the
     warehouse and let the normal Shipped flow run.
   - **Refund in full, shipping included:** refund the full order amount for the
     affected lines plus the shipping charged. Refund within 3 business days of
     approval. The refund fires `payment.refunded`, which sends "Refunded Order".
4. Reply to the help request by email within 1 business day. Quote the reference
   from the help receipt.
5. For a lost parcel, first check the tracking. Do not refund while the carrier
   still shows it moving, unless the 14 days after the expected date have passed.

### 3.2 Wrong item

Same as 3.1, but with an exchange when the right item needs to go out:

1. Create an exchange on the order with the correct items. `order.exchange_created`
   sends "Exchange Created".
2. Do not ask for the wrong item back. The policy says nothing needs sending back.
3. If the customer also wants the wrong item refunded instead, refund only that
   line and skip the exchange.

### 3.3 Unopened return (changed mind)

Customer requests it through "Start a return", or through the guest help page.

1. A return is created with status requested. `order.return_requested` sends
   "Return Requested", with the return-by-mail instructions.
2. When the parcel arrives, receive the return in Admin on the order. Only staff
   can do this. The store API refuses `receive_now`, `location_id` and
   `return_shipping.price` from customers (see section 4).
3. Check the item. It must be unopened and in its original packaging. If it is
   opened, do not refund; reply with the opened-tea line from the policy.
4. Refund the item price minus the original shipping charge, to the original
   payment method. Do not refund the customer's return postage.
5. Refund within 3 business days of receiving the return. The refund fires
   `payment.refunded`, which sends "Refunded Order". Receiving the return sends
   "Return Received".

Guest customers request returns from `/order/help/<token>`, which calls
`POST /store/order-links/:token/returns`. That route always uses the
"unopened" reason and the return-by-mail option, and never sets `receive_now`.

### 3.4 Opened tin or pouch

No return, no refund (food safety). Reply with `returnsPolicy.openedNotReturnable`
and, if they are choosing a grade, point them to the Fanjingshan Flight
(6 x 20 g, `GR-FLIGHT-6X20`). If the tin or pouch arrived damaged, that is case 3.1,
not this case.

### 3.5 Bundles and kits

The Ritual Starter and Tin + Refill are inventory kits: one order line for the
bundle, with the components as inventory. Medusa does not split the refund.

1. Check which components came back unopened.
2. Work out each component's share of the bundle price. Use the list prices of
   the components as the basis: component list price divided by the total of the
   component list prices, times the amount paid for the bundle line.
3. Refund the total of the shares for the unopened components only. Shipping is
   not refunded (section 3.3, step 4).
4. Opened components are not refunded.
5. Record the calculation in the order's note so the refund can be audited.

### 3.6 Cancellation before shipment

1. Cancel the order in Admin. `order.canceled` sends "Canceled Order".
2. Refund in full. Refund within 3 business days. The refund fires
   `payment.refunded`.
3. A cancellation after the order has shipped is not a cancellation: treat it as
   a return under 3.3, and it must be unopened.

### 3.7 Refund timing

Every refund approval (3.1, 3.3, 3.5, 3.6) must be issued within 3 business days
of approval or receipt. Put the date in the order note when you approve.

### 3.8 Low rating (no refund)

A review rated 3 or less triggers:

1. An internal alert ("Low rating: ...") to hello@ from the "Submitted Review"
   event (`IsLowRating` is true).
2. A personal reply from hello@ within 1 business day, written by a person, with
   brewing help. Use the template in the lifecycle doc, section 4.7.
3. No refund. The policy says "we can't refund opened tea", and a low rating on
   its own is not a refund reason.
4. Do not hide, reject or edit the review because of its rating. Review moderation
   is in [review-moderation.md](./review-moderation.md).

## 4. Guardrails in the code

- **Staff-only return fields.** `POST /store/returns` (the built-in route) is
  unauthenticated and accepts fields staff should set. A middleware
  (`apps/backend/src/utils/return-guard.ts`) returns 400 when a customer request
  sets `receive_now`, `location_id` or `return_shipping.price`. Only staff receive
  returns and set prices.
- **Guest returns.** `POST /store/order-links/:token/returns` takes a help token
  only (review tokens are refused), checks the email hash, checks that each item
  belongs to the order, and sets the reason and the shipping option server-side.
  The order id comes from the verified token, never from the body.
- **Help request cap.** At most 3 help requests per order per rolling 24 hours,
  for signed-in and guest customers alike. Over the cap the API returns 429 with
  "We already have your request for this order. Our team will reply by email."
  If a customer hits it, reply to the existing request instead of asking them to
  resend.
- **Photos are private.** Photos are stored as private files. Staff open them only
  through `GET /admin/order-help/:id/photos/:fileId`, which requires an admin
  session and checks the file belongs to that request.

## 5. Return address (open input)

The return address is not set yet. The stock location `North America Warehouse`
is created by the initial seed with city `New York` and no street address
(`apps/backend/src/migration-scripts/initial-data-seed.ts`). It is a placeholder.

Before launch:

1. Get the real return address from the owner (the warehouse or the 3PL).
2. Update the stock location address in Admin.
3. Put the same address in the return emails (lifecycle doc, 4.14) and on the
   returns policy page.

Until then, do not send return instructions to a customer.

## 6. Setup

The return reasons and the return-by-mail option are created by
`apps/backend/src/scripts/returns-setup.ts`, run by the release script
`apps/backend/src/migration-scripts/release-2026-11-06-returns-setup.ts`. Both
are safe to re-run: a second run creates nothing.

The option is only created when the stock location `North America Warehouse`
exists, its fulfillment set has a service zone covering both `us` and `ca`, and a
shipping profile exists. If any is missing the script logs a warning and skips
the option. Check the logs after each deploy.

## 7. Checklist before answering any return

- [ ] Case identified (section 1).
- [ ] Delivery date checked against the window. Decision noted if past it.
- [ ] Photos checked, if damage (widget only).
- [ ] Remedy chosen and recorded on the order.
- [ ] Refund amount calculated; shipping excluded for unopened returns.
- [ ] Refund date within 3 business days.
- [ ] Customer reply sent within 1 business day, quoting the reference.
