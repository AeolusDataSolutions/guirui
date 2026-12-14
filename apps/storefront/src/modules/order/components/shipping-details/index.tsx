import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { Text } from "@modules/common/components/ui"
import ShippingAddressMap from "../shipping-address-map"

type ShippingDetailsProps = {
  order: HttpTypes.StoreOrder
  /** "stacked" lays address, contact and method in one column beside the map. */
  layout?: "columns" | "stacked"
  /** Show the embedded delivery address map alongside delivery details. */
  showMap?: boolean
}

const ShippingDetails = ({
  order,
  layout = "columns",
  showMap = true,
}: ShippingDetailsProps) => {
  const stacked = layout === "stacked"

  const detailsGrid = (
    <div
      className={
        stacked
          ? "grid grid-cols-1 gap-5"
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
  )

  return (
    <section
      className="border-b border-mist pb-10"
      data-testid="shipping-details"
    >
      <h2 className="editorial-heading mb-6 text-storefront-mobile-heading">
        Delivery
      </h2>
      {stacked && showMap ? (
        <div className="grid grid-cols-1 gap-8 small:grid-cols-2 small:items-start small:gap-10">
          {detailsGrid}
          <ShippingAddressMap address={order.shipping_address} />
        </div>
      ) : (
        <>
          {showMap && (
            <div className="mb-6">
              <ShippingAddressMap address={order.shipping_address} />
            </div>
          )}
          {detailsGrid}
        </>
      )}
    </section>
  )
}

export default ShippingDetails
