import { getFaireUrl } from "@/lib/util/faire-url"
import type { CompanyAccess } from "@/lib/util/company-status"
import { retailLinks } from "@/lib/util/retail-links"
import { getTranslations } from "next-intl/server"

export default async function ApplicationStatus({
  access,
  received = false,
}: {
  access: CompanyAccess
  received?: boolean
}) {
  if (access === "anonymous" || access === "no_company") return null

  const t = await getTranslations()
  const faireUrl = getFaireUrl()

  return (
    <section
      className="mb-8 space-y-4 border-rule border-ink bg-paper-light p-5 sm:p-6"
      aria-live="polite"
    >
      {received && access === "pending" && (
        <div
          className="space-y-2 border-b border-mist pb-4"
          data-testid="application-received"
        >
          <h2 className="display text-3xl">{t("Application.receivedTitle")}</h2>
          <p className="text-sm">{t("Application.reviewTimeline")}</p>
        </div>
      )}
      <div
        className="space-y-2"
        data-testid="application-status"
        data-status={access}
      >
        <h2 className="display text-2xl">
          {t(`ApplicationStatus.${access}.title`)}
        </h2>
        {!(received && access === "pending") && (
          <p className="text-sm">
            {t(`ApplicationStatus.${access}.description`)}
          </p>
        )}
        {access === "suspended" && (
          <a href={retailLinks.contact} className="text-sm underline">
            {t("Layout.contact")}
          </a>
        )}
        {faireUrl && (
          <a href={faireUrl} className="text-sm underline">
            {t("Layout.faire")}
          </a>
        )}
      </div>
    </section>
  )
}
