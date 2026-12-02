"use client"

import { features } from "@/lib/features"
import { signout } from "@/lib/data/customer"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import ChevronDown from "@/modules/common/icons/chevron-down"
import CalendarIcon from "@/modules/common/icons/calendar"
import FilePlus from "@/modules/common/icons/file-plus"
import MapPin from "@/modules/common/icons/map-pin"
import Package from "@/modules/common/icons/package"
import User from "@/modules/common/icons/user"
import { B2BCustomer } from "@/types/global"
import { ArrowRightOnRectangle, BuildingStorefront } from "@medusajs/icons"
import { clx } from "@medusajs/ui"
import { useTranslations } from "next-intl"
import { useParams, usePathname } from "next/navigation"

const AccountNav = ({
  customer,
  numPendingApprovals,
  showStandingOrders = false,
}: {
  customer: B2BCustomer
  numPendingApprovals: number
  showStandingOrders?: boolean
}) => {
  const route = usePathname()
  const t = useTranslations("AccountNav")

  const { countryCode } = useParams<{ countryCode: string }>()

  const handleLogout = async () => {
    await signout(countryCode)
  }

  return (
    <div>
      <div className="small:hidden" data-testid="mobile-account-nav">
        {route !== `/${countryCode}/account` ? (
          <LocalizedClientLink
            href="/account"
            className="flex items-center gap-x-2 text-small-regular py-2"
            data-testid="account-main-link"
          >
            <>
              <ChevronDown className="transform rotate-90" />
              <span>{t("account")}</span>
            </>
          </LocalizedClientLink>
        ) : (
          <>
            <div className="font-serif text-storefront-card-lg mb-4 px-8">
              {t("greeting", { name: customer.first_name ?? "" })}
            </div>
            <div className="text-base-regular">
              <ul>
                <li>
                  <LocalizedClientLink
                    href="/account/profile"
                    className="flex items-center justify-between py-4 border-b border-mist px-8"
                    data-testid="profile-link"
                  >
                    <>
                      <div className="flex items-center gap-x-2">
                        <User size={20} />
                        <span>{t("profile")}</span>
                      </div>
                      <ChevronDown className="transform -rotate-90" />
                    </>
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    href="/account/company"
                    className="flex items-center justify-between py-4 border-b border-mist px-8"
                    data-testid="company-link"
                  >
                    <>
                      <div className="flex items-center gap-x-2">
                        <BuildingStorefront width={20} />
                        <span>{t("company")}</span>
                      </div>
                      <ChevronDown className="transform -rotate-90" />
                    </>
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    href="/account/addresses"
                    className="flex items-center justify-between py-4 border-b border-mist px-8"
                    data-testid="addresses-link"
                  >
                    <>
                      <div className="flex items-center gap-x-2">
                        <MapPin size={20} />
                        <span>{t("addresses")}</span>
                      </div>
                      <ChevronDown className="transform -rotate-90" />
                    </>
                  </LocalizedClientLink>
                </li>
                <li>
                  <LocalizedClientLink
                    href="/account/orders"
                    className="flex items-center justify-between py-4 border-b border-mist px-8"
                    data-testid="orders-link"
                  >
                    <div className="flex items-center gap-x-2">
                      <Package size={20} />
                      <span>{t("orders")}</span>
                    </div>
                    <ChevronDown className="transform -rotate-90" />
                  </LocalizedClientLink>
                </li>
                {showStandingOrders && (
                  <li>
                    <LocalizedClientLink
                      href="/account/standing-orders"
                      className="flex items-center justify-between py-4 border-b border-mist px-8"
                      data-testid="standing-orders-link"
                    >
                      <div className="flex items-center gap-x-2">
                        <CalendarIcon width={20} height={20} />
                        <span>{t("standingOrders")}</span>
                      </div>
                      <ChevronDown className="transform -rotate-90" />
                    </LocalizedClientLink>
                  </li>
                )}
                {features.approvals && customer.employee?.is_admin && (
                  <li>
                    <LocalizedClientLink
                      href="/account/approvals"
                      className="flex items-center justify-between py-4 border-b border-mist px-8"
                      data-testid="approvals-link"
                    >
                      <div className="flex items-center gap-x-2">
                        <FilePlus size={16} />
                        <span>{t("approvals")}</span>
                      </div>
                      <ChevronDown className="transform -rotate-90" />
                    </LocalizedClientLink>
                  </li>
                )}
                {features.quotes && (
                  <li>
                    <LocalizedClientLink
                      href="/account/quotes"
                      className="flex items-center justify-between py-4 border-b border-mist px-8"
                      data-testid="quotes-link"
                    >
                      <div className="flex items-center gap-x-2">
                        <FilePlus size={16} />
                        <span>{t("quotes")}</span>
                      </div>
                      <ChevronDown className="transform -rotate-90" />
                    </LocalizedClientLink>
                  </li>
                )}
                <li>
                  <button
                    type="button"
                    className="flex items-center justify-between py-4 border-b border-mist px-8 w-full"
                    onClick={handleLogout}
                    data-testid="logout-button"
                  >
                    <div className="flex items-center gap-x-2">
                      <ArrowRightOnRectangle />
                      <span>{t("logOut")}</span>
                    </div>
                    <ChevronDown className="transform -rotate-90" />
                  </button>
                </li>
              </ul>
            </div>
          </>
        )}
      </div>
      <div className="hidden small:block" data-testid="account-nav">
        <div className="text-base">
          <ul className="flex mb-0 justify-start items-start flex-col gap-y-4">
            <li>
              <AccountNavLink
                href="/account"
                route={route}
                data-testid="overview-link"
              >
                {t("overview")}
              </AccountNavLink>
            </li>
            <li>
              <AccountNavLink
                href="/account/profile"
                route={route}
                data-testid="profile-link"
              >
                {t("profile")}
              </AccountNavLink>
            </li>
            <li>
              <AccountNavLink
                href="/account/company"
                route={route}
                data-testid="company-link"
              >
                {t("company")}
              </AccountNavLink>
            </li>
            <li>
              <AccountNavLink
                href="/account/addresses"
                route={route}
                data-testid="addresses-link"
              >
                {t("addresses")}
              </AccountNavLink>
            </li>
            <li>
              <AccountNavLink
                href="/account/orders"
                route={route}
                data-testid="orders-link"
              >
                {t("orders")}
              </AccountNavLink>
            </li>
            {showStandingOrders && (
              <li>
                <AccountNavLink
                  href="/account/standing-orders"
                  route={route}
                  data-testid="standing-orders-link"
                >
                  {t("standingOrders")}
                </AccountNavLink>
              </li>
            )}
            {features.approvals && customer.employee?.is_admin && (
              <li>
                <AccountNavLink
                  href="/account/approvals"
                  route={route}
                  data-testid="approvals-link"
                >
                  {t("approvals")}{" "}
                  {numPendingApprovals > 0 && (
                    <span className="bg-paper-deep text-ink text-xs px-1.5 py-px">
                      {numPendingApprovals}
                    </span>
                  )}
                </AccountNavLink>
              </li>
            )}
            {features.quotes && (
              <li>
                <AccountNavLink
                  href="/account/quotes"
                  route={route}
                  data-testid="quotes-link"
                >
                  {t("quotes")}
                </AccountNavLink>
              </li>
            )}
            <li className="text-ink-muted hover:text-ink">
              <button
                type="button"
                onClick={handleLogout}
                data-testid="logout-button"
              >
                {t("logOut")}
              </button>
            </li>
          </ul>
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
        "text-ink-muted hover:text-ink flex items-center gap-x-2",
        {
          "text-ink": active,
        }
      )}
      data-testid={dataTestId}
    >
      {children}
    </LocalizedClientLink>
  )
}

export default AccountNav
