import { retrieveCustomer } from "@/lib/data/customer"
import { listRegions } from "@/lib/data/regions"
import { lookupWholesaleInvite } from "@/lib/data/wholesale"
import { companyAccess } from "@/lib/util/company-status"
import {
  DEFAULT_COUNTRY_CODE,
  buildWholesaleOpenGraph,
  getDefaultCountryCode,
  getSiteOrigin,
  listCountryCodes,
} from "@/lib/util/site"
import { resolveInviteState } from "@/lib/util/wholesale-invite"
import ApplicationForm from "@/modules/apply/components/application-form"
import FaireDirectLink from "@/modules/common/components/faire-direct-link"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { getTranslations } from "next-intl/server"
import { redirect } from "next/navigation"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ countryCode: string }>
}) {
  const [{ countryCode }, origin, regions, t] = await Promise.all([
    params,
    getSiteOrigin(),
    listRegions(),
    getTranslations("Application"),
  ])
  const defaultCountry = getDefaultCountryCode(regions) || DEFAULT_COUNTRY_CODE
  const title = t("title")
  const description = t("metaDescription")

  return {
    title,
    description,
    alternates: {
      canonical: `${origin}/${countryCode}/apply`,
      languages: {
        ...Object.fromEntries(
          listCountryCodes(regions).map((code) => [
            `en-${code.toUpperCase()}`,
            `${origin}/${code}/apply`,
          ])
        ),
        "x-default": `${origin}/${defaultCountry}/apply`,
      },
    },
    openGraph: buildWholesaleOpenGraph({
      origin,
      countryCode,
      path: "/apply",
      title,
      description,
    }),
  }
}

export default async function ApplyPage({
  params,
  searchParams,
}: {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ invite?: string | string[] }>
}) {
  const [{ countryCode }, { invite }, customer, t] = await Promise.all([
    params,
    searchParams,
    retrieveCustomer(),
    getTranslations("Application"),
  ])

  if (customer && companyAccess(customer) !== "no_company") {
    redirect(`/${countryCode}/account`)
  }

  const inviteToken = typeof invite === "string" && invite ? invite : null
  const inviteState = resolveInviteState(
    inviteToken ? await lookupWholesaleInvite(inviteToken) : null,
    customer?.email
  )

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
        {inviteState.status === "invited" && (
          <div
            role="status"
            className="space-y-2 border border-mist bg-paper-deep p-6"
          >
            <h2 className="display text-2xl text-ink">{t("inviteTitle")}</h2>
            <p className="text-sm text-ink">{t("inviteNotice")}</p>
            <p className="text-sm text-ink">{t("inviteRequired")}</p>
          </div>
        )}
        {inviteState.status === "expired" && (
          <p role="status" className="text-sm text-ember">
            {t("inviteExpired")}
          </p>
        )}
        {inviteState.status === "invalid" && (
          <p role="status" className="text-sm text-ember">
            {t("inviteInvalid")}
          </p>
        )}
        {inviteState.status === "otherEmail" && (
          <p role="status" className="text-sm text-ember">
            {t("inviteOtherEmail")}
          </p>
        )}
        <ApplicationForm
          countryCode={countryCode}
          invite={inviteToken}
          invitedEmail={
            inviteState.status === "invited" ? inviteState.email : null
          }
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
