import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { getTranslations } from "next-intl/server"

export default async function Hero() {
  const t = await getTranslations()

  return (
    <section className="content-container py-10 small:py-16">
      <div className="border-rule border-ink bg-paper-deep px-6 py-12 sm:px-12 small:px-20 small:py-24">
        <h1 className="display max-w-3xl text-5xl sm:text-7xl">
          {t("Layout.brand")}
        </h1>
        <p className="mt-6 max-w-lg text-base leading-relaxed text-ink-soft sm:text-lg">
          {t("Home.description")}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <LocalizedClientLink href="/apply" className="btn-ink">
            {t("Home.apply")}
          </LocalizedClientLink>
          <LocalizedClientLink href="/store" className="btn-outline">
            {t("Home.shop")}
          </LocalizedClientLink>
        </div>
      </div>
    </section>
  )
}
