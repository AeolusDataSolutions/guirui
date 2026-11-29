import { brand, fanjingshan } from "@lib/brand"
import { PREP_METHODS, formatRange } from "@lib/preparation"
import {
  MATCHA_GRADE_COUNT,
  Taste,
  USE_LABELS,
  getGradeMeta,
  gradeCode,
} from "@lib/util/grade"
import { HttpTypes } from "@medusajs/types"
import { Eyebrow, SpecRow } from "@modules/common/components/label"
import { clx } from "@modules/common/components/ui"

const TASTE_LABELS: { key: keyof Taste; label: string }[] = [
  { key: "umami", label: "Umami" },
  { key: "sweet", label: "Sweetness" },
  { key: "body", label: "Body" },
  { key: "astringency", label: "Astringency" },
]

function QuietSpecTable({ rows }: { rows: SpecRow[] }) {
  const visible = rows.filter(
    (r) => r.value !== undefined && r.value !== null && r.value !== ""
  )

  if (!visible.length) {
    return null
  }

  return (
    <dl
      className="border-t border-b border-mist divide-y divide-mist"
      data-testid="spec-table"
    >
      {visible.map((row) => (
        <div
          key={row.label}
          className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 py-2.5"
        >
          <dt className="label-eyebrow text-ink-muted">{row.label}</dt>
          <dd className="text-sm text-ink leading-snug">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function QuietTasteBars({ taste }: { taste: Taste }) {
  return (
    <div className="flex flex-col gap-2.5" data-testid="taste-bars">
      {TASTE_LABELS.map(({ key, label }) => {
        const value = Math.max(0, Math.min(5, Number(taste[key]) || 0))
        return (
          <div
            key={key}
            className="grid grid-cols-[6.5rem_1fr] items-center gap-3"
          >
            <span className="label-eyebrow">{label}</span>
            <div
              className="grid grid-cols-5 gap-1.5"
              role="img"
              aria-label={`${label}: ${value} of 5`}
            >
              {Array.from({ length: 5 }).map((_, i) => (
                <span
                  key={i}
                  className={clx(
                    "h-2 transition-colors",
                    i < value ? "bg-matcha-dark" : "bg-mist"
                  )}
                />
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

/**
 * Quiet product details table & taste profile rendered from catalog metadata.
 */
export default function ProductSpecs({
  product,
}: {
  product: HttpTypes.StoreProduct
}) {
  const meta = getGradeMeta(product)
  const m = (product.metadata ?? {}) as Record<string, unknown>
  const contents = Array.isArray(m.contents) ? (m.contents as string[]) : null

  if (!meta && !contents) {
    return null
  }

  const coaUrl = typeof m.coa_url === "string" ? m.coa_url : undefined

  return (
    <div className="flex flex-col gap-6 pt-2" data-testid="product-specs">
      {meta && (
        <QuietSpecTable
          rows={[
            {
              label: "Grade",
              value:
                meta.kind === "matcha"
                  ? `${gradeCode(meta.level)} of ${gradeCode(
                      MATCHA_GRADE_COUNT
                    )} · ${meta.name}`
                  : `${gradeCode(meta.level)} · ${meta.name} hojicha`,
            },
            {
              label: "Best for",
              value: meta.use.map((u) => USE_LABELS[u] ?? u).join(", "),
            },
            { label: "Tasting notes", value: meta.tastingNotes },
            { label: "Serving", value: servingLabel(meta.kind) },
            { label: "Origin", value: `${fanjingshan.name}, ${fanjingshan.province}` },
            { label: "Farm", value: brand.farmingShort },
            { label: "Harvest", value: m.harvest as string | undefined },
            { label: "Cultivar", value: m.cultivar as string | undefined },
            {
              label: "Shading",
              value: m.shading_days ? `${m.shading_days} days` : undefined,
            },
            { label: "Lot", value: m.lot_code as string | undefined },
            {
              label: "Lab report",
              value: coaUrl ? (
                <a
                  href={coaUrl}
                  className="underline underline-offset-4 hover:text-matcha-dark"
                  target="_blank"
                  rel="noreferrer"
                >
                  Download PDF
                </a>
              ) : undefined,
            },
            { label: "Ingredients", value: "Green tea powder" },
          ]}
        />
      )}

      {meta?.taste && (
        <div className="flex flex-col gap-3">
          <Eyebrow>Taste profile</Eyebrow>
          <QuietTasteBars taste={meta.taste} />
        </div>
      )}

      {contents && (
        <div className="flex flex-col gap-3">
          <Eyebrow>In the box</Eyebrow>
          <ul className="border-t border-b border-mist divide-y divide-mist text-sm text-ink">
            {contents.map((item) => (
              <li key={item} className="py-2.5">
                {item}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

/** Per-serving doses, read from the preparation registry. */
function servingLabel(kind: "matcha" | "hojicha"): string {
  const dose = (id: "usucha" | "koicha" | "hojicha-latte") =>
    formatRange(PREP_METHODS[id].steps[0].grams ?? 0, "g")

  return kind === "matcha"
    ? `Usucha ${dose("usucha")} · Koicha ${dose("koicha")}`
    : `Latte ${dose("hojicha-latte")}`
}
