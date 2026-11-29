import ChevronDown from "@modules/common/icons/chevron-down"
import { Eyebrow } from "@modules/common/components/label"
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
            <Eyebrow>Overview</Eyebrow>
            <h1
              className="editorial-heading text-3xl small:text-4xl mt-1"
              data-testid="welcome-message"
              data-value={customer?.first_name}
            >
              Hello {customer?.first_name}
            </h1>
          </div>
          <span className="font-sans text-xs text-ink-soft">
            Signed in as:{" "}
            <span
              className="font-mono text-ink"
              data-testid="customer-email"
              data-value={customer?.email}
            >
              {customer?.email}
            </span>
          </span>
        </div>
        <div className="flex flex-col py-8">
          <div className="flex flex-col gap-y-8 flex-1">
            <div className="grid grid-cols-2 gap-4 max-w-xl">
              <div className="bg-paper-light border border-mist p-5 flex flex-col gap-y-2">
                <h2 className="label-eyebrow">Profile</h2>
                <div className="flex items-baseline gap-x-2">
                  <span
                    className="font-serif text-3xl text-ink leading-none tabular-nums"
                    data-testid="customer-profile-completion"
                    data-value={getProfileCompletion(customer)}
                  >
                    {getProfileCompletion(customer)}%
                  </span>
                  <span className="font-mono text-[11px] uppercase tracking-label text-ink-muted">
                    Completed
                  </span>
                </div>
              </div>

              <div className="bg-paper-light border border-mist p-5 flex flex-col gap-y-2">
                <h2 className="label-eyebrow">Addresses</h2>
                <div className="flex items-baseline gap-x-2">
                  <span
                    className="font-serif text-3xl text-ink leading-none tabular-nums"
                    data-testid="addresses-count"
                    data-value={customer?.addresses?.length || 0}
                  >
                    {customer?.addresses?.length || 0}
                  </span>
                  <span className="font-mono text-[11px] uppercase tracking-label text-ink-muted">
                    Saved
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-y-4">
              <h2 className="editorial-heading text-2xl">Recent orders</h2>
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
                          className="block bg-paper-light border border-mist hover:border-ink transition-colors p-5"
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
                                {new Date(order.created_at).toDateString()}
                              </span>
                              <span
                                className="font-mono text-ink tabular-nums"
                                data-testid="order-id"
                                data-value={order.display_id}
                              >
                                #{order.display_id}
                              </span>
                              <span
                                className="font-mono text-ink tabular-nums"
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
                                Go to order #{order.display_id}
                              </span>
                              <ChevronDown className="-rotate-90" />
                            </span>
                          </div>
                        </LocalizedClientLink>
                      </li>
                    )
                  })
                ) : (
                  <li className="bg-paper-light border border-mist p-6 text-sm text-ink-soft">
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
