# Chit Chats shipping (LEON-547)

A temporary way to ship Canadian and US orders until the 3PLs are in place.
Staff buy Chit Chats labels from the order page in Medusa Admin.

## Goals

- Compare live Chit Chats rates for an order and buy one label, on purpose.
- Tracking reaches the order, so the existing shipped email carries the link.
- Canceling the fulfillment refunds the label.
- Staging can only ever use the Chit Chats sandbox.

## Non-goals

- Live rates at checkout. Flat and free shipping prices do not change.
- Batches, return labels, policy copy.

## Approaches

1. **Fulfillment provider plus an order widget (chosen).** Medusa owns the
   fulfillment, stock and cancellation; failure after purchase rolls back
   through the provider and refunds the label.
2. Buy the label first, then make a manual fulfillment with it. The manual
   provider overwrites labels with an empty list, and canceling would not refund.
3. Replace the checkout shipping options with live rates. Breaks free shipping.

## Configuration

| Variable | Meaning |
| --- | --- |
| `CHIT_CHATS_CLIENT_ID`, `CHIT_CHATS_API_TOKEN` | Account. Either one empty means off. |
| `CHIT_CHATS_MODE` | `sandbox` (default) or `live`. Any other value fails at boot. The staging compose file hard-codes `sandbox`. |
| `CHIT_CHATS_MANUFACTURER_NAME`, `_STREET`, `_CITY`, `_PROVINCE`, `_POSTAL_CODE`, `_COUNTRY` | Optional, all or nothing. Sent for tea items (HS 0902). Without it Chit Chats offers fewer US services. |

The provider is always registered, so the release script can create its shipping
options on any environment. Without credentials every action returns a clear
"not configured" error and the widget says so.

## Parts (`apps/backend/src`)

- `modules/chit-chats/config.ts`: reads and validates the variables above.
- `modules/chit-chats/client.ts`: typed fetch client: `createShipment`,
  `getShipment`, `deleteShipment`, `buy`, `refund`. Raw `Authorization` token,
  JSON, 20 s timeout. API errors become `MedusaError` with the Chit Chats
  message; the token never appears in a message or log. Only GET is retried.
- `modules/chit-chats/payload.ts`: pure builders from an order to a shipment.
- `modules/chit-chats/service.ts`, `index.ts`: the provider, identifier
  `chit-chats`, id `chit-chats`. The existing manual provider stays registered.
- `workflows/chit-chats/`: `quote-chit-chats-shipment`, `buy-chit-chats-label`.
- `api/admin/orders/[id]/chit-chats/` with `route.ts` (GET), `quotes/route.ts`
  and `labels/route.ts` (POST), Zod-validated in the orders middlewares.
- `admin/widgets/order-chit-chats.tsx`, zone `order.details.side.after`.
- `migration-scripts/release-2026-12-18-chit-chats.ts`.

## Flow

**Quote** `POST /admin/orders/:id/chit-chats/quotes`
`{ items: [{ id, quantity }], parcel: { package_type, weight_g, length_cm, width_cm, height_cm }, replace_shipment_id? }`
creates an unpaid shipment with `postage_type: "unknown"` and returns
`{ shipment_id, rates }`. `replace_shipment_id` deletes the earlier unpaid quote,
only when its `order_id` is this order. Buying nothing costs nothing.

**Buy** `POST /admin/orders/:id/chit-chats/labels`
`{ shipment_id, postage_type, expected_amount, items }` takes a lock on the
order, then runs `createOrderFulfillmentWorkflow` with the Chit Chats shipping
option for the items' shipping profile and passes the choice in
`additional_data.chit_chats`. The provider's `createFulfillment`:

1. requires `additional_data.chit_chats`; the stock Fulfill dialog without it
   gets an error pointing at the widget;
2. loads the shipment and refuses unless `order_id` is this order, it is still
   unpaid (`unpaid` or `incomplete`), and its SKU quantities equal `items`;
3. refuses if the chosen rate is gone or its `payment_amount` differs from
   `expected_amount`;
4. buys, then polls every 0.5 s for up to 30 s until `ready`;
5. `postage_purchase_failed` throws. A timeout requests a refund and throws an
   error naming the shipment, so staff can check it in Chit Chats;
6. returns `data { chit_chats_shipment_id, postage_type, carrier, amount_cad }`
   and one label with tracking number and URL. `label_url` is left empty: the
   Chit Chats URL carries an access token and store order routes return labels.

**Cancel** uses Medusa's own cancel. `cancelFulfillment` deletes an unpaid
shipment, refunds a bought one, and accepts one that is already canceled or
voided. A refund error blocks the cancel.

