import type { CSSProperties } from "react"
import { deepPaper, footer, ink, matcha, mist, mutedInk, paper, paragraph, sans, serif } from "./email-theme"
import { Shipment, type ShipmentBlock } from "./shipment-blocks"

export type OrderSummaryItem = {
  name: string
  variant?: string
  quantity: string
  price?: string
}

export type OrderSummaryRow = {
  label: string
  value: string
  emphasis?: boolean
}

export type EmailBlock =
  | string
  | { kind: "action"; label: string; url: string; primary: boolean }
  | { kind: "summary"; title: string; lines: string[] }
  | {
      kind: "order-summary"
      title: string
      items: OrderSummaryItem[]
      totals: OrderSummaryRow[]
    }
  | ShipmentBlock

type ServiceEmailLayoutProps = {
  subject: string
  blocks: EmailBlock[]
  footerAddress?: string
}

export const companyName = "Guirui Matcha"
export const companyAddress = "1033 Marinaside Cres, Vancouver, B.C. V6Z 3A3, Canada"
export const companyAddressUs = "2221 Remington Ave, Ontario, CA 91762"

const smallLabel: CSSProperties = {
  color: mutedInk,
  fontSize: 11,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  lineHeight: "16px",
}

function Button({ label, url }: { label: string; url: string }) {
  return (
    <table role="presentation" cellPadding="0" cellSpacing="0" style={{ margin: "0 0 22px" }}>
      <tbody>
        <tr>
          <td style={{ backgroundColor: ink }}>
            <a
              href={url}
              style={{
                display: "inline-block",
                backgroundColor: ink,
                color: paper,
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: "0.09em",
                lineHeight: "20px",
                borderTop: "12px solid #34352A",
                borderBottom: "12px solid #34352A",
                borderLeft: "18px solid #34352A",
                borderRight: "18px solid #34352A",
                textDecoration: "none",
                textTransform: "uppercase",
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

function Summary({ title, lines }: { title: string; lines: string[] }) {
  return (
    <table role="presentation" cellPadding="0" cellSpacing="0" width="100%" style={{ margin: "0 0 20px" }}>
      <tbody>
        <tr>
          <td style={{ backgroundColor: deepPaper, borderTop: `1px solid ${mist}`, padding: "16px 18px" }}>
            <p style={{ ...smallLabel, margin: "0 0 8px" }}>{title}</p>
            {lines.map((line, index) => (
              <p key={index} style={{ ...paragraph, fontSize: 14, lineHeight: "22px", margin: 0 }}>{line}</p>
            ))}
          </td>
        </tr>
      </tbody>
    </table>
  )
}

function OrderSummary({
  title,
  items,
  totals,
}: {
  title: string
  items: OrderSummaryItem[]
  totals: OrderSummaryRow[]
}) {
  return (
    <table role="presentation" cellPadding="0" cellSpacing="0" width="100%" style={{ margin: "0 0 20px" }}>
      <tbody>
        <tr>
          <td style={{ backgroundColor: deepPaper, borderTop: `1px solid ${mist}`, padding: "18px 20px" }}>
            <p style={{ ...smallLabel, margin: "0 0 12px" }}>{title}</p>
            {items.length > 0 && (
              <table role="presentation" cellPadding="0" cellSpacing="0" width="100%">
                <tbody>
                  {items.map((item, index) => (
                    <tr key={index}>
                      <td style={{ paddingBottom: index === items.length - 1 ? 12 : 10, verticalAlign: "top" }}>
                        <p style={{ margin: 0, color: ink, fontSize: 14, lineHeight: "20px", fontWeight: 500 }}>
                          {item.quantity} × {item.name}
                        </p>
                        {item.variant && (
                          <p style={{ margin: "2px 0 0", color: mutedInk, fontSize: 12, lineHeight: "18px" }}>
                            {item.variant}
                          </p>
                        )}
                      </td>
                      {item.price && (
                        <td
                          align="right"
                          style={{
                            paddingBottom: index === items.length - 1 ? 12 : 10,
                            paddingLeft: 16,
                            verticalAlign: "top",
                            whiteSpace: "nowrap",
                            color: ink,
                            fontSize: 14,
                            lineHeight: "20px",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {item.price}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {totals.length > 0 && (
              <table
                role="presentation"
                cellPadding="0"
                cellSpacing="0"
                width="100%"
                style={items.length > 0 ? { borderTop: `1px solid ${mist}`, paddingTop: 12 } : undefined}
              >
                <tbody>
                  {totals.map((row, index) => {
                    const rowBorder = row.emphasis
                      ? { borderTop: `1px solid ${mist}`, paddingTop: 10, paddingBottom: 0 }
                      : { paddingBottom: index === totals.length - 1 ? 0 : 6 }

                    return (
                      <tr key={index}>
                        <td
                          style={{
                            ...rowBorder,
                            color: row.emphasis ? ink : mutedInk,
                            fontSize: row.emphasis ? 15 : 14,
                            lineHeight: "22px",
                            fontWeight: row.emphasis ? 600 : 400,
                          }}
                        >
                          {row.label}
                        </td>
                        <td
                          align="right"
                          style={{
                            ...rowBorder,
                            paddingLeft: 16,
                            whiteSpace: "nowrap",
                            color: ink,
                            fontSize: row.emphasis ? 15 : 14,
                            lineHeight: "22px",
                            fontWeight: row.emphasis ? 600 : 400,
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {row.value}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </td>
        </tr>
      </tbody>
    </table>
  )
}

export function ServiceEmailLayout({ subject, blocks, footerAddress = companyAddress }: ServiceEmailLayoutProps) {
  const wordmarkUrl = "https://raw.githubusercontent.com/AeolusDataSolutions/guirui/638dd0b/apps/storefront/public/images/brand/guirui-wordmark-email.png"
  const shipment = blocks.find((block) => typeof block !== "string" && block.kind === "shipment")
  const firstText = shipment ? shipment.intro.join(" ") : blocks.find((block) => typeof block === "string")
  const preview = firstText?.slice(0, 120) || subject
  const firstAction = blocks.findIndex((block) => typeof block !== "string" && block.kind === "action" && block.primary)

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light" />
        <meta name="supported-color-schemes" content="light" />
        <title>{subject}</title>
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=Baskervville:ital@0;1&family=Montserrat:wght@400;500;600&display=swap');
          @media only screen and (max-width: 480px) {
            .email-outer { padding: 0 !important; }
            .email-gutter { padding-left: 22px !important; padding-right: 22px !important; }
            .email-title { font-size: 34px !important; line-height: 38px !important; }
          }
        `}</style>
      </head>
      <body style={{ margin: 0, padding: 0, backgroundColor: deepPaper, color: ink, fontFamily: sans }}>
        <div style={{ display: "none", maxHeight: 0, maxWidth: 0, opacity: 0, overflow: "hidden" }}>{preview}</div>
        <table role="presentation" width="100%" cellPadding="0" cellSpacing="0" style={{ backgroundColor: deepPaper }}>
          <tbody>
            <tr>
              <td align="center" className="email-outer" style={{ padding: "32px 16px" }}>
                <table role="presentation" width="600" cellPadding="0" cellSpacing="0"
                  style={{ width: "100%", maxWidth: 600, backgroundColor: paper }}>
                  <tbody>
                    <tr>
                      <td className="email-gutter"
                        style={{ borderBottom: `1px solid ${mist}`, padding: "16px 40px" }}>
                        {wordmarkUrl ? (
                          <img src={wordmarkUrl} alt="Guirui" width="130" height="33"
                            style={{ display: "block", width: 130, height: "auto", border: 0 }} />
                        ) : (
                          <span style={{ color: ink, fontFamily: serif, fontSize: 23 }}>Guirui</span>
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td className="email-gutter" style={{ padding: "34px 40px 28px" }}>
                        <h1 className="email-title"
                          style={{ margin: "0 0 22px", color: ink, fontFamily: serif, fontSize: shipment ? 34 : 42, fontWeight: 400, lineHeight: shipment ? "40px" : "46px", letterSpacing: "-0.02em" }}>
                          {subject}
                        </h1>
                        {blocks.map((block, index) => {
                          if (typeof block === "string") {
                            return <p key={index} style={{ ...paragraph, whiteSpace: "pre-line" }}>{block}</p>
                          }
                          if (block.kind === "summary") {
                            return <Summary key={index} title={block.title} lines={block.lines} />
                          }
                          if (block.kind === "order-summary") {
                            return <OrderSummary key={index} title={block.title} items={block.items} totals={block.totals} />
                          }
                          if (block.kind === "shipment") {
                            return <Shipment key={index} block={block} />
                          }
                          if (index === firstAction) {
                            return <Button key={index} label={block.label} url={block.url} />
                          }
                          return (
                            <p key={index} style={{ ...paragraph, margin: "0 0 10px" }}>
                              <a href={block.url} style={{ color: matcha, textDecoration: "underline" }}>{block.label}</a>
                            </p>
                          )
                        })}
                      </td>
                    </tr>
                    <tr>
                      <td className="email-gutter" style={{ backgroundColor: footer, padding: "18px 40px" }}>
                        <p style={{ margin: 0, color: paper, fontSize: 12, lineHeight: "18px", letterSpacing: "0.08em" }}>
                          {companyName}
                        </p>
                        <p style={{ margin: "4px 0 0", color: mist, fontSize: 12, lineHeight: "18px" }}>
                          {footerAddress}
                        </p>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>
      </body>
    </html>
  )
}
