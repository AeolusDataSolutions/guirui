import { retrieveCustomer } from "@/lib/data/customer"
import { listOrders } from "@/lib/data/orders"
import { companyAccess } from "@/lib/util/company-status"
import ApplicationStatus from "@/modules/account/components/application-status"
import Overview from "@/modules/account/components/overview"
import { getTranslations } from "next-intl/server"

export async function generateMetadata() {
  const t = await getTranslations("AccountNav")
  return { title: t("account") }
}

export default async function OverviewTemplate({
  searchParams,
}: {
  searchParams: Promise<{ application?: string }>
}) {
  const [customer, { application }] = await Promise.all([
    retrieveCustomer(),
    searchParams,
  ])
  if (!customer) return null

  const access = companyAccess(customer)
  const orders =
    access === "approved" ? await listOrders().catch(() => null) : null

  return (
    <>
      <ApplicationStatus
        access={access}
        received={application === "received"}
      />
      {access === "approved" && (
        <Overview customer={customer} orders={orders} />
      )}
    </>
  )
}
