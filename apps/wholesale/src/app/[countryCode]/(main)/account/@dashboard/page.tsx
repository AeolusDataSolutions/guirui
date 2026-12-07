import { retrieveCustomer } from "@/lib/data/customer"
import { listOrders } from "@/lib/data/orders"
import { canSeeCatalog, safeReturnPath } from "@/lib/util/catalog-access"
import { companyAccess } from "@/lib/util/company-status"
import ApplicationStatus from "@/modules/account/components/application-status"
import Overview from "@/modules/account/components/overview"
import FaireDirectLink from "@/modules/common/components/faire-direct-link"
import { getTranslations } from "next-intl/server"
import { redirect } from "next/navigation"

export async function generateMetadata() {
  const t = await getTranslations("AccountNav")
  return { title: t("account") }
}

export default async function OverviewTemplate({
  params,
  searchParams,
}: {
  params: Promise<{ countryCode: string }>
  searchParams: Promise<{ application?: string; next?: string | string[] }>
}) {
  const [{ countryCode }, customer, { application, next }] = await Promise.all([
    params,
    retrieveCustomer(),
    searchParams,
  ])
  if (!customer) return null

  const access = companyAccess(customer)
  const returnTo = safeReturnPath(next)
  if (returnTo && canSeeCatalog(access)) redirect(returnTo)

  const orders =
    access === "approved" ? await listOrders().catch(() => null) : null

  return (
    <>
      <ApplicationStatus
        access={access}
        received={application === "received"}
        firstName={customer.first_name}
        countryCode={countryCode}
      />
      <FaireDirectLink className="mb-4" />
      {access === "approved" && (
        <Overview customer={customer} orders={orders} />
      )}
    </>
  )
}
