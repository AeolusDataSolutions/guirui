import "server-only"

import { retrieveCustomer } from "@/lib/data/customer"
import { catalogRedirect } from "@/lib/util/catalog-access"
import { companyAccess, type CompanyAccess } from "@/lib/util/company-status"
import { redirect } from "next/navigation"

/**
 * Stops anyone without a pending or approved wholesale account before a catalog
 * page loads products. The backend refuses them too; this gives them a page.
 */
export async function requireCatalogAccess(
  countryCode: string,
  path: string
): Promise<CompanyAccess> {
  const access = companyAccess(await retrieveCustomer())
  const destination = catalogRedirect(
    access,
    countryCode,
    `/${countryCode}${path}`
  )
  if (destination) redirect(destination)

  return access
}
