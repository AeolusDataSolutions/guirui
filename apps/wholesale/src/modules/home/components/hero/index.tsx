import type { CompanyAccess } from "@/lib/util/company-status"
import CatalogActions from "@/modules/home/components/catalog-actions"
import { getTranslations } from "next-intl/server"

export default async function Hero({ access }: { access: CompanyAccess }) {
  const t = await getTranslations()

  return (
    <section className="content-container py-10 small:py-16">
      <div className="border border-mist bg-paper-deep px-6 py-12 sm:px-12 small:px-20 small:py-24">
        <h1 className="display max-w-reading">
          {t("Layout.brand")}
        </h1>
        <p className="mt-6 max-w-lg text-base leading-relaxed text-ink-soft sm:text-lg">
          {t("Home.description")}
        </p>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-ink-soft">
          {t("Home.sampleOffer")}
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <CatalogActions access={access} />
        </div>
      </div>
    </section>
  )
}
