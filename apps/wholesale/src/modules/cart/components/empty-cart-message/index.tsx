import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { useTranslations } from "next-intl"

export default function EmptyCartMessage() {
  const t = useTranslations()
  return (
    <section
      className="space-y-6 py-12 small:py-24"
      data-testid="empty-cart-message"
    >
      <h1 className="display text-4xl">{t("Layout.emptyCart")}</h1>
      <LocalizedClientLink href="/store" className="btn-secondary">
        {t("Home.shop")}
      </LocalizedClientLink>
    </section>
  )
}
