"use client"

import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
} from "@headlessui/react"
import { updateLocale } from "@lib/data/locale-actions"
import type { Locale } from "@lib/data/locales"
import { ArrowRightMini, CheckMini } from "@medusajs/icons"
import { useRouter } from "next/navigation"
import { useMemo, useTransition } from "react"
import ReactCountryFlag from "react-country-flag"
import { openPickerOnEnter } from "../side-menu/picker-keyboard"

type LanguageOption = {
  code: string
  localizedName: string
  countryCode: string
}

const getCountryCodeFromLocale = (localeCode: string): string => {
  try {
    const locale = new Intl.Locale(localeCode)
    if (locale.region) {
      return locale.region.toUpperCase()
    }
    const maximized = locale.maximize()
    return maximized.region?.toUpperCase() ?? localeCode.toUpperCase()
  } catch {
    const parts = localeCode.split(/[-_]/)
    return parts.length > 1 ? parts[1].toUpperCase() : parts[0].toUpperCase()
  }
}

type LanguageSelectProps = {
  locales: Locale[]
  currentLocale: string | null
}

/**
 * Gets the localized display name for a language code using Intl API.
 * Falls back to the provided name if Intl is unavailable.
 */
const getLocalizedLanguageName = (
  code: string,
  fallbackName: string,
  displayLocale: string = "en-US"
): string => {
  try {
    const displayNames = new Intl.DisplayNames([displayLocale], {
      type: "language",
    })
    return displayNames.of(code) ?? fallbackName
  } catch {
    return fallbackName
  }
}

const DEFAULT_OPTION: LanguageOption = {
  code: "",
  localizedName: "Default",
  countryCode: "",
}

const LanguageSelect = ({
  locales,
  currentLocale,
}: LanguageSelectProps) => {
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  const options = useMemo(() => {
    const localeOptions = locales.map((locale) => ({
      code: locale.code,
      localizedName: getLocalizedLanguageName(
        locale.code,
        locale.name,
        currentLocale ?? "en-US"
      ),
      countryCode: getCountryCodeFromLocale(locale.code),
    }))
    return [DEFAULT_OPTION, ...localeOptions]
  }, [locales, currentLocale])

  const current = options.find(
    ({ code }) => code.toLowerCase() === currentLocale?.toLowerCase()
  ) ?? DEFAULT_OPTION

  const handleChange = (code: string) => {
    startTransition(async () => {
      await updateLocale(code)
      router.refresh()
    })
  }

  return (
    <Listbox as="div" value={current.code} onChange={handleChange}>
      <ListboxButton
        className="side-menu-picker-button"
        aria-label={`Language: ${current.localizedName}`}
        aria-disabled={isPending || undefined}
        aria-busy={isPending || undefined}
        onKeyDown={openPickerOnEnter}
      >
        <span className="txt-compact-small flex min-w-0 items-start gap-2">
          <span className="shrink-0">Language:</span>
          <span className="flex min-w-0 items-center gap-2">
            {current.countryCode && (
              <ReactCountryFlag
                svg
                aria-hidden="true"
                className="shrink-0"
                style={{ width: "16px", height: "16px" }}
                countryCode={current.countryCode}
              />
            )}
            <span className="min-w-0 break-words">
              {isPending ? "..." : current.localizedName}
            </span>
          </span>
        </span>
        <ArrowRightMini className="side-menu-picker-chevron" aria-hidden="true" />
      </ListboxButton>
      <ListboxOptions modal={false} className="side-menu-picker-options">
        {options.map(({ code, countryCode, localizedName }) => (
          <ListboxOption
            key={code}
            value={code}
            aria-label={localizedName}
            className="side-menu-picker-option"
          >
            {countryCode ? (
              <ReactCountryFlag
                svg
                aria-hidden="true"
                className="shrink-0"
                style={{ width: "16px", height: "16px" }}
                countryCode={countryCode}
              />
            ) : (
              <span className="w-4 shrink-0" />
            )}
            <span className="min-w-0 break-words">{localizedName}</span>
            <CheckMini className="side-menu-picker-check" aria-hidden="true" />
          </ListboxOption>
        ))}
      </ListboxOptions>
    </Listbox>
  )
}

export default LanguageSelect
