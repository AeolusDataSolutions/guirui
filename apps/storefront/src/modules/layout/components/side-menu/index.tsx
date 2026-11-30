"use client"

import { Popover, PopoverPanel, Transition } from "@headlessui/react"
import { brand } from "@lib/brand"
import useToggleState from "@lib/hooks/use-toggle-state"
import { isExternalHref } from "@lib/wholesale-url"
import { ArrowRightMini, BarsThree, XMark } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Text, clx } from "@modules/common/components/ui"
import Wordmark from "@modules/common/components/wordmark"
import { Fragment, useState } from "react"
import CountrySelect from "../country-select"
import LanguageSelect from "../language-select"
import { Locale } from "@lib/data/locales"
import { megaMenuItems } from "@lib/mega-menu-data"

type SideMenuProps = {
  regions: HttpTypes.StoreRegion[] | null
  locales: Locale[] | null
  currentLocale: string | null
}

const SideMenu = ({ regions, locales, currentLocale }: SideMenuProps) => {
  const countryToggleState = useToggleState()
  const languageToggleState = useToggleState()
  const [expandedSection, setExpandedSection] = useState<string | null>(null)

  const toggleSection = (id: string) => {
    setExpandedSection((prev) => (prev === id ? null : id))
  }

  return (
    <div className="h-full">
      <div className="flex items-center h-full">
        <Popover className="h-full flex">
          {({ open, close }) => (
            <>
              <div className="relative flex h-full">
                <Popover.Button
                  data-testid="nav-menu-button"
                  className="nav-icon self-center"
                  aria-label="Open menu"
                >
                  <BarsThree className="h-5 w-5" aria-hidden="true" />
                </Popover.Button>
              </div>

              {open && (
                <div
                  className="fixed inset-0 z-[50] bg-ink/35 pointer-events-auto"
                  onClick={close}
                  data-testid="side-menu-backdrop"
                />
              )}

              <Transition
                show={open}
                as={Fragment}
                enter="motion-safe:transition-opacity motion-safe:duration-150"
                enterFrom="motion-safe:opacity-0"
                enterTo="opacity-100"
                leave="motion-safe:transition-opacity motion-safe:duration-150"
                leaveFrom="opacity-100"
                leaveTo="motion-safe:opacity-0"
              >
                <PopoverPanel className="flex flex-col absolute w-full pr-4 sm:pr-0 sm:w-1/2 2xl:w-1/3 sm:min-w-min h-[calc(100vh-1rem)] z-[51] inset-x-0 text-sm text-paper m-2">
                  <div
                    data-testid="nav-menu-popup"
                    className="inverse-surface flex h-full flex-col justify-between overflow-y-auto border border-paper/15 bg-ink p-6 text-paper"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-4 pb-4" id="xmark">
                        <LocalizedClientLink
                          href="/"
                          onClick={close}
                          data-testid="home-link"
                          aria-label={`${brand.name} home`}
                          className="inline-flex min-h-11 items-center"
                        >
                          <Wordmark inverse className="w-[116px]" />
                        </LocalizedClientLink>
                        <button
                          data-testid="close-menu-button"
                          onClick={close}
                          aria-label="Close menu"
                          className="text-paper/75 hover:text-paper transition-colors"
                        >
                          <XMark />
                        </button>
                      </div>

                      <ul className="flex flex-col gap-3.5 items-start justify-start">
                        {megaMenuItems.map((item) => {
                          const isExpanded = expandedSection === item.id
                          return (
                            <li key={item.id} className="w-full">
                              <div className="flex items-center justify-between w-full group">
                                <LocalizedClientLink
                                  href={item.href}
                                  className="flex-1 text-sm underline-offset-4 hover:underline"
                                  onClick={close}
                                  data-testid={`${item.id}-link`}
                                >
                                  {item.label}
                                </LocalizedClientLink>
                                <button
                                  type="button"
                                  onClick={() => toggleSection(item.id)}
                                  aria-label={`Toggle ${item.label} submenu`}
                                  aria-expanded={isExpanded}
                                  className="inline-flex h-11 w-11 items-center justify-center text-paper/75 hover:text-paper"
                                >
                                  <ArrowRightMini
                                    className={clx(
                                      "h-5 w-5 motion-safe:transition-transform motion-safe:duration-150",
                                      isExpanded ? "rotate-90" : ""
                                    )}
                                  />
                                </button>
                              </div>

                              {/* Expanded Category Links */}
                              {isExpanded && (
                                <div className="pl-4 py-3 border-l border-paper/20 flex flex-col gap-4 mt-2">
                                  {item.sections.map((section) => (
                                    <div key={section.title} className="flex flex-col gap-2">
                                      <span className="text-xs text-paper/75">
                                        {section.title}
                                      </span>
                                      <ul className="flex flex-col gap-1.5 pl-1">
                                        {section.subColumns.flat().map((link) => {
                                          const linkClassName = "block py-0.5 font-sans text-xs normal-case tracking-normal text-paper/85 transition-colors hover:text-matcha-pale"
                                          return (
                                            <li key={link.href + link.label}>
                                              {isExternalHref(link.href) ? (
                                                <a href={link.href} onClick={close} className={linkClassName}>
                                                  {link.label}
                                                </a>
                                              ) : (
                                                <LocalizedClientLink href={link.href} onClick={close} className={linkClassName}>
                                                  {link.label}
                                                </LocalizedClientLink>
                                              )}
                                            </li>
                                          )
                                        })}
                                      </ul>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </li>
                          )
                        })}

                        <li className="pt-3 border-t border-paper/15 w-full">
                          <LocalizedClientLink
                            href="/account"
                            className="block text-sm underline-offset-4 hover:underline"
                            onClick={close}
                            data-testid="account-link"
                          >
                            Account
                          </LocalizedClientLink>
                        </li>
                        <li className="w-full">
                          <LocalizedClientLink
                            href="/cart"
                            className="block text-sm underline-offset-4 hover:underline"
                            onClick={close}
                            data-testid="cart-link"
                          >
                            Cart
                          </LocalizedClientLink>
                        </li>
                      </ul>
                    </div>

                    <div className="flex flex-col gap-y-4 pt-6 border-t border-paper/15 mt-6 normal-case tracking-normal">
                      {!!locales?.length && (
                        <div
                          className="flex justify-between"
                          onMouseEnter={languageToggleState.open}
                          onMouseLeave={languageToggleState.close}
                        >
                          <LanguageSelect
                            toggleState={languageToggleState}
                            locales={locales}
                            currentLocale={currentLocale}
                          />
                          <ArrowRightMini
                            className={clx(
                              "transition-transform duration-150",
                              languageToggleState.state ? "-rotate-90" : ""
                            )}
                          />
                        </div>
                      )}
                      <div
                        className="flex justify-between"
                        onMouseEnter={countryToggleState.open}
                        onMouseLeave={countryToggleState.close}
                      >
                        {regions && (
                          <CountrySelect
                            toggleState={countryToggleState}
                            regions={regions}
                          />
                        )}
                        <ArrowRightMini
                          className={clx(
                            "transition-transform duration-150",
                            countryToggleState.state ? "-rotate-90" : ""
                          )}
                        />
                      </div>
                      <Text className="flex justify-between txt-compact-small text-paper/60">
                        © {new Date().getFullYear()} Guirui Agricultural Development Co., Ltd.
                      </Text>
                    </div>
                  </div>
                </PopoverPanel>
              </Transition>
            </>
          )}
        </Popover>
      </div>
    </div>
  )
}

export default SideMenu
