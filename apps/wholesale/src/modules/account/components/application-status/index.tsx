import type { CompanyAccess } from "@/lib/util/company-status"
import { getRetailLinks } from "@/lib/util/retail-links"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { getTranslations } from "next-intl/server"

const linkClass = "text-ink underline underline-offset-4 hover:text-matcha"

export default async function ApplicationStatus({
  access,
  received = false,
  firstName,
  countryCode,
}: {
  access: CompanyAccess
  received?: boolean
  firstName?: string | null
  countryCode?: string
}) {
  if (access === "anonymous" || access === "no_company") return null

  const t = await getTranslations()
  const links = getRetailLinks(countryCode)
  const cleanName = firstName?.trim()

  return (
    <section
      className="mb-8 border border-mist bg-paper-deep p-6 sm:p-10"
      aria-live="polite"
      data-testid="application-status"
      data-status={access}
    >
      <div className="max-w-prose space-y-5">
        {received && access === "pending" ? (
          <div className="space-y-4" data-testid="application-received">
            <h2 className="display text-3xl text-ink">
              {cleanName
                ? t("Application.receivedTitleNamed", { name: cleanName })
                : t("Application.receivedTitle")}
            </h2>
            <p className="text-storefront-body text-ink">
              {t("Application.reviewTimeline")}
            </p>
            <p className="text-storefront-body text-ink-soft">
              {t("Application.receivedWhatNext")}
            </p>
            <p className="text-storefront-body text-ink-soft">
              {t.rich("Application.receivedWhileWaiting", {
                guides: (chunks) => (
                  <LocalizedClientLink href="/guides" className={linkClass}>
                    {chunks}
                  </LocalizedClientLink>
                ),
                contact: (chunks) => (
                  <a href={links.contact} className={linkClass}>
                    {chunks}
                  </a>
                ),
              })}
            </p>
            <div className="border-t border-mist pt-4">
              <p className="font-serif italic text-sm text-ink-soft">
                {t("Application.receivedSignOff")}
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <h2 className="display text-2xl sm:text-3xl text-ink">
              {t(`ApplicationStatus.${access}.title`)}
            </h2>
            <p className="text-storefront-body text-ink-soft">
              {t(`ApplicationStatus.${access}.description`)}
            </p>
            {access === "pending" && (
              <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-sm">
                <LocalizedClientLink href="/guides" className={linkClass}>
                  {t("ApplicationStatus.browseGuides")}
                </LocalizedClientLink>
                <a href={links.contact} className={linkClass}>
                  {t("ApplicationStatus.writeToUs")}
                </a>
              </div>
            )}
            {(access === "suspended" ||
              access === "rejected" ||
              access === "approved") && (
              <a
                href={links.contact}
                className={`inline-block pt-1 text-sm ${linkClass}`}
              >
                {t("ApplicationStatus.writeToUs")}
              </a>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
