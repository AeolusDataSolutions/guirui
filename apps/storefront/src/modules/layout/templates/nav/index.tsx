import { Suspense } from "react"

import { brand, isStaging } from "@lib/brand"
import { listLocales } from "@lib/data/locales"
import { getLocale } from "@lib/data/locale-actions"
import { listRegions } from "@lib/data/regions"
import { shippingPolicy } from "@lib/policies"
import { StoreRegion } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Wordmark from "@modules/common/components/wordmark"
import AutoHideHeader from "@modules/layout/components/auto-hide-header"
import CartButton from "@modules/layout/components/cart-button"
import MegaMenu from "@modules/layout/components/mega-menu"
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
        <p className="bg-ember text-paper-light font-mono text-[11px] uppercase tracking-label text-center py-1">
          Staging · test payments only · not the live store
        </p>
      )}

      <div className="bg-ink text-paper-light">
        <p className="content-container py-2 text-center font-mono text-[10px] small:text-[11px] uppercase tracking-[0.11em] small:tracking-[0.13em]">
          <span className="small:hidden whitespace-nowrap">
            Free shipping over ${shippingPolicy.freeShippingThreshold.usd} USD / ${shippingPolicy.freeShippingThreshold.cad} CAD
          </span>
          <span className="hidden small:inline">
            {shippingPolicy.freeShippingLine.replace(/\.$/, "")} · Grown inside
            a UNESCO World Heritage Site
          </span>
        </p>
      </div>

      <header className="relative h-16 small:h-[72px] mx-auto border-b border-mist bg-paper/95 backdrop-blur-sm">
        <nav className="content-container grid grid-cols-3 small:flex items-center justify-between w-full h-full font-mono text-xs uppercase tracking-[0.12em] text-ink">
          <div className="h-full flex items-center small:hidden">
            <SideMenu
              regions={regions}
              locales={locales}
              currentLocale={currentLocale}
            />
          </div>

          <div className="justify-self-center small:justify-self-auto small:flex-1 small:basis-0 flex items-center">
            <LocalizedClientLink
              href="/"
              className="flex min-h-11 items-center gap-x-2.5 normal-case tracking-normal"
              data-testid="nav-store-link"
              aria-label={`${brand.name} home`}
            >
              <Wordmark className="w-[76px] min-[390px]:w-24 small:w-[130px]" />
              <span className="hidden large:inline font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted">
                Fanjing Mtn.
              </span>
            </LocalizedClientLink>
          </div>

          <MegaMenu />

          <div className="justify-self-end flex items-center gap-x-2 small:gap-x-6 h-full small:flex-1 small:basis-0 justify-end">
            <Search />
            <div className="hidden small:flex items-center h-full">
              <LocalizedClientLink
                className="hover:text-matcha transition-colors"
                href="/account"
                data-testid="nav-account-link"
              >
                Account
              </LocalizedClientLink>
            </div>
            <Suspense
              fallback={
                <LocalizedClientLink
                  className="hover:text-matcha transition-colors flex gap-2 whitespace-nowrap"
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
