import { canSeeCatalog } from "@/lib/util/catalog-access"
import type { CompanyAccess } from "@/lib/util/company-status"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { getTranslations } from "next-intl/server"

/** The next step for each kind of visitor: apply, sign in or open the catalog. */
export default async function CatalogActions({
  access,
}: {
  access: CompanyAccess
}) {
  const t = await getTranslations()

  if (canSeeCatalog(access)) {
    return (
      <LocalizedClientLink href="/store" className="btn-ink">
        {t("Home.shop")}
      </LocalizedClientLink>
    )
  }

  if (access === "rejected" || access === "suspended") {
    return (
      <LocalizedClientLink href="/account" className="btn-ink">
        {t("Layout.account")}
      </LocalizedClientLink>
    )
  }

  return (
    <>
      <LocalizedClientLink href="/apply" className="btn-ink">
        {t("Home.apply")}
      </LocalizedClientLink>
      {access === "anonymous" && (
        <LocalizedClientLink href="/account" className="btn-secondary border border-ink">
          {t("Layout.logIn")}
        </LocalizedClientLink>
      )}
      <LocalizedClientLink href="/samples" className="btn-secondary border border-ink">
        Request free samples
      </LocalizedClientLink>
    </>
  )
}
