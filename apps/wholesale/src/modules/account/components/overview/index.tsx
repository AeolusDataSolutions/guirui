import { useTranslations } from "next-intl"
import OrderCard from "@/modules/account/components/order-card"
import PreviouslyPurchasedProducts from "@/modules/account/components/previously-purchased"
import { B2BCustomer } from "@/types/global"
import { HttpTypes } from "@medusajs/types"

type OverviewProps = {
  customer: B2BCustomer | null
  orders: HttpTypes.StoreOrder[] | null
  region?: HttpTypes.StoreRegion | null
}

const Overview = ({ customer, orders }: OverviewProps) => {
  const t = useTranslations()
  return (
    <div data-testid="overview-page-wrapper">
      <div className="hidden small:block">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-mist pb-6">
          <h1
            className="display mt-1 text-storefront-section small:text-storefront-display"
            data-testid="welcome-message"
            data-value={customer?.first_name}
          >
            {t("AccountNav.greeting", { name: customer?.first_name ?? "" })}
          </h1>
          <span className="font-sans text-xs text-ink-soft">
            {t("AccountOverview.signedIn", { email: customer?.email ?? "" })}
          </span>
        </div>
        <div className="flex flex-col py-8">
          <div className="flex flex-1 flex-col gap-y-12">
            <div className="grid max-w-xl grid-cols-2 gap-4">
              <div className="flex flex-col gap-y-2 bg-paper-deep p-5">
                <h2 className="label-eyebrow">{t("AccountNav.profile")}</h2>
                <div className="flex items-baseline gap-x-2">
                  <span
                    className="font-serif text-3xl leading-none tabular-nums text-ink"
                    data-testid="customer-profile-completion"
                    data-value={getProfileCompletion(customer)}
                  >
                    {getProfileCompletion(customer)}%
                  </span>
                  <span className="label-eyebrow">
                    {t("AccountOverview.completed")}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-y-2 bg-paper-deep p-5">
                <h2 className="label-eyebrow">{t("AccountNav.addresses")}</h2>
                <div className="flex items-baseline gap-x-2">
                  <span
                    className="font-serif text-3xl leading-none tabular-nums text-ink"
                    data-testid="addresses-count"
                    data-value={customer?.addresses?.length || 0}
                  >
                    {customer?.addresses?.length || 0}
                  </span>
                  <span className="label-eyebrow">
                    {t("AccountOverview.saved")}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-y-4">
              <h2 className="editorial-heading text-storefront-mobile-heading">
                {t("AccountOverview.recentOrders")}
              </h2>
              <div
                className="flex flex-col gap-y-2"
                data-testid="orders-wrapper"
              >
                {orders && orders.length > 0 ? (
                  orders
                    .slice(0, 5)
                    .map((order) => <OrderCard order={order} key={order.id} />)
                ) : (
                  <span data-testid="no-orders-message">
                    {t("AccountOverview.noRecentOrders")}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-y-4">
              <h2 className="editorial-heading text-storefront-mobile-heading">
                {t("AccountOverview.previouslyPurchased")}
              </h2>
              <div
                className="flex flex-col gap-y-2"
                data-testid="previously-purchased-items-wrapper"
              >
                {orders && orders.length > 0 ? (
                  <PreviouslyPurchasedProducts orders={orders} />
                ) : (
                  <span data-testid="no-previously-purchased-items-message">
                    {t("AccountOverview.noPreviousPurchases")}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

const getProfileCompletion = (customer: B2BCustomer | null) => {
  let count = 0

  if (!customer) {
    return 0
  }

  if (customer.email) {
    count++
  }

  if (customer.first_name && customer.last_name) {
    count++
  }

  if (customer.phone) {
    count++
  }

  const billingAddress = customer.addresses?.find(
    (addr) => addr.is_default_billing
  )

  if (billingAddress) {
    count++
  }

  return (count / 4) * 100
}

export default Overview
