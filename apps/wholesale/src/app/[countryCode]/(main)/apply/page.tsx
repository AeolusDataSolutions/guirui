import { retrieveCustomer } from "@/lib/data/customer"
import { listRegions } from "@/lib/data/regions"
import { lookupCafeOffer, lookupWholesaleInvite } from "@/lib/data/wholesale"
import {
  buildApplyAlternates,
  resolveApplyRobots,
} from "@/lib/util/apply-metadata"
import {
  OUTREACH_ALIAS_HEADER,
  matchOutreachAlias,
} from "@/lib/util/attribution"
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
import { headers } from "next/headers"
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
  const requestHeaders = await headers()
  const robots = resolveApplyRobots({
    isOutreachAlias: Boolean(
      matchOutreachAlias(requestHeaders.get(OUTREACH_ALIAS_HEADER))
    ),
    isStaging: process.env.NEXT_PUBLIC_DEPLOY_ENV === "staging",
  })

  return {
    title,
    description,
    ...(robots ? { robots } : {}),
    alternates: buildApplyAlternates({
      origin,
      countryCode,
      countryCodes: listCountryCodes(regions),
      defaultCountry,
    }),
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
  searchParams: Promise<{ invite?: string | string[]; offer?: string | string[] }>
}) {
  const [{ countryCode }, { invite, offer }, customer, t] = await Promise.all([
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

  // A café's own outreach link (/us|ca/apply/<token>) fills in its details.
  const offerToken =
    !inviteToken && typeof offer === "string" && offer ? offer : null
  const offerPrefill = offerToken ? await lookupCafeOffer(offerToken) : null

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
        {offerPrefill && (
          <div
            role="status"
            className="space-y-2 border border-mist bg-paper-deep p-6"
          >
            <h2 className="display text-2xl text-ink">
              {t("offerTitle", { business: offerPrefill.business_name })}
            </h2>
            <p className="text-sm text-ink">{t("offerNotice")}</p>
          </div>
        )}
        {offerToken && !offerPrefill && (
          <p role="status" className="text-sm text-ember">
            {t("offerUnavailable")}
          </p>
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
          offer={
            offerToken && offerPrefill
              ? { token: offerToken, prefill: offerPrefill }
              : null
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
