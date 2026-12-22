import { Suspense } from "react"

import { brand, isStaging } from "@lib/brand"
import { listLocales } from "@lib/data/locales"
import { getLocale } from "@lib/data/locale-actions"
import { listRegions } from "@lib/data/regions"
import { primaryNav } from "@lib/navigation"
import { shippingPolicy } from "@lib/policies"
import { normalizeCountryCode } from "@lib/util/seo"
import { wholesaleUrl } from "@lib/wholesale-url"
import { User } from "@medusajs/icons"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Wordmark from "@modules/common/components/wordmark"
import AutoHideHeader from "@modules/layout/components/auto-hide-header"
import CartButton from "@modules/layout/components/cart-button"
import { CartLink } from "@modules/layout/components/cart-dropdown"
import Search from "@modules/layout/components/search"
import SideMenu from "@modules/layout/components/side-menu"

export default async function Nav({ countryCode }: { countryCode?: string } = {}) {
  const resolvedCountry = normalizeCountryCode(countryCode)
  const [regions, locales, currentLocale] = await Promise.all([
    listRegions(),
    listLocales(),
    getLocale(),
  ])
  const activeRegion =
    regions?.find((region) =>
      region.countries?.some(
        (country) => country.iso_2?.toLowerCase() === resolvedCountry
      )
    ) ?? regions?.[0]

  const { usd, cad } = shippingPolicy.freeShippingThreshold

  return (
    <AutoHideHeader>
      <div className="bg-ink text-paper">
        <div className="content-container flex h-8 items-center justify-between gap-3 text-xs small:grid small:grid-cols-[1fr_auto_1fr]">
          <a
            href={wholesaleUrl("/account", resolvedCountry)}
            className="whitespace-nowrap underline-offset-4 hover:underline small:justify-self-start"
          >
            Wholesale login
          </a>
          <p className="truncate text-center">
            {isStaging
              ? "Staging · test payments only"
              : `Free shipping over $${usd} USD / $${cad} CAD`}
          </p>
          <span className="hidden small:block" aria-hidden="true" />
        </div>
      </div>

      <header className="relative h-16 border-b border-mist bg-paper">
        <nav
          aria-label="Main navigation"
          className="content-container flex h-full items-center justify-between text-sm small:grid small:grid-cols-[1fr_auto_1fr]"
        >
          <div className="flex h-full items-center gap-1">
            <div className="h-full small:hidden">
              <SideMenu
                regions={regions}
                locales={locales}
                currentLocale={currentLocale}
              />
            </div>
            <LocalizedClientLink
              href="/"
              className="inline-flex min-h-11 items-center"
              data-testid="nav-store-link"
              aria-label={`${brand.name} home`}
            >
              <Wordmark className="w-[88px] xsmall:w-28 small:w-[130px]" />
            </LocalizedClientLink>
          </div>

          <ul className="hidden items-center gap-5 small:flex medium:gap-6">
            {primaryNav.map(({ href, label }) => (
              <li key={href}>
                <LocalizedClientLink
                  href={href}
                  className="inline-flex min-h-11 items-center whitespace-nowrap underline-offset-4 hover:text-matcha hover:underline"
                >
                  {label}
                </LocalizedClientLink>
              </li>
            ))}
          </ul>

          <div className="flex h-full items-center justify-end small:gap-2">
            <Search
              regionId={activeRegion?.id}
              currencyCode={activeRegion?.currency_code}
            />
            <LocalizedClientLink
              className="nav-icon"
              href="/account"
              data-testid="nav-account-link"
              aria-label="Account"
            >
              <User className="h-5 w-5" aria-hidden="true" />
            </LocalizedClientLink>
            <Suspense fallback={<CartLink count={0} />}>
              <CartButton countryCode={countryCode} />
            </Suspense>
          </div>
        </nav>
      </header>
    </AutoHideHeader>
  )
}
