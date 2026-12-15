import { formatOrderNumber } from "@lib/util/order-number"
import LocalDate from "@modules/common/components/local-date"
import ChevronDown from "@modules/common/icons/chevron-down"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"

type OverviewProps = {
  customer: HttpTypes.StoreCustomer | null
  orders: HttpTypes.StoreOrder[] | null
}

const Overview = ({ customer, orders }: OverviewProps) => {
  return (
    <div data-testid="overview-page-wrapper">
      <div className="hidden small:block">
        <div className="flex flex-wrap justify-between items-end gap-4 pb-6 border-b border-mist">
          <div>
            <h1
              className="display mt-1"
              data-testid="welcome-message"
              data-value={customer?.first_name}
            >
              Hello {customer?.first_name}
            </h1>
          </div>
          <span className="font-sans text-xs text-ink-soft">
            Signed in as:{" "}
            <span
              className="text-ink"
              data-testid="customer-email"
              data-value={customer?.email}
            >
              {customer?.email}
            </span>
          </span>
        </div>
        <div className="flex flex-col py-8">
          <div className="flex flex-col gap-y-12 flex-1">
            <div className="grid grid-cols-2 gap-4 max-w-xl">
              <div className="bg-paper-deep p-5 flex flex-col gap-y-2">
                <h2 className="label-eyebrow">Profile</h2>
                <div className="flex items-baseline gap-x-2">
                  <span
                    className="font-serif text-3xl text-ink leading-none tabular-nums"
                    data-testid="customer-profile-completion"
                    data-value={getProfileCompletion(customer)}
                  >
                    {getProfileCompletion(customer)}%
                  </span>
                  <span className="label-eyebrow">
                    Completed
                  </span>
                </div>
              </div>

              <div className="bg-paper-deep p-5 flex flex-col gap-y-2">
                <h2 className="label-eyebrow">Addresses</h2>
                <div className="flex items-baseline gap-x-2">
                  <span
                    className="font-serif text-3xl text-ink leading-none tabular-nums"
                    data-testid="addresses-count"
                    data-value={customer?.addresses?.length || 0}
                  >
                    {customer?.addresses?.length || 0}
                  </span>
                  <span className="label-eyebrow">
                    Saved
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-y-4">
              <h2 className="editorial-heading text-storefront-mobile-heading">Recent orders</h2>
              <ul
                className="flex flex-col gap-y-3"
                data-testid="orders-wrapper"
              >
                {orders && orders.length > 0 ? (
                  orders.slice(0, 5).map((order) => {
                    return (
                      <li
                        key={order.id}
                        data-testid="order-wrapper"
                        data-value={order.id}
                      >
                        <LocalizedClientLink
                          href={`/account/orders/details/${order.id}`}
                          className="block border-b border-mist px-2 py-4 hover:bg-paper-deep motion-safe:transition-colors"
                        >
                          <div className="flex justify-between items-center gap-4">
                            <div className="grid grid-cols-3 gap-x-6 gap-y-1 flex-1 text-sm">
                              <span className="label-eyebrow">Date placed</span>
                              <span className="label-eyebrow">
                                Order number
                              </span>
                              <span className="label-eyebrow">
                                Total amount
                              </span>
                              <span
                                className="font-sans text-ink"
                                data-testid="order-created-date"
                              >
                                <LocalDate value={order.created_at} />
                              </span>
                              <span
                                className="font-medium text-matcha tabular-nums"
                                data-testid="order-id"
                                data-value={formatOrderNumber(order)}
                              >
                                {formatOrderNumber(order)}
                              </span>
                              <span
                                className="text-ink tabular-nums"
                                data-testid="order-amount"
                              >
                                {convertToLocale({
                                  amount: order.total,
                                  currency_code: order.currency_code,
                                })}
                              </span>
                            </div>
                            <span
                              className="flex items-center justify-center text-ink-muted"
                              data-testid="open-order-button"
                            >
                              <span className="sr-only">
                                Go to order {formatOrderNumber(order)}
                              </span>
                              <ChevronDown className="-rotate-90" />
                            </span>
                          </div>
                        </LocalizedClientLink>
                      </li>
                    )
                  })
                ) : (
                  <li className="py-4 text-storefront-small text-ink-soft">
                    <span data-testid="no-orders-message">
                      No recent orders
                    </span>
                  </li>
                )}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

const getProfileCompletion = (customer: HttpTypes.StoreCustomer | null) => {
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
