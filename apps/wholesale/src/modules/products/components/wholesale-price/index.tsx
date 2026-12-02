import type { PriceView } from "@/lib/util/price-visibility"
import { retailLinks } from "@/lib/util/retail-links"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { useFormatter, useTranslations } from "next-intl"

const LINK_CLASS = "w-fit underline underline-offset-4 hover:text-matcha"

export default function WholesalePrice({
  view,
  currencyCode,
}: {
  view: PriceView
  currencyCode: string
}) {
  const t = useTranslations("Price")
  const format = useFormatter()

  return (
    <div
      className="text-storefront-small"
      data-testid="wholesale-price"
      data-price-kind={view.kind}
    >
      {view.kind === "wholesale" && (
        <div className="flex flex-wrap gap-x-2 font-medium text-ink">
          <span>{t("yourPrice")}</span>
          <span data-testid="product-price">
            {format.number(view.price, {
              style: "currency",
              currency: currencyCode,
            })}
          </span>
        </div>
      )}
      {view.kind === "free" && (
        <p className="font-medium text-ink" data-testid="product-price">
          {t("free")}
        </p>
      )}
      {(view.kind === "under_review" || view.kind === "inactive") && (
        <p className="text-ink-muted">{t(view.kind)}</p>
      )}
      {view.kind === "on_request" && (
        <a href={retailLinks.contact} className={LINK_CLASS}>
          {t("on_request")}
        </a>
      )}
      {view.kind === "sign_in" && (
        <LocalizedClientLink href="/account" className={LINK_CLASS}>
          {t("sign_in")}
        </LocalizedClientLink>
      )}
      {view.kind === "apply" && (
        <LocalizedClientLink href="/apply" className={LINK_CLASS}>
          {t("apply")}
        </LocalizedClientLink>
      )}
    </div>
  )
}
