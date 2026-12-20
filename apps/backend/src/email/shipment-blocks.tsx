import type { CSSProperties } from "react"
import { ink, matcha, mutedInk, paper, paragraph, smallLabel } from "./email-theme"
import { OrderSummary, orderSummaryText, type OrderSummaryItem, type OrderSummaryRow } from "./order-summary"

export type ShipmentParcel = { label: string; number?: string; url?: string }

/** The order emails' shared layout: any tracking, then the items, the address and the order link. */
export type ShipmentBlock = {
  kind: "shipment"
  intro: string[]
  parcels: ShipmentParcel[]
  /** Defaults to "In this parcel", as a parcel may hold only part of the order. */
  itemsTitle?: string
  items: OrderSummaryItem[]
  /** Rows under the order number, such as the totals of an order confirmation. */
  totals?: OrderSummaryRow[]
  addressTitle: string
  address: string[]
  orderNumber?: string
  orderUrl?: string
}

const ITEMS_TITLE = "In this parcel"

const bodyText: CSSProperties = { ...paragraph, margin: 0, fontSize: 16, lineHeight: "26px" }
const heading: CSSProperties = { ...bodyText, color: mutedInk, fontSize: 14, lineHeight: "22px" }

const orderRows = (block: ShipmentBlock): OrderSummaryRow[] => [
  ...(block.orderNumber ? [{ label: "Order number", value: block.orderNumber }] : []),
  ...(block.totals ?? []),
]

function TrackButton({ label, url }: { label: string; url: string }) {
  return (
    <table role="presentation" cellPadding="0" cellSpacing="0" width="100%">
      <tbody>
        <tr>
          <td align="center" style={{ backgroundColor: ink }}>
            <a
              href={url}
              style={{
                display: "block",
                backgroundColor: ink,
                color: paper,
                fontSize: 16,
                fontWeight: 600,
                lineHeight: "24px",
                // Outlook ignores padding on links, so borders give the button its height.
                borderTop: `15px solid ${ink}`,
                borderBottom: `15px solid ${ink}`,
                textDecoration: "none",
              }}
            >
              {label}
            </a>
          </td>
        </tr>
      </tbody>
    </table>
  )
}

function Parcel({ parcel }: { parcel: ShipmentParcel }) {
  return (
    <div style={{ margin: "0 0 28px" }}>
      {parcel.url && <TrackButton label={parcel.label} url={parcel.url} />}
      {parcel.number && (
        <p style={{ ...heading, margin: parcel.url ? "12px 0 0" : 0 }}>
          Tracking number <span style={{ color: ink }}>{parcel.number}</span>
        </p>
      )}
    </div>
  )
}

export function Shipment({ block }: { block: ShipmentBlock }) {
  return (
    <>
      <div style={{ margin: "0 0 24px" }}>
        {block.intro.map((line, index) => (
          <p key={index} style={{ ...bodyText, margin: "0 0 8px" }}>{line}</p>
        ))}
      </div>
      {block.parcels.map((parcel, index) => <Parcel key={index} parcel={parcel} />)}
      {(block.items.length > 0 || orderRows(block).length > 0) && (
        <OrderSummary title={block.itemsTitle ?? ITEMS_TITLE} items={block.items} totals={orderRows(block)} />
      )}
      {block.address.length > 0 && (
        <div style={{ padding: "8px 0 20px" }}>
          <p style={{ ...smallLabel, margin: "0 0 8px" }}>{block.addressTitle}</p>
          {block.address.map((line, index) => <p key={index} style={bodyText}>{line}</p>)}
        </div>
      )}
      {block.orderUrl && (
        <p style={{ ...bodyText, margin: "0 0 12px" }}>
          <a href={block.orderUrl} style={{ color: matcha, textDecoration: "underline" }}>View your order</a>
        </p>
      )}
    </>
  )
}

export function shipmentText(block: ShipmentBlock): string {
  return [
    ...block.intro,
    ...block.parcels.map((parcel) =>
      [parcel.url && `${parcel.label}: ${parcel.url}`, parcel.number && `Tracking number: ${parcel.number}`]
        .filter(Boolean)
        .join("\n"),
    ),
    block.items.length > 0 || orderRows(block).length > 0
      ? orderSummaryText(block.itemsTitle ?? ITEMS_TITLE, block.items, orderRows(block))
      : "",
    block.address.length > 0 ? [block.addressTitle, ...block.address].join("\n") : "",
    block.orderUrl ? `View your order: ${block.orderUrl}` : "",
  ].filter(Boolean).join("\n\n")
}
