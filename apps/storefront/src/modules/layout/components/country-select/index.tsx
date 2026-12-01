"use client"

import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
} from "@headlessui/react"
import { updateRegion } from "@lib/data/cart"
import { ArrowRightMini, CheckMini } from "@medusajs/icons"
import type { HttpTypes } from "@medusajs/types"
import { useParams, usePathname } from "next/navigation"
import { useMemo } from "react"
import ReactCountryFlag from "react-country-flag"
import { openPickerOnEnter } from "../side-menu/picker-keyboard"

type CountrySelectProps = {
  regions: HttpTypes.StoreRegion[]
}

const CountrySelect = ({ regions }: CountrySelectProps) => {
  const { countryCode } = useParams()
  const currentPath = usePathname().split(`/${countryCode}`)[1]

  const options = useMemo(() => {
    return regions
      .flatMap((region) =>
        (region.countries ?? []).map((country) => ({
          code: country.iso_2 ?? "",
          label: country.display_name ?? country.name ?? country.iso_2?.toUpperCase() ?? "",
        }))
      )
      .filter(({ code }) => code)
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [regions])

  const current = options.find(({ code }) => code === countryCode)

  return (
    <Listbox
      as="div"
      value={current?.code ?? ""}
      onChange={(code) => updateRegion(code, currentPath)}
    >
      <ListboxButton
        className="side-menu-picker-button"
        aria-label={`Shipping to: ${current?.label ?? "Choose a country"}`}
        onKeyDown={openPickerOnEnter}
      >
        <span className="txt-compact-small flex min-w-0 items-start gap-2">
          <span className="shrink-0">Shipping to:</span>
          {current && (
            <span className="flex min-w-0 items-center gap-2">
              <ReactCountryFlag
                svg
                aria-hidden="true"
                className="shrink-0"
                style={{ width: "16px", height: "16px" }}
                countryCode={current.code}
              />
              <span className="min-w-0 break-words">{current.label}</span>
            </span>
          )}
        </span>
        <ArrowRightMini className="side-menu-picker-chevron" aria-hidden="true" />
      </ListboxButton>
      <ListboxOptions modal={false} className="side-menu-picker-options">
        {options.map(({ code, label }) => (
          <ListboxOption
            key={code}
            value={code}
            aria-label={label}
            className="side-menu-picker-option"
          >
            <ReactCountryFlag
              svg
              aria-hidden="true"
              className="shrink-0"
              style={{ width: "16px", height: "16px" }}
              countryCode={code}
            />
            <span className="min-w-0 break-words">{label}</span>
            <CheckMini className="side-menu-picker-check" aria-hidden="true" />
          </ListboxOption>
        ))}
      </ListboxOptions>
    </Listbox>
  )
}

export default CountrySelect
