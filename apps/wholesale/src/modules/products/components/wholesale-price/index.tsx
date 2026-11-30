import type { CompanyAccess } from "@/lib/util/company-status"
import type { PriceView } from "@/lib/util/price-visibility"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { useFormatter, useTranslations } from "next-intl"

export default function WholesalePrice({
  view,
  access,
  currencyCode,
  showAmount = true,
}: {
  view: PriceView
  access: CompanyAccess
  currencyCode: string
  showAmount?: boolean
}) {
  const t = useTranslations("Price")
  const format = useFormatter()
  const amount = (value: number) =>
    format.number(value, {
      style: "currency",
      currency: currencyCode,
    })

  if (view.kind === "under_review" || view.kind === "inactive") {
    return <p className="text-sm text-ink-muted">{t(view.kind)}</p>
  }

  return (
    <div
      className="flex flex-col gap-1 text-storefront-small"
      data-testid="wholesale-price"
      data-price-kind={view.kind}
    >
      {showAmount && (
        <div className="flex flex-wrap gap-x-2 text-ink-muted">
          <span>{t("msrp")}</span>
          {view.kind === "wholesale" ? (
            <s data-testid="original-product-price">{amount(view.msrp)}</s>
          ) : (
            <span data-testid="original-product-price">
              {amount(view.msrp)}
            </span>
          )}
        </div>
      )}
      {view.kind === "wholesale" && (
        <div className="flex flex-wrap gap-x-2 font-medium text-ink">
          <span>{t("yourPrice")}</span>
          <span data-testid="product-price">{amount(view.price)}</span>
        </div>
      )}
      {view.kind === "msrp_only" && access === "anonymous" && (
        <LocalizedClientLink href="/account" className="w-fit underline underline-offset-4 hover:text-matcha">
          {t(view.cta)}
        </LocalizedClientLink>
      )}
      {view.kind === "msrp_only" && access === "no_company" && (
        <LocalizedClientLink href="/apply" className="w-fit underline underline-offset-4 hover:text-matcha">
          {t("apply")}
        </LocalizedClientLink>
      )}
    </div>
  )
}
