import {
  ensureCompanyShippingAddress,
  retrieveCustomer,
} from "@/lib/data/customer"
import { getRegion } from "@/lib/data/regions"
import AddressBook from "@/modules/account/components/address-book"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Addresses",
  description: "View your addresses",
}

export default async function Addresses(props: {
  params: Promise<{ countryCode: string }>
}) {
  const params = await props.params
  const { countryCode } = params
  const customer = await retrieveCustomer()
  const region = await getRegion(countryCode)

  if (!customer || !region) {
    notFound()
  }

  const resolvedCustomer = await ensureCompanyShippingAddress(customer)

  return (
    <div className="w-full" data-testid="addresses-page-wrapper">
      <div className="mb-8 flex flex-col gap-y-2 border-b border-mist pb-6">
        <h1 className="display text-storefront-section small:text-storefront-display">
          Shipping addresses
        </h1>
        <p className="mt-1 max-w-2xl font-sans text-sm leading-relaxed text-ink-soft">
          View and update your shipping addresses, you can add as many as you
          like. Saving your addresses will make them available during checkout.
        </p>
      </div>
      <AddressBook customer={resolvedCustomer} region={region} />
    </div>
  )
}
