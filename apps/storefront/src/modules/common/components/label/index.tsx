import { clx } from "@modules/common/components/ui"
import React from "react"

/** Small mono caps line above headings, as on the packaging labels. */
export const Eyebrow = ({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) => <p className={clx("label-eyebrow", className)}>{children}</p>

/** Bilingual-style display heading: big condensed caps. */
export const DisplayHeading = ({
  as: Tag = "h2",
  children,
  className,
}: {
  as?: "h1" | "h2" | "h3"
  children: React.ReactNode
  className?: string
}) => <Tag className={clx("display text-ink", className)}>{children}</Tag>

export type SpecRow = { label: string; value?: React.ReactNode }

/**
 * Two-column ruled spec table, like the ORIGIN / NET WT. cells on the tin.
 * Rows without a value are dropped so missing farm data never shows blanks.
 */
export const SpecTable = ({
  rows,
  className,
}: {
  rows: SpecRow[]
  className?: string
}) => {
  const visible = rows.filter(
    (r) => r.value !== undefined && r.value !== null && r.value !== ""
  )

  if (!visible.length) {
    return null
  }

  return (
    <dl
      className={clx("label-box divide-y-[1.5px] divide-ink", className)}
      data-testid="spec-table"
    >
      {visible.map((row) => (
        <div key={row.label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <dt className="label-eyebrow px-3 py-2.5 border-r-[1.5px] border-ink">
            {row.label}
          </dt>
          <dd className="font-mono text-sm px-3 py-2.5 text-ink">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}
