import { retrieveCustomer } from "@/lib/data/customer"
import { companyAccess } from "@/lib/util/company-status"
import ApplicationForm from "@/modules/apply/components/application-form"
import FaireDirectLink from "@/modules/common/components/faire-direct-link"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { getTranslations } from "next-intl/server"
import { redirect } from "next/navigation"

export async function generateMetadata() {
  const t = await getTranslations("Application")
  return { title: t("title"), description: t("description") }
}

export default async function ApplyPage({
  params,
}: {
  params: Promise<{ countryCode: string }>
}) {
  const [{ countryCode }, customer, t] = await Promise.all([
    params,
    retrieveCustomer(),
    getTranslations("Application"),
  ])

  if (customer && companyAccess(customer) !== "no_company") {
    redirect(`/${countryCode}/account`)
  }

  return (
    <div className="content-container py-12 small:py-20">
      <div className="mx-auto max-w-2xl space-y-8">
        <header className="space-y-4">
          <h1 className="display text-4xl small:text-5xl">{t("title")}</h1>
          <p className="text-ink-soft">{t("description")}</p>
          {!customer && (
            <p className="text-sm">
              {t("existingAccount")}{" "}
              <LocalizedClientLink href="/account" className="underline">
                {t("signIn")}
              </LocalizedClientLink>
            </p>
          )}
          <FaireDirectLink />
        </header>
        <ApplicationForm
          countryCode={countryCode}
          contact={
            customer
              ? {
                  first_name: customer.first_name ?? "",
                  last_name: customer.last_name ?? "",
                  phone: customer.phone ?? "",
                  email: customer.email,
                }
              : null
          }
        />
      </div>
    </div>
  )
}
