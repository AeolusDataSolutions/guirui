import type { PriceBreak } from "@/lib/util/price-breaks"
import { QUOTE_QUANTITY, quantityRange } from "@/lib/util/price-breaks"
import { retailLinks } from "@/lib/util/retail-links"
import { useFormatter, useTranslations } from "next-intl"

const CELL_CLASS = "py-2 text-left font-normal"

/** What each bag costs at each quantity of one tea. */
export default function QuantityPrices({
  breaks,
  currencyCode,
  current,
  onRequestQuote,
}: {
  breaks: readonly PriceBreak[]
  currencyCode: string
  current?: PriceBreak
  onRequestQuote?: () => void
}) {
  const t = useTranslations("Product")
  const format = useFormatter()

  if (breaks.length < 2) return null

  return (
    <div className="space-y-3 text-storefront-small" data-testid="quantity-prices">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-mist text-xs text-ink-muted">
            <th scope="col" className={CELL_CLASS}>
              {t("quantity")}
            </th>
            <th scope="col" className={`${CELL_CLASS} !text-right`}>
              {t("priceEach")}
            </th>
          </tr>
        </thead>
        <tbody>
          {breaks.map((step) => {
            const { kind, ...range } = quantityRange(step)
            const isCurrent = step.min_quantity === current?.min_quantity
            return (
              <tr
                key={step.min_quantity}
                aria-current={isCurrent || undefined}
                className={`border-b border-mist ${isCurrent ? "font-medium text-ink" : "text-ink-soft"}`}
              >
                <th
                  scope="row"
                  className={`py-2 text-left ${isCurrent ? "font-medium" : "font-normal"}`}
                >
                  {t(`quantityRange.${kind}`, range)}
                </th>
                <td className="py-2 text-right">
                  {format.number(step.amount, {
                    style: "currency",
                    currency: currencyCode,
                  })}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="text-ink-muted">
        {t.rich("quotePrompt", {
          quantity: QUOTE_QUANTITY,
          link: (chunks) =>
            onRequestQuote ? (
              <button
                type="button"
                onClick={onRequestQuote}
                className="underline underline-offset-4 hover:text-matcha"
                data-testid="request-bulk-quote-trigger"
              >
                {chunks}
              </button>
            ) : (
              <a
                href={retailLinks.contact}
                className="underline underline-offset-4 hover:text-matcha"
              >
                {chunks}
              </a>
            ),
        })}
      </p>
    </div>
  )
}
