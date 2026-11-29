"use client"

import { ArrowRightOnRectangle } from "@medusajs/icons"
import { clx } from "@modules/common/components/ui"
import { useParams, usePathname } from "next/navigation"

import { signout } from "@lib/data/customer"
import { isSubscriptionsEnabled } from "@lib/util/subscriptions"
import { HttpTypes } from "@medusajs/types"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ChevronDown from "@modules/common/icons/chevron-down"
import MapPin from "@modules/common/icons/map-pin"
import Package from "@modules/common/icons/package"
import Refresh from "@modules/common/icons/refresh"
import User from "@modules/common/icons/user"

const AccountNav = ({
  customer,
}: {
  customer: HttpTypes.StoreCustomer | null
}) => {
  const route = usePathname()
  const { countryCode } = useParams() as { countryCode: string }

  const subscriptionsEnabled = isSubscriptionsEnabled()

  const handleLogout = async () => {
    await signout(countryCode)
  }

  return (
    <div>
      <div className="small:hidden" data-testid="mobile-account-nav">
        {route !== `/${countryCode}/account` ? (
          <LocalizedClientLink
            href="/account"
            className="inline-flex items-center gap-x-2 font-mono text-xs uppercase tracking-label text-ink-soft hover:text-ink py-2 transition-colors"
            data-testid="account-main-link"
          >
            <>
              <ChevronDown className="transform rotate-90" />
              <span>Account</span>
            </>
          </LocalizedClientLink>
        ) : (
          <>
            <div className="mb-5">
              <Eyebrow>Account</Eyebrow>
              <div className="editorial-heading text-2xl mt-1">
                Hello {customer?.first_name}
              </div>
            </div>
            <div className="bg-paper-light border border-mist">
              <ul className="divide-y divide-mist">
                <li>
                  <LocalizedClientLink
                    href="/account/profile"
                    className="flex items-center justify-between py-4 px-5 text-sm text-ink hover:bg-paper-deep/40 transition-colors"
                    data-testid="profile-link"
                  >
                    <>
                      <div className="flex items-center gap-x-3 text-ink-soft">
                        <User size={18} />
                        <span className="text-ink">Profile</span>
                      </div>
                      <ChevronDown className="transform -rotate-90 text-ink-muted" />
                    </>
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    href="/account/addresses"
                    className="flex items-center justify-between py-4 px-5 text-sm text-ink hover:bg-paper-deep/40 transition-colors"
                    data-testid="addresses-link"
                  >
                    <>
                      <div className="flex items-center gap-x-3 text-ink-soft">
                        <MapPin size={18} />
                        <span className="text-ink">Addresses</span>
                      </div>
                      <ChevronDown className="transform -rotate-90 text-ink-muted" />
                    </>
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    href="/account/orders"
                    className="flex items-center justify-between py-4 px-5 text-sm text-ink hover:bg-paper-deep/40 transition-colors"
                    data-testid="orders-link"
                  >
                    <div className="flex items-center gap-x-3 text-ink-soft">
                      <Package size={18} />
                      <span className="text-ink">Orders</span>
                    </div>
                    <ChevronDown className="transform -rotate-90 text-ink-muted" />
                  </LocalizedClientLink>
                </li>
                {subscriptionsEnabled && (
                  <li>
                    <LocalizedClientLink
                      href="/account/subscriptions"
                      className="flex items-center justify-between py-4 px-5 text-sm text-ink hover:bg-paper-deep/40 transition-colors"
                      data-testid="subscriptions-link"
                    >
                      <div className="flex items-center gap-x-3 text-ink-soft">
                        <Refresh size={18} />
                        <span className="text-ink">Subscriptions</span>
                      </div>
                      <ChevronDown className="transform -rotate-90 text-ink-muted" />
                    </LocalizedClientLink>
                  </li>
                )}
                <li>
                  <LocalizedClientLink
                    href="/account/returns"
                    className="flex items-center justify-between py-4 px-5 text-sm text-ink hover:bg-paper-deep/40 transition-colors"
                    data-testid="returns-link"
                  >
                    <div className="flex items-center gap-x-3 text-ink-soft">
                      <Refresh size={18} />
                      <span className="text-ink">Returns & help</span>
                    </div>
                    <ChevronDown className="transform -rotate-90 text-ink-muted" />
                  </LocalizedClientLink>
                </li>
                <li>
                  <button
                    type="button"
                    className="flex items-center justify-between py-4 px-5 w-full text-sm text-ink-soft hover:text-ink hover:bg-paper-deep/40 transition-colors"
                    onClick={handleLogout}
                    data-testid="logout-button"
                  >
                    <div className="flex items-center gap-x-3">
                      <ArrowRightOnRectangle />
                      <span>Log out</span>
                    </div>
                    <ChevronDown className="transform -rotate-90 text-ink-muted" />
                  </button>
                </li>
              </ul>
            </div>
          </>
        )}
      </div>
      <div className="hidden small:block" data-testid="account-nav">
        <div className="bg-paper-light border border-mist p-6">
          <div className="pb-4 mb-4 border-b border-mist">
            <Eyebrow>Member</Eyebrow>
            <h3 className="editorial-heading text-xl mt-1">Account</h3>
          </div>
          <nav aria-label="Account navigation">
            <ul className="flex mb-0 justify-start items-start flex-col gap-y-3 text-sm">
              <li className="w-full">
                <AccountNavLink
                  href="/account"
                  route={route!}
                  data-testid="overview-link"
                >
                  Overview
                </AccountNavLink>
              </li>
              <li className="w-full">
                <AccountNavLink
                  href="/account/profile"
                  route={route!}
                  data-testid="profile-link"
                >
                  Profile
                </AccountNavLink>
              </li>
              <li className="w-full">
                <AccountNavLink
                  href="/account/addresses"
                  route={route!}
                  data-testid="addresses-link"
                >
                  Addresses
                </AccountNavLink>
              </li>
              <li className="w-full">
                <AccountNavLink
                  href="/account/orders"
                  route={route!}
                  data-testid="orders-link"
                >
                  Orders
                </AccountNavLink>
              </li>
              {subscriptionsEnabled && (
                <li className="w-full">
                  <AccountNavLink
                    href="/account/subscriptions"
                    route={route!}
                    data-testid="subscriptions-link-desktop"
                  >
                    Subscriptions
                  </AccountNavLink>
                </li>
              )}
              <li className="w-full">
                <AccountNavLink
                  href="/account/returns"
                  route={route!}
                  data-testid="returns-link-desktop"
                >
                  Returns & help
                </AccountNavLink>
              </li>
              <li className="w-full pt-3 mt-1 border-t border-mist">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="font-mono text-[11px] uppercase tracking-label text-ink-muted hover:text-ink transition-colors"
                  data-testid="logout-button"
                >
                  Log out
                </button>
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </div>
  )
}

type AccountNavLinkProps = {
  href: string
  route: string
  children: React.ReactNode
  "data-testid"?: string
}

const AccountNavLink = ({
  href,
  route,
  children,
  "data-testid": dataTestId,
}: AccountNavLinkProps) => {
  const { countryCode }: { countryCode: string } = useParams()

  const active = route.split(countryCode)[1] === href
  return (
    <LocalizedClientLink
      href={href}
      className={clx(
        "block py-1 text-ink-soft hover:text-ink transition-colors",
        {
          "text-matcha font-medium border-l-2 border-matcha pl-3 -ml-3": active,
        }
      )}
      data-testid={dataTestId}
    >
      {children}
    </LocalizedClientLink>
  )
}

export default AccountNav
