import { HttpTypes } from "@medusajs/types"
import { Text } from "@medusajs/ui"

type BillingDetailsProps = {
  order: HttpTypes.StoreOrder
}

const BillingDetails = ({ order }: BillingDetailsProps) => {
  const billingAddress = order.billing_address
  if (!billingAddress) {
    return null
  }

  const cityProvince = [
    billingAddress.postal_code,
    billingAddress.city,
    billingAddress.province,
  ]
    .filter(Boolean)
    .join(", ")

  return (
    <section data-testid="billing-details">
      <h2 className="editorial-heading mb-6 text-storefront-mobile-heading">
        Billing
      </h2>
      <div
        className="flex flex-col gap-1"
        data-testid="billing-address-summary"
      >
        <Text className="label-eyebrow mb-1">Billing Address</Text>
        {billingAddress.company && (
          <Text className="font-sans text-sm font-medium text-ink">
            {billingAddress.company}
          </Text>
        )}
        {(billingAddress.first_name || billingAddress.last_name) && (
          <Text className="font-sans text-sm text-ink-soft">
            {[billingAddress.first_name, billingAddress.last_name]
              .filter(Boolean)
              .join(" ")}
          </Text>
        )}
        {billingAddress.phone && (
          <Text className="font-sans text-sm text-ink-soft">
            {billingAddress.phone}
          </Text>
        )}
        {(billingAddress.address_1 || billingAddress.address_2) && (
          <Text className="font-sans text-sm text-ink-soft">
            {[billingAddress.address_1, billingAddress.address_2]
              .filter(Boolean)
              .join(" ")}
          </Text>
        )}
        {cityProvince && (
          <Text className="font-sans text-sm text-ink-soft">
            {cityProvince}
          </Text>
        )}
        {billingAddress.country_code && (
          <Text className="font-sans text-sm text-ink-soft">
            {billingAddress.country_code.toUpperCase()}
          </Text>
        )}
      </div>
    </section>
  )
}

export default BillingDetails