**Read** `GET /admin/orders/:id/chit-chats` returns `{ enabled, mode, items,
labels }`: unfulfilled quantities with variant weights, and for each uncanceled
Chit Chats fulfillment the live status, tracking and label PDF URL. If Chit
Chats is down, the stored tracking is still returned with `unavailable: true`.

## Status check (LEON-551)

Chit Chats documents no webhook, so `jobs/chit-chats-status.ts` asks about each
open label once an hour. A paid tracking service would push updates, at the cost
of another account and sharing tracking data; an hour's delay does not matter here.

It reads Chit Chats fulfillments from the last 90 days that are neither canceled
nor delivered, then uses Medusa's own workflows, so emails and the order page
follow as if staff had clicked.

| Chit Chats status | What happens |
| --- | --- |
| `received`, `released`, `in_transit`, `inducted` | Marked shipped if staff have not, which sends the shipping email. |
| `delivered` | Marked delivered, which sends the delivered email. If it was never marked shipped, that is recorded too, without its email. |
| `exception` | One alert to hello@guiruimatcha.com. The order does not change and is still checked. |
| Anything else | Nothing. `resolved` does not say how it ended. |

A parcel that fails is logged and tried again on the next run. Only labels bought
through Medusa are covered. Nothing runs while Chit Chats is not configured.

## Shipment rules

- US and Canada only. Canceled orders are refused. The unpaid-wholesale guard
  covers both POST routes.
- Address: name, street, city, province, postal code and country are required;
  nothing is filled in. Provinces accept `BC`, `CA-BC` and full names.
- Catalog weights are grams. The widget pre-fills their sum; staff can change it.
- Line items carry SKU, title, quantity, unit value after discounts, currency,
  weight, and the HS code and origin country (variant first, then product).
- US orders: a missing HS code or origin country is an error that names the
  product. The code must have 10 digits once dots are removed.
- A line worth 0 after discounts declares its list price. If that is 0 too, it
  declares the product's `customs_value` metadata (`{ "usd": 5, "cad": 7 }`) for
  the order's currency; with none, it is an error. The customs value never
  replaces a price paid or listed, because customs needs the true price of
  sold goods. Only the free sample box has one.
- The buyer's phone is never sent to Chit Chats.

## Release script

Idempotent: links the provider to the warehouse; creates one flat, 0-priced
`Chit Chats (staff)` option per shipping profile in the US/Canada service zone,
type code `chit-chats`, `enabled_in_store` false, so shoppers never see it; sets
HS code `0902109050` and origin `cn` on matcha and hojicha products where empty.
Teaware codes are left empty for the owner to fill in on the product page.

A second script, `release-2026-12-20-customs-details` (LEON-547), fills only
customs data, where empty and without overwriting: `free-sample-box` gets HS
code `0902109050`, origin `cn` and `customs_value` 5 USD / 7 CAD;
`ritual-preparation-set` gets HS code `6911105800` (porcelain cups valued over
US$29 per dozen; as a retail set the chawan, a tea cup, decides the code) and
origin `cn`.

## Automatic labels (LEON-559)

When `CHIT_CHATS_AUTO_LABEL=true` and Chit Chats is configured, a subscriber on
`order.placed` runs the `auto-buy-chit-chats-label` workflow. The flag is
`true` or `false` (default false; anything else fails at boot). Staging sets it
to `true` in its compose file; production leaves it off.

- **Skips quietly** (logged, no email) when the order is canceled, ships outside
  the US and Canada, is an unpaid wholesale order (the same guard as the order
  page), already has a non-canceled Chit Chats fulfillment (so event redelivery
  never buys twice), or has nothing left to ship.
- **Parcel** comes from the products, not from guessing, via the pure
  `buildAutoParcel`: weight is the sum of weight x quantity plus 100 g for the
  outer box; length and width are the largest item's; height is every unit
  stacked. Each measure is the variant's, else the product's. A missing one is
  an error that names the product.
- **Purchase** goes through the order page's own workflows: quote all unfulfilled
  items with that parcel, take the rate with the lowest `payment_amount`, then
  `buy-chit-chats-label` (same order lock, same fulfillment workflow, with that
  rate as `expected_amount`).
- **Failure** (missing size, Chit Chats or customs error, no rates) never throws
  out of the subscriber. It is logged with the order number and reason, the
  unpaid quote is deleted, and one "Chit Chats Label Needs Attention" email goes
  to hello@guiruimatcha.com so staff buy the label from the order-page panel. If
  a failure turns out to be a lost race with another run that bought the label,
  it is treated as done and no email is sent.

## Testing

Unit tests for config, client, payload and provider with a fake fetch. An HTTP
integration test against a local fake Chit Chats server: quote, buy, stock and
tracking, price change refusal, second purchase refusal, cancel refund, wholesale
guard, and that store shipping options do not include the staff option. Then the
real sandbox from staging.
