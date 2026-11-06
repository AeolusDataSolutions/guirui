import { Suspense } from "react"

import { brand, isStaging } from "@lib/brand"
import { listLocales } from "@lib/data/locales"
import { getLocale } from "@lib/data/locale-actions"
import { listRegions } from "@lib/data/regions"
import { primaryNav } from "@lib/navigation"
import { shippingPolicy } from "@lib/policies"
import { StoreRegion } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import AutoHideHeader from "@modules/layout/components/auto-hide-header"
import CartButton from "@modules/layout/components/cart-button"
import Search from "@modules/layout/components/search"
import SideMenu from "@modules/layout/components/side-menu"

export default async function Nav() {
  const [regions, locales, currentLocale] = await Promise.all([
    listRegions().then((regions: StoreRegion[]) => regions),
    listLocales(),
    getLocale(),
  ])

  return (
    <AutoHideHeader>
      {isStaging && (
        <p className="bg-ember text-paper font-mono text-[11px] uppercase tracking-label text-center py-1">
          Staging · test payments only · not the live store
        </p>
      )}
      <div className="bg-ink text-paper">
        <p className="content-container font-mono text-[11px] uppercase tracking-label py-2 text-center">
          {shippingPolicy.freeShippingLine.replace(/\.$/, "")} · Grown inside a
          UNESCO World Heritage Site
        </p>
      </div>
      <header className="relative h-16 mx-auto border-b-rule border-ink bg-paper">
        <nav className="content-container flex items-center justify-between w-full h-full font-mono text-xs uppercase tracking-label text-ink">
          <div className="flex-1 basis-0 h-full flex items-center gap-x-8">
            <div className="h-full small:hidden">
              <SideMenu
                regions={regions}
                locales={locales}
                currentLocale={currentLocale}
              />
            </div>
            <LocalizedClientLink
              href="/"
              className="flex items-baseline gap-x-2 normal-case tracking-normal"
              data-testid="nav-store-link"
              aria-label={`${brand.name} home`}
            >
              <span className="display text-3xl">{brand.wordmark}</span>
              <span className="hidden xsmall:inline font-mono text-[10px] uppercase tracking-label text-ink-muted">
                Matcha · Fanjing Mtn.
              </span>
            </LocalizedClientLink>
          </div>

          <ul className="hidden small:flex items-center gap-x-6 h-full">
            {primaryNav.map((item) => (
              <li key={item.href}>
                <LocalizedClientLink
                  href={item.href}
                  className="hover:text-matcha-dark"
                >
                  {item.label}
                </LocalizedClientLink>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-x-5 h-full flex-1 basis-0 justify-end">
            <Search />
            <div className="hidden small:flex items-center h-full">
              <LocalizedClientLink
                className="hover:text-matcha-dark"
                href="/account"
                data-testid="nav-account-link"
              >
                Account
              </LocalizedClientLink>
            </div>
            <Suspense
              fallback={
                <LocalizedClientLink
                  className="hover:text-matcha-dark flex gap-2"
                  href="/cart"
                  data-testid="nav-cart-link"
                >
                  Cart (0)
                </LocalizedClientLink>
              }
            >
              <CartButton />
            </Suspense>
          </div>
        </nav>
      </header>
    </AutoHideHeader>
  )
}
