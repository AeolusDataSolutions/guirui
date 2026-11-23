import { brand, fanjingshan } from "@lib/brand"
import { PREP_METHODS, formatRange } from "@lib/preparation"
import {
  MATCHA_GRADE_COUNT,
  USE_LABELS,
  getGradeMeta,
  gradeCode,
} from "@lib/util/grade"
import { HttpTypes } from "@medusajs/types"
import { Eyebrow, SpecTable, TasteBars } from "@modules/common/components/label"

/**
 * The tin's spec label, rendered from catalog metadata. Lot, harvest and
 * lab-report rows appear automatically once that data is added in the admin.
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
    <div className="flex flex-col gap-6" data-testid="product-specs">
      {meta && (
        <SpecTable
          rows={[
            {
              label: "Grade",
              value:
                meta.kind === "matcha"
                  ? `${gradeCode(meta.level)} of ${gradeCode(MATCHA_GRADE_COUNT)} · ${meta.name}`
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
                <a href={coaUrl} className="underline underline-offset-4" target="_blank" rel="noreferrer">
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
          <TasteBars taste={meta.taste} />
        </div>
      )}

      {contents && (
        <div className="flex flex-col gap-3">
          <Eyebrow>In the box</Eyebrow>
          <ul className="label-box divide-y-[1.5px] divide-ink font-mono text-sm">
            {contents.map((item) => (
              <li key={item} className="px-3 py-2.5">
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
