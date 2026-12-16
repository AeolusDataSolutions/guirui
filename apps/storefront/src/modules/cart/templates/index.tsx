import ItemsTemplate from "./items"
import Summary from "./summary"
import CartStatus from "../components/cart-status"
import EmptyCartMessage from "../components/empty-cart-message"
import SignInPrompt from "../components/sign-in-prompt"
import SubscriptionCartNote from "../components/subscription-cart-note"
import type { SubscriptionOffer } from "@lib/util/subscription-types"
import { HttpTypes } from "@medusajs/types"

const CartTemplate = ({
  cart,
  customer,
  pendingReferralCode,
  subscriptionOffers = [],
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
  pendingReferralCode?: string | null
  subscriptionOffers?: SubscriptionOffer[]
}) => {
  return (
    <div className="bg-paper py-16 small:py-24">
      <div className="content-container" data-testid="cart-container">
        <CartStatus>
          {cart?.items?.length ? (
            <div className="grid grid-cols-1 small:grid-cols-[1fr_380px] gap-x-12 medium:gap-x-20 gap-y-12 items-start">
              <div className="flex flex-col gap-y-8">
                {!customer && <SignInPrompt />}
                <ItemsTemplate cart={cart} subscriptionOffers={subscriptionOffers} />
                <SubscriptionCartNote cart={cart} />
              </div>
              <div className="relative">
                <div className="flex flex-col gap-y-8 small:sticky small:top-24">
                  {cart && cart.region && (
                    <div className="bg-paper-deep p-6 small:p-8">
                      <Summary cart={cart} pendingReferralCode={pendingReferralCode} />
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div>
              <EmptyCartMessage />
            </div>
          )}
        </CartStatus>
      </div>
    </div>
  )
}

export default CartTemplate
