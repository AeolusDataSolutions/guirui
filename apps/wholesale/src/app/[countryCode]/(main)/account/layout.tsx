import { retrieveCustomer } from "@/lib/data/customer"
import { companyAccess } from "@/lib/util/company-status"
import { redirect } from "next/navigation"

export const metadata = { robots: { index: false, follow: false } }

export default async function AccountPageLayout({
  dashboard,
  login,
  params,
}: {
  dashboard: React.ReactNode
  login: React.ReactNode
  params: Promise<{ countryCode: string }>
}) {
  const [{ countryCode }, customer] = await Promise.all([
    params,
    retrieveCustomer(),
  ])

  if (companyAccess(customer) === "no_company")
    redirect(`/${countryCode}/apply`)

  return <>{customer ? dashboard : login}</>
}
