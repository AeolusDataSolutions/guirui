"use client"
import { setAddresses } from "@lib/data/cart"
import useToggleState from "@lib/hooks/use-toggle-state"
import compareAddresses from "@lib/util/compare-addresses"
import { HttpTypes } from "@medusajs/types"
import {
  EditorialDivider,
  EditorialStepHeader,
} from "@modules/checkout/components/editorial-controls"
import Spinner from "@modules/common/icons/spinner"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useActionState } from "react"
import BillingAddress from "../billing_address"
import ErrorMessage from "../error-message"
import ShippingAddress from "../shipping-address"
import { SubmitButton } from "../submit-button"

const Addresses = ({
  cart,
  customer,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
}) => {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const isOpen = searchParams.get("step") === "address"

  const { state: sameAsBilling, toggle: toggleSameAsBilling } = useToggleState(
    cart?.shipping_address && cart?.billing_address
      ? compareAddresses(cart?.shipping_address, cart?.billing_address)
      : true
  )

  const handleEdit = () => {
    router.push(pathname + "?step=address")
  }

  const [message, formAction] = useActionState(setAddresses, null)

  return (
    <section className="bg-paper">
      <EditorialStepHeader
        title="Shipping Address"
        isComplete={!isOpen}
        showEdit={!isOpen && !!cart?.shipping_address}
        onEdit={handleEdit}
        editTestId="edit-address-button"
      />
      {isOpen ? (
        <form action={formAction}>
          <div className="pb-8">
            <ShippingAddress
              customer={customer}
              checked={sameAsBilling}
              onChange={toggleSameAsBilling}
              cart={cart}
            />

            {!sameAsBilling && (
              <div>
                <h3 className="editorial-heading font-serif text-xl small:text-2xl text-ink pb-5 pt-8">
                  Billing address
                </h3>

                <BillingAddress cart={cart} />
              </div>
            )}
            <SubmitButton className="mt-6" data-testid="submit-address-button">
              Continue to delivery
            </SubmitButton>
            <ErrorMessage error={message} data-testid="address-error-message" />
          </div>
        </form>
      ) : (
        <div className="font-sans text-sm text-ink-soft">
          {cart && cart.shipping_address ? (
            <div className="grid grid-cols-1 xsmall:grid-cols-3 gap-6 w-full">
              <div
                className="flex flex-col gap-0.5"
                data-testid="shipping-address-summary"
              >
                <p className="label-eyebrow mb-1.5">Shipping Address</p>
                <p className="font-medium text-ink">
                  {cart.shipping_address.first_name}{" "}
                  {cart.shipping_address.last_name}
                </p>
                <p>
                  {cart.shipping_address.address_1}{" "}
                  {cart.shipping_address.address_2}
                </p>
                <p>
                  {cart.shipping_address.postal_code},{" "}
                  {cart.shipping_address.city}
                </p>
                <p>{cart.shipping_address.country_code?.toUpperCase()}</p>
              </div>

              <div
                className="flex flex-col gap-0.5"
                data-testid="shipping-contact-summary"
              >
                <p className="label-eyebrow mb-1.5">Contact</p>
                {cart.shipping_address.phone && (
                  <p>{cart.shipping_address.phone}</p>
                )}
                <p className="break-words">{cart.email}</p>
              </div>

              <div
                className="flex flex-col gap-0.5"
                data-testid="billing-address-summary"
              >
                <p className="label-eyebrow mb-1.5">Billing Address</p>

                {sameAsBilling ? (
                  <p>Billing and delivery address are the same.</p>
                ) : (
                  <>
                    <p className="font-medium text-ink">
                      {cart.billing_address?.first_name}{" "}
                      {cart.billing_address?.last_name}
                    </p>
                    <p>
                      {cart.billing_address?.address_1}{" "}
                      {cart.billing_address?.address_2}
                    </p>
                    <p>
                      {cart.billing_address?.postal_code},{" "}
                      {cart.billing_address?.city}
                    </p>
                    <p>{cart.billing_address?.country_code?.toUpperCase()}</p>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div>
              <Spinner />
            </div>
          )}
        </div>
      )}
      <EditorialDivider className="mt-8" />
    </section>
  )
}

export default Addresses
