import { deepPaper, ink, mist, mutedInk, smallLabel } from "./email-theme"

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

/** The item list shared by order confirmations and shipping emails. */
export function OrderSummary({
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

export function orderSummaryText(title: string, items: OrderSummaryItem[], totals: OrderSummaryRow[] = []): string {
  const itemLines = items.map((item) => {
    const variant = item.variant ? ` (${item.variant})` : ""
    const price = item.price ? ` — ${item.price}` : ""
    return `• ${item.quantity} × ${item.name}${variant}${price}`
  })
  return [title, ...itemLines, ...totals.map((row) => `${row.label}: ${row.value}`)].join("\n")
}
