import { ensureCompanyShippingAddress } from "@/lib/data/customer"
import AddAddress from "@/modules/account/components/address-card/add-address"
import EditAddress from "@/modules/account/components/address-card/edit-address-modal"
import type { B2BCustomer } from "@/types/global"
import type { HttpTypes } from "@medusajs/types"
import { notFound } from "next/navigation"

type AddressBookProps = {
  customer: B2BCustomer
  regions: HttpTypes.StoreRegion[]
  countryCode: string
}

export default async function AddressBook({
  customer,
  regions,
  countryCode,
}: AddressBookProps) {
  const regionFor = (code: string) =>
    regions.find((region) =>
      region.countries?.some((country) => country.iso_2 === code.toLowerCase())
    )
  const region = regionFor(countryCode)
  if (!region) notFound()

  const owner = await ensureCompanyShippingAddress(customer)

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 [overflow-wrap:anywhere]">
      <AddAddress region={region} />
      {owner.addresses?.map((address) => (
        <EditAddress
          key={address.id}
          region={regionFor(address.country_code || countryCode) ?? region}
          address={address}
          isActive={address.is_default_shipping}
        />
      ))}
    </div>
  )
}
