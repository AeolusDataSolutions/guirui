import { convertToLocale } from "@lib/util/money"
import {
  USE_LABELS,
  getGradeMeta,
  gradeCode,
  pricePerServing,
  sortByGrade,
} from "@lib/util/grade"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Eyebrow, DisplayHeading } from "@modules/common/components/label"
import { clx } from "@modules/common/components/ui"

type LadderProps = {
  products: HttpTypes.StoreProduct[]
  /** Highlight one grade, e.g. on its own product page. */
  activeHandle?: string
  heading?: boolean
}

/**
 * The 01 to 06 grade ladder. Each step climbs the mountain: Mist at the foot,
 * Summit at the top, Ember (hojicha) set apart at the end.
 */
export default function Ladder({ products, activeHandle, heading = true }: LadderProps) {
  const grades = sortByGrade(products.filter((p) => getGradeMeta(p)))

  if (!grades.length) {
    return null
  }

  return (
    <section className="border-b-rule border-ink" data-testid="grade-ladder">
      {heading && (
        <div className="content-container py-12 small:py-16 grid small:grid-cols-2 gap-6 items-end">
          <div className="flex flex-col gap-3">
            <Eyebrow>The Ladder · 01 → 06</Eyebrow>
            <DisplayHeading className="text-5xl small:text-6xl">
              Climb the mountain
            </DisplayHeading>
          </div>
          <p className="text-ink-soft leading-relaxed max-w-lg">
            Five matcha grades named for the way up Fanjing Mountain, from the
            mist at its foot to the summit, plus a roasted hojicha. The higher
            the number, the earlier the pick, the deeper the umami and the
            smaller the lot.
          </p>
        </div>
      )}

      <ol className="grid grid-cols-2 small:grid-cols-3 large:grid-cols-6 gap-[1.5px] bg-ink border-t-rule border-ink">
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
                "bg-paper",
                isActive && "bg-matcha-pale",
                isHojicha && !isActive && "bg-paper-deep"
              )}
            >
              <LocalizedClientLink
                href={`/products/${product.handle}`}
                className="group flex flex-col h-full p-5 gap-4 hover:bg-ink hover:text-paper transition-colors"
                data-testid={`ladder-${gradeCode(meta.level)}`}
              >
                <div className="flex items-start justify-between">
                  <span className="display text-6xl tabular-nums">
                    {gradeCode(meta.level)}
                  </span>
                  <span className="mt-3 flex items-end gap-[3px] h-12" aria-hidden>
                    {Array.from({ length: 5 }).map((_, i) => (
                      <span
                        key={i}
                        className={clx(
                          "w-1.5 bg-current",
                          !isHojicha && i < meta.level ? "opacity-100" : "opacity-15"
                        )}
                        style={{ height: `${(i + 1) * 20}%` }}
                      />
                    ))}
                  </span>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="display text-3xl">{meta.name}</span>
                  {meta.frName && (
                    <span className="font-mono text-[11px] uppercase tracking-label opacity-60">
                      {meta.frName}
                    </span>
                  )}
                </div>
                <p className="text-sm opacity-80">{product.subtitle}</p>
                <p className="font-mono text-[11px] uppercase tracking-label opacity-70">
                  {meta.use.map((u) => USE_LABELS[u] ?? u).join(" · ")}
                </p>
                <div className="mt-auto pt-3 border-t border-current/30 font-mono text-xs flex flex-col gap-0.5">
                  {price !== undefined && price !== null && (
                    <span>
                      30g tin{" "}
                      {convertToLocale({ amount: price, currency_code: currency })}
                    </span>
                  )}
                  {perServing && (
                    <span className="opacity-70">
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
    </section>
  )
}
