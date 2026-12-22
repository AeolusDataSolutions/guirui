import { sdk } from "@/lib/config"
import { getAuthHeaders } from "@/lib/data/cookies"
import { retrieveCustomer } from "@/lib/data/customer"
import { buildCustomerAddressFromCompany, shouldSeedCompanyAddress } from "@/lib/util/company-address"
import type { StoreCompanyResponse } from "@/types"
import type { B2BCustomer } from "@/types/global"
import { getRegion, listRegions } from "@/lib/data/regions"
import AddressBook from "@/modules/account/components/address-book"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Addresses",
  description: "View your addresses",
}

// Suggest application details in the editor. Only an explicit Save creates an address.
async function companySuggestion(customer: B2BCustomer) {
  const companyId = customer.employee?.company_id
  if (!companyId || customer.addresses?.length || customer.metadata?.company_address_seeded) {
    return null
  }
  const headers = await getAuthHeaders()
  if (!("authorization" in headers)) return null
  const company = await sdk.client
    .fetch<StoreCompanyResponse>(`/store/companies/${companyId}`, {
      query: { fields: "id,name,address,city,state,zip,country,phone" },
      headers,
      cache: "no-store",
    })
    .then((response) => response.company)
    .catch(() => null)
  return shouldSeedCompanyAddress(customer, company)
    ? buildCustomerAddressFromCompany(customer, company)
    : null
}

export default async function Addresses(props: {
  params: Promise<{ countryCode: string }>
}) {
  const params = await props.params
  const { countryCode } = params
  const [customer, region, regions] = await Promise.all([
    retrieveCustomer(),
    getRegion(countryCode),
    // Only used to match saved addresses from the other market.
    listRegions().catch(() => []),
  ])

  if (!customer || !region) {
    notFound()
  }

  const suggestion = await companySuggestion(customer)

  return (
    <div className="w-full" data-testid="addresses-page-wrapper">
      <div className="mb-8 flex flex-col gap-y-2 border-b border-mist pb-6">
        <h1 className="display text-storefront-section small:text-storefront-display">
          Shipping addresses
        </h1>
        <p className="mt-1 max-w-2xl font-sans text-sm leading-relaxed text-ink-soft">
          Save shipping addresses here to use them at checkout.
        </p>
      </div>
      <AddressBook
        customer={customer}
        region={region}
        regions={regions}
        suggestion={suggestion}
      />
    </div>
  )
}
