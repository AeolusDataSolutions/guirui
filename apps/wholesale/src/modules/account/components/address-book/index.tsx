import AddAddress from "@/modules/account/components/address-card/add-address"
import EditAddress from "@/modules/account/components/address-card/edit-address-modal"
import { B2BCustomer } from "@/types/global"
import { HttpTypes } from "@medusajs/types"

type AddressBookProps = {
  customer: B2BCustomer
  region: HttpTypes.StoreRegion
  regions: HttpTypes.StoreRegion[]
  suggestion: HttpTypes.StoreCreateCustomerAddress | null
}

const AddressBook: React.FC<AddressBookProps> = ({
  customer,
  region,
  regions,
  suggestion,
}) => {
  // An address saved for another market is edited with that market's countries.
  const regionFor = (countryCode?: string | null) =>
    regions.find((candidate) =>
      candidate.countries?.some((country) => country.iso_2 === countryCode)
    ) ?? region

  return (
    <div className="w-full">
      <div className="mt-4 grid min-w-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-2">
        <AddAddress
          key={suggestion ? "suggested" : "blank"}
          region={region}
          suggestion={suggestion}
        />
        {customer.addresses.map((address) => {
          return (
            <EditAddress
              region={regionFor(address.country_code)}
              address={address}
              key={address.id}
              isActive={address.is_default_shipping}
            />
          )
        })}
      </div>
    </div>
  )
}

export default AddressBook
