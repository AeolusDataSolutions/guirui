import {
  USE_LABELS,
  getGradeMeta,
  gradeCode,
  pricePerServing,
  sortByGrade,
} from "@lib/util/grade"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { clx } from "@modules/common/components/ui"

type ComparisonLadderProps = {
  products: HttpTypes.StoreProduct[]
  /** Highlight one grade, e.g. on its own product page. */
  activeHandle?: string
  /** Show the full narrative header above the comparison table. */
  heading?: boolean
  id?: string
  title?: string
  eyebrow?: string
}

/**
 * Editorial 01–06 comparative grade ladder. Uses Oswald strictly for grade
 * numerals, Baskervville serif in sentence case for names and headings, and
 * preserves real Medusa prices and per-bowl costs.
 */
export default function ComparisonLadder({
  products,
  activeHandle,
  heading = true,
  id,
  eyebrow = "Grade comparison · 01 – 06",
  title = "Compare all six grades",
}: ComparisonLadderProps) {
  const grades = sortByGrade(products.filter((p) => getGradeMeta(p)))

  if (!grades.length) {
    return null
  }

  return (
    <section
      id={id}
      className="bg-paper"
      aria-labelledby={id ? `${id}-heading` : "comparison-ladder-heading"}
      data-testid="grade-ladder"
    >
      <div className="content-container py-12 small:py-16">
        {heading ? (
          <div className="grid small:grid-cols-2 gap-6 items-end pb-8 border-b border-mist">
            <div className="flex flex-col gap-3">
              <Eyebrow>{eyebrow}</Eyebrow>
              <h2
                id={id ? `${id}-heading` : "comparison-ladder-heading"}
                className="editorial-heading text-3xl xsmall:text-4xl small:text-5xl"
              >
                {title}
              </h2>
            </div>
            <p className="text-sm small:text-base text-ink-soft leading-relaxed max-w-lg">
              Five matcha grades named for the climb up Fanjing Mountain—from
              everyday Mist at the foot to reserve Summit—plus roasted Ember
              hojicha. Higher grades come from earlier picks with deeper umami
              and smaller lots.
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap items-baseline justify-between gap-4 pb-6 border-b border-mist">
            <div className="flex items-baseline gap-3">
              <Eyebrow>{eyebrow}</Eyebrow>
              <h2
                id={id ? `${id}-heading` : "comparison-ladder-heading"}
                className="editorial-heading text-2xl small:text-3xl"
              >
                {title}
              </h2>
            </div>
            <LocalizedClientLink
              href="/find-your-matcha"
              className="font-mono text-xs uppercase tracking-[0.14em] text-ink-soft hover:text-matcha-dark border-b border-mist-strong hover:border-matcha-dark pb-1 transition-colors"
            >
              Take the grade quiz →
            </LocalizedClientLink>
          </div>
        )}

        <ol className="grid grid-cols-1 xsmall:grid-cols-2 small:grid-cols-3 large:grid-cols-6 border-b border-mist-strong divide-y xsmall:divide-y-0 xsmall:gap-px xsmall:bg-mist">
          {grades.map((product) => {
            const meta = getGradeMeta(product)!
            const tin =
              product.variants?.find((v) => v.title?.includes("Tin")) ??
              product.variants?.[0]
            const price = tin?.calculated_price?.calculated_amount
            const currency = tin?.calculated_price?.currency_code ?? "usd"
            const perServing = pricePerServing(tin)
            const isActive = product.handle === activeHandle
            const isHojicha = meta.kind === "hojicha"

            return (
              <li
                key={product.id}
                className={clx(
                  "flex flex-col",
                  isActive
                    ? "bg-matcha-pale/70"
                    : isHojicha
                    ? "bg-paper-deep/80"
                    : "bg-paper-light/70"
                )}
              >
                <LocalizedClientLink
                  href={`/products/${product.handle}`}
                  aria-current={isActive ? "page" : undefined}
                  className={clx(
                    "group flex flex-col h-full p-5 gap-4 transition-colors",
                    !isActive && "hover:bg-paper-light"
                  )}
                  data-testid={`ladder-${gradeCode(meta.level)}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="font-display text-4xl small:text-5xl leading-none tracking-tight text-ink tabular-nums">
                      {gradeCode(meta.level)}
                    </span>
                    <span
                      className="mt-1 flex items-end gap-[3px] h-9"
                      aria-hidden="true"
                    >
                      {Array.from({ length: 5 }).map((_, i) => (
                        <span
                          key={i}
                          className={clx(
                            "w-[3px] transition-colors",
                            !isHojicha && i < meta.level
                              ? "bg-matcha-dark"
                              : "bg-mist-strong"
                          )}
                          style={{ height: `${(i + 1) * 20}%` }}
                        />
                      ))}
                    </span>
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-serif font-normal text-2xl text-ink group-hover:text-matcha-dark transition-colors">
                        {meta.name}
                      </span>
                      {isActive && (
                        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-matcha-dark">
                          Current
                        </span>
                      )}
                    </div>
                    {meta.frName && (
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                        {meta.frName}
                      </span>
                    )}
                  </div>

                  {product.subtitle && (
                    <p className="text-xs text-ink-soft leading-snug">
                      {product.subtitle}
                    </p>
                  )}

                  {meta.tastingNotes && (
                    <p className="text-xs text-ink-muted leading-relaxed">
                      {meta.tastingNotes}
                    </p>
                  )}

                  <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted">
                    {isHojicha
                      ? `Roasted · ${meta.use.map((u) => USE_LABELS[u] ?? u).join(" · ")}`
                      : meta.use.map((u) => USE_LABELS[u] ?? u).join(" · ")}
                  </p>

                  <div className="mt-auto pt-3 border-t border-mist font-mono text-xs flex flex-col gap-0.5 tabular-nums">
                    {price !== undefined && price !== null && (
                      <span className="text-ink">
                        30g tin{" "}
                        {convertToLocale({
                          amount: price,
                          currency_code: currency,
                        })}
                      </span>
                    )}
                    {perServing && (
                      <span className="text-ink-muted">
                        ≈{" "}
                        {convertToLocale({
                          amount: perServing,
                          currency_code: currency,
                        })}{" "}
                        / bowl
                      </span>
                    )}
                  </div>
                </LocalizedClientLink>
              </li>
            )
          })}
        </ol>
      </div>
    </section>
  )
}
