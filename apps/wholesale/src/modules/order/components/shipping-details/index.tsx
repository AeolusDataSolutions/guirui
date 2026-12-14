import { convertToLocale } from "@/lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { Text } from "@medusajs/ui"
import ShippingAddressMap from "../shipping-address-map"

type ShippingDetailsProps = {
  order: HttpTypes.StoreOrder
  /** "stacked" lays address, contact and method in one column for narrow cards. */
  layout?: "columns" | "stacked"
  /** Show the embedded delivery address map (used on order confirmation). */
  showMap?: boolean
}

const ShippingDetails = ({
  order,
  layout = "columns",
  showMap = false,
}: ShippingDetailsProps) => {
  const stacked = layout === "stacked"
  const shippingAddress = order.shipping_address
  const shippingMethod = order.shipping_methods?.[0] as
    | (HttpTypes.StoreOrderShippingMethod & { name?: string })
    | undefined

  if (!shippingAddress && !shippingMethod) {
    return null
  }

  const cityProvince = [
    shippingAddress?.postal_code,
    shippingAddress?.city,
    shippingAddress?.province,
  ]
    .filter(Boolean)
    .join(", ")

  return (
    <div
      className={stacked ? undefined : "border-b border-mist pb-8"}
      data-testid="shipping-details"
    >
      <h2 className="editorial-heading mb-5 text-storefront-mobile-heading">
        Delivery
      </h2>
      {showMap && <ShippingAddressMap address={shippingAddress} />}
      <div
        className={
          stacked
            ? "grid grid-cols-1 gap-6"
            : "grid grid-cols-1 gap-6 small:grid-cols-3"
        }
      >
        {shippingAddress && (
          <div
            className="flex flex-col gap-1"
            data-testid="shipping-address-summary"
          >
            <Text className="label-eyebrow mb-1">Shipping Address</Text>
            {shippingAddress.company && (
              <Text className="font-sans text-sm font-medium text-ink">
                {shippingAddress.company}
              </Text>
            )}
            {(shippingAddress.first_name || shippingAddress.last_name) && (
              <Text className="font-sans text-sm text-ink-soft">
                {[shippingAddress.first_name, shippingAddress.last_name]
                  .filter(Boolean)
                  .join(" ")}
              </Text>
            )}
            {(shippingAddress.address_1 || shippingAddress.address_2) && (
              <Text className="font-sans text-sm text-ink-soft">
                {[shippingAddress.address_1, shippingAddress.address_2]
                  .filter(Boolean)
                  .join(" ")}
              </Text>
            )}
            {cityProvince && (
              <Text className="font-sans text-sm text-ink-soft">
                {cityProvince}
              </Text>
            )}
            {shippingAddress.country_code && (
              <Text className="font-sans text-sm text-ink-soft">
                {shippingAddress.country_code.toUpperCase()}
              </Text>
            )}
          </div>
        )}

        {/* Stacked (confirmation page): the header already shows the email,
            so contact only appears when there is a phone number. */}
        {(!stacked || shippingAddress?.phone) && (
          <div
            className="flex flex-col gap-1"
            data-testid="shipping-contact-summary"
          >
            <Text className="label-eyebrow mb-1">Contact</Text>
            {shippingAddress?.phone && (
              <Text className="font-sans text-sm text-ink-soft">
                {shippingAddress.phone}
              </Text>
            )}
            {!stacked && order.email && (
              <Text className="font-sans text-sm text-ink-soft">
                {order.email}
              </Text>
            )}
          </div>
        )}

        {shippingMethod && (
          <div
            className="flex flex-col gap-1"
            data-testid="shipping-method-summary"
          >
            <Text className="label-eyebrow mb-1">Method</Text>
            <Text className="font-sans text-sm text-ink-soft">
              {shippingMethod.name} (
              {convertToLocale({
                amount: shippingMethod.total ?? 0,
                currency_code: order.currency_code,
              })}
              )
            </Text>
          </div>
        )}
      </div>
    </div>
  )
}

export default ShippingDetails
