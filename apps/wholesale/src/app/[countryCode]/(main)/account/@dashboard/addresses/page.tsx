import { retrieveCustomer } from "@/lib/data/customer"
import { listRegions } from "@/lib/data/regions"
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
  const [{ countryCode }, customer, regions] = await Promise.all([
    props.params,
    retrieveCustomer(),
    listRegions(),
  ])

  if (!customer) {
    notFound()
  }

  return (
    <div className="w-full" data-testid="addresses-page-wrapper">
      <div className="mb-8 flex flex-col gap-y-4">
        <h1 className="editorial-heading text-storefront-mobile-heading small:text-storefront-section">
          Shipping Addresses
        </h1>
        <p className="text-base-regular">
          Save shipping addresses here to use them at checkout.
        </p>
      </div>
      <AddressBook
        customer={customer}
        regions={regions}
        countryCode={countryCode}
      />
    </div>
  )
}
