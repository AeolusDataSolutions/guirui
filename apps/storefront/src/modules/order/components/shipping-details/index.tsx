import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { Text } from "@modules/common/components/ui"
import ShippingAddressMap from "../shipping-address-map"

type ShippingDetailsProps = {
  order: HttpTypes.StoreOrder
  /** "stacked" lays address, contact and method in one column for narrow cards. */
  layout?: "columns" | "stacked"
}

const ShippingDetails = ({ order, layout = "columns" }: ShippingDetailsProps) => {
  const stacked = layout === "stacked"
  return (
    <div className={stacked ? undefined : "border-b border-mist pb-8"} data-testid="shipping-details">
      <h2 className="editorial-heading mb-5 text-storefront-mobile-heading">Delivery</h2>
      <ShippingAddressMap address={order.shipping_address} />
      <div
        className={
          stacked
            ? "grid grid-cols-1 gap-6"
            : "grid grid-cols-1 small:grid-cols-3 gap-6"
        }
      >
        <div className="flex flex-col gap-1" data-testid="shipping-address-summary">
          <Text className="label-eyebrow mb-1">Shipping Address</Text>
          <Text className="font-sans text-sm text-ink-soft">
            {order.shipping_address?.first_name}{" "}
            {order.shipping_address?.last_name}
          </Text>
          <Text className="font-sans text-sm text-ink-soft">
            {order.shipping_address?.address_1}{" "}
            {order.shipping_address?.address_2}
          </Text>
          <Text className="font-sans text-sm text-ink-soft">
            {order.shipping_address?.postal_code},{" "}
            {order.shipping_address?.city}
          </Text>
          <Text className="font-sans text-sm text-ink-soft">
            {order.shipping_address?.country_code?.toUpperCase()}
          </Text>
        </div>

        {/* Stacked (confirmation page): the header already shows the email,
            so contact only appears when there is a phone number. */}
        {(!stacked || order.shipping_address?.phone) && (
          <div className="flex flex-col gap-1" data-testid="shipping-contact-summary">
            <Text className="label-eyebrow mb-1">Contact</Text>
            <Text className="font-sans text-sm text-ink-soft">
              {order.shipping_address?.phone}
            </Text>
            {!stacked && (
              <Text className="font-sans text-sm text-ink-soft">{order.email}</Text>
            )}
          </div>
        )}

        <div className="flex flex-col gap-1" data-testid="shipping-method-summary">
          <Text className="label-eyebrow mb-1">Method</Text>
          <Text className="font-sans text-sm text-ink-soft">
            {(order.shipping_methods?.[0] as { name?: string })?.name} (
            {convertToLocale({
              amount: order.shipping_methods?.[0]?.total ?? 0,
              currency_code: order.currency_code,
            })}
            )
          </Text>
        </div>
      </div>
    </div>
  )
}

export default ShippingDetails
