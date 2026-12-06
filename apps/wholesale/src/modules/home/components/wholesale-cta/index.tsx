import { canSeeCatalog } from "@/lib/util/catalog-access"
import type { CompanyAccess } from "@/lib/util/company-status"
import FaireDirectLink from "@/modules/common/components/faire-direct-link"
import CatalogActions from "@/modules/home/components/catalog-actions"
import { getTranslations } from "next-intl/server"

export default async function WholesaleCta({
  access,
}: {
  access: CompanyAccess
}) {
  const t = await getTranslations("Home.cta")
  const approved = canSeeCatalog(access)

  return (
    <section className="content-container py-12 small:py-20">
      <div className="space-y-6 border border-mist bg-paper-deep px-6 py-10 sm:px-12 small:px-16 small:py-14">
        <div className="max-w-reading space-y-3">
          <h2 className="editorial-heading">
            {approved ? t("approvedHeading") : t("heading")}
          </h2>
          <p className="text-sm leading-relaxed text-ink-soft sm:text-base">
            {approved ? t("approvedBody") : t("body")}
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <CatalogActions access={access} />
        </div>

        <FaireDirectLink />
      </div>
    </section>
  )
}
