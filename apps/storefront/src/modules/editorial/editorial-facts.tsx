import React from "react"

import { Eyebrow, SpecRow } from "@modules/common/components/label"
import { clx } from "@modules/common/components/ui"

type EditorialRowProps = {
  label: string
  title: string
  intro?: React.ReactNode
  aside?: React.ReactNode
  children: React.ReactNode
  surface?: "paper" | "paper-deep" | "paper-light"
  id?: string
}

const SURFACE_CLASS: Record<NonNullable<EditorialRowProps["surface"]>, string> = {
  paper: "bg-paper",
  "paper-deep": "bg-paper-deep/55",
  "paper-light": "bg-paper-light",
}

/**
 * Quiet two-column editorial row with 20px mobile / 48px desktop gutters,
 * serif title on the left and a 420–520px reading column on the right.
 */
export function EditorialRow({
  label,
  title,
  intro,
  aside,
  children,
  surface = "paper",
  id,
}: EditorialRowProps) {
  return (
    <section
      id={id}
      className={clx("border-b border-mist scroll-mt-28", SURFACE_CLASS[surface])}
    >
      <div className="content-container py-12 small:py-20 grid small:grid-cols-12 gap-8 small:gap-12 items-start">
        <div className="small:col-span-5 flex flex-col gap-3 max-w-[440px]">
          <Eyebrow>{label}</Eyebrow>
          <h2 className="editorial-heading text-3xl xsmall:text-4xl leading-[1.1]">
            {title}
          </h2>
          {intro && (
            <div className="text-sm small:text-base text-ink-soft leading-relaxed">
              {intro}
            </div>
          )}
          {aside && <div className="pt-4">{aside}</div>}
        </div>
        <div className="small:col-span-7 w-full max-w-[520px] flex flex-col gap-5 text-base text-ink-soft leading-relaxed">
          {children}
        </div>
      </div>
    </section>
  )
}

/**
 * Understated editorial farm-facts / specification ledger. Preserves
 * data-testid="spec-table" while replacing harsh rules with warm mist hairlines.
 */
export function EditorialFacts({
  rows,
  surface = "paper-light",
  className,
}: {
  rows: SpecRow[]
  surface?: "paper" | "paper-light"
  className?: string
}) {
  const visible = rows.filter(
    (r) => r.value !== undefined && r.value !== null && r.value !== ""
  )

  if (!visible.length) {
    return null
  }

  return (
    <dl
      className={clx(
        "border border-mist-strong divide-y divide-mist",
        surface === "paper-light" ? "bg-paper-light" : "bg-paper",
        className
      )}
      data-testid="spec-table"
    >
      {visible.map((row) => (
        <div
          key={row.label}
          className="grid grid-cols-1 xsmall:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-1 xsmall:gap-4 px-4 py-3.5"
        >
          <dt className="label-eyebrow text-ink-muted">{row.label}</dt>
          <dd className="text-sm text-ink leading-relaxed">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Compact inline farm-facts strip used inside split editorial headers. */
export function EditorialMetaStrip({ items }: { items: SpecRow[] }) {
  const visible = items.filter(
    (item) => item.value !== undefined && item.value !== null && item.value !== ""
  )

  if (!visible.length) {
    return null
  }

  return (
    <dl className="grid grid-cols-2 xsmall:grid-cols-3 gap-x-6 gap-y-4">
      {visible.map((item) => (
        <div key={item.label} className="flex flex-col gap-1">
          <dt className="label-eyebrow">{item.label}</dt>
          <dd className="font-mono text-xs text-ink leading-snug">
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
