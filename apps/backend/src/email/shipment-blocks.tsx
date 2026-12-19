import type { CSSProperties } from "react"
import { ink, matcha, mist, mutedInk, paper, paragraph } from "./email-theme"

export type ShipmentParcel = { label: string; number?: string; url?: string }
export type ShipmentItem = { name: string; variant?: string; quantity: string }

/** Tracking first, then plain divided rows: what is inside, where it goes, which order. */
export type ShipmentBlock = {
  kind: "shipment"
  intro: string[]
  parcels: ShipmentParcel[]
  items: ShipmentItem[]
  address: string[]
  orderNumber?: string
  orderUrl?: string
}

const bodyText: CSSProperties = { ...paragraph, margin: 0, fontSize: 16, lineHeight: "26px" }
const heading: CSSProperties = { ...bodyText, color: mutedInk, fontSize: 14, lineHeight: "22px" }
const section: CSSProperties = { borderTop: `1px solid ${mist}`, padding: "20px 0" }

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

function Items({ items }: { items: ShipmentItem[] }) {
  return (
    <div style={section}>
      <p style={{ ...heading, margin: "0 0 6px" }}>In this parcel</p>
      <table role="presentation" cellPadding="0" cellSpacing="0" width="100%">
        <tbody>
          {items.map((item, index) => (
            <tr key={index}>
              <td style={{ padding: "4px 0", verticalAlign: "top" }}>
                <p style={{ ...bodyText, fontWeight: 500 }}>{item.name}</p>
                {item.variant && <p style={heading}>{item.variant}</p>}
              </td>
              <td align="right" style={{ padding: "4px 0 4px 16px", verticalAlign: "top", whiteSpace: "nowrap" }}>
                <p style={bodyText}>Qty {item.quantity}</p>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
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
      {block.items.length > 0 && <Items items={block.items} />}
      {block.address.length > 0 && (
        <div style={section}>
          <p style={{ ...heading, margin: "0 0 6px" }}>Shipping to</p>
          {block.address.map((line, index) => <p key={index} style={bodyText}>{line}</p>)}
        </div>
      )}
      {(block.orderNumber || block.orderUrl) && (
        <div style={section}>
          {block.orderNumber && (
            <>
              <p style={{ ...heading, margin: "0 0 6px" }}>Order number</p>
              <p style={bodyText}>{block.orderNumber}</p>
            </>
          )}
          {block.orderUrl && (
            <p style={bodyText}>
              <a href={block.orderUrl} style={{ color: matcha, textDecoration: "underline" }}>View your order</a>
            </p>
          )}
        </div>
      )}
      <div style={{ borderTop: `1px solid ${mist}`, height: 20, lineHeight: "20px" }} />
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
    block.items.length > 0
      ? ["In this parcel", ...block.items.map((item) => `• ${item.quantity} × ${item.name}${item.variant ? ` (${item.variant})` : ""}`)].join("\n")
      : "",
    block.address.length > 0 ? ["Shipping to", ...block.address].join("\n") : "",
    block.orderNumber ? `Order number: ${block.orderNumber}` : "",
    block.orderUrl ? `View your order: ${block.orderUrl}` : "",
  ].filter(Boolean).join("\n\n")
}
