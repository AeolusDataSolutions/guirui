"use client"

import { currencySymbolMap } from "@/lib/constants"
import { updateCompany } from "@/lib/data/companies"
import { features } from "@/lib/features"
import {
  companyAddressFields,
  companyCountryForSave,
} from "@/lib/util/application-address"
import ApplicationAddressField from "@/modules/apply/components/application-address-field"
import Button from "@/modules/common/components/button"
import Input from "@/modules/common/components/input"
import Select from "@/modules/common/components/native-select"
import Container from "@/modules/common/components/panel"
import {
  ModuleCompanySpendingLimitResetFrequency,
  type StoreCompanyResponse,
} from "@/types"
import type { HttpTypes } from "@medusajs/types"
import { useState, type FormEvent } from "react"

type CompanyCardProps = StoreCompanyResponse & {
  regions: HttpTypes.StoreRegion[]
  canEdit: boolean
  defaultCountry: string
}

export default function CompanyCard({
  company: initialCompany,
  regions,
  canEdit,
  defaultCountry,
}: CompanyCardProps) {
  const [company, setCompany] = useState(initialCompany)
  const [draft, setDraft] = useState(() =>
    companyAddressFields(initialCompany, defaultCountry)
  )
  const [status, setStatus] = useState<
    "view" | "editing" | "saving" | "error" | "missingName" | "saved"
  >("view")
  const saving = status === "saving"
  const editing = canEdit && status !== "view" && status !== "saved"
  const countries = new Map<string, string>()
  for (const region of regions) {
    for (const country of region.countries ?? []) {
      if (country.iso_2) {
        countries.set(
          country.iso_2.toLowerCase(),
          country.display_name || country.name || country.iso_2.toUpperCase()
        )
      }
    }
  }
  const code = company.country?.toLowerCase() || ""
  if (code && !countries.has(code)) countries.set(code, code.toUpperCase())

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return

    const form = new FormData(event.currentTarget)
    const value = (name: string) => form.get(name)?.toString().trim() || ""
    if (!value("name")) {
      setStatus("missingName")
      return
    }
    const address = {
      address: value("address"),
      city: value("city"),
      state: value("state"),
      zip: value("zip"),
      country: value("country"),
    }
    const frequency = Object.values(
      ModuleCompanySpendingLimitResetFrequency
    ).find((item) => item === value("spending_limit_reset_frequency"))

    setStatus("saving")
    try {
      const { company: updated } = await updateCompany({
        id: company.id,
        name: value("name"),
        email: value("email"),
        phone: value("phone") || null,
        address: address.address || null,
        city: address.city || null,
        state: address.state || null,
        zip: address.zip || null,
        country: companyCountryForSave(company, defaultCountry, address),
        ...(features.approvals && frequency
          ? { spending_limit_reset_frequency: frequency }
          : {}),
      })
      setCompany({ ...company, ...updated })
      setStatus("saved")
    } catch {
      setStatus("error")
    }
  }

  if (!editing) {
    const locality = [company.city, company.state].filter(Boolean).join(", ")
    const cityLine = [locality, company.zip].filter(Boolean).join(" ")
    const address = [company.address, cityLine, countries.get(code)]
      .filter(Boolean)
      .join("\n")
    const currency = company.currency_code
    const symbol = currency && currencySymbolMap[currency]

    return (
      <Container className="p-0 text-ink [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-mist bg-paper-deep p-5 sm:p-6">
          <div className="min-w-0">
            <h3 className="font-serif text-2xl">{company.name}</h3>
            {currency && (
              <p className="mt-1 text-sm text-ink-muted">
                Currency · {currency.toUpperCase()}
                {symbol && ` (${symbol})`}
              </p>
            )}
          </div>
          {canEdit && (
            <Button
              type="button"
              onClick={() => {
                setDraft(companyAddressFields(company, defaultCountry))
                setStatus("editing")
              }}
            >
              Edit details
            </Button>
          )}
        </div>
        <dl className="grid gap-5 p-5 text-sm leading-6 sm:grid-cols-2 sm:p-6">
          <div>
            <dt className="label-eyebrow mb-1">Contact</dt>
            <dd>{company.email}</dd>
            <dd>{company.phone || "No phone number"}</dd>
          </div>
          <div>
            <dt className="label-eyebrow mb-1">Company address</dt>
            <dd className="whitespace-pre-line">
              {address || "No address added"}
            </dd>
          </div>
          {features.approvals && (
            <div>
              <dt className="label-eyebrow mb-1">
                Spending limit reset frequency
              </dt>
              <dd className="capitalize">
                {company.spending_limit_reset_frequency}
              </dd>
            </div>
          )}
        </dl>
        {(!canEdit || status === "saved") && (
          <p
            role="status"
            className="border-t border-mist px-5 py-3 text-sm sm:px-6"
          >
            {canEdit
              ? "Company details saved."
              : "Only a company admin can edit these details."}
          </p>
        )}
      </Container>
    )
  }

  return (
    <Container className="p-0 text-ink">
      <form onSubmit={handleSubmit} aria-busy={saving}>
        <fieldset disabled={saving} className="min-w-0 p-5 sm:p-6">
          <legend className="float-left mb-4 w-full font-serif text-xl">
            Company contact
          </legend>
          <div className="clear-both grid gap-4 sm:grid-cols-2">
            <Input
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={company.email}
              required
            />
            <Input
              label="Phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              defaultValue={company.phone ?? ""}
            />
          </div>
        </fieldset>
        <fieldset
          disabled={saving}
          inert={saving}
          className="min-w-0 border-t border-mist p-5 sm:p-6"
        >
          <legend className="float-left mb-4 w-full font-serif text-xl">
            Company name and address
          </legend>
          <div className="clear-both grid gap-4 sm:grid-cols-2">
            <ApplicationAddressField
              fields={draft}
              onChange={setDraft}
              fallback={
                <>
                  <div className="sm:col-span-2">
                    <Input
                      label="Company name"
                      name="name"
                      autoComplete="organization"
                      defaultValue={draft.name}
                      required
                      pattern=".*\S.*"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      label="Street address"
                      name="address"
                      autoComplete="address-line1"
                      defaultValue={draft.address}
                    />
                  </div>
                  <Input
                    label="City"
                    name="city"
                    autoComplete="address-level2"
                    defaultValue={draft.city}
                  />
                  <Input
                    label="State or province"
                    name="state"
                    autoComplete="address-level1"
                    defaultValue={draft.state}
                  />
                  <Input
                    label="ZIP or postal code"
                    name="zip"
                    autoComplete="postal-code"
                    defaultValue={draft.zip}
                  />
                  <label className="flex min-w-0 flex-col gap-1.5">
                    <span className="label-eyebrow">Country</span>
                    <Select
                      name="country"
                      autoComplete="country"
                      defaultValue={draft.country}
                      placeholder="Select country"
                    >
                      {Array.from(countries, ([iso, name]) => (
                        <option key={iso} value={iso}>
                          {name}
                        </option>
                      ))}
                    </Select>
                  </label>
                </>
              }
            />
          </div>
        </fieldset>
        {features.approvals && (
          <label className="flex flex-col gap-1.5 border-t border-mist p-5 sm:p-6">
            <span className="label-eyebrow">
              Spending limit reset frequency
            </span>
            <Select
              name="spending_limit_reset_frequency"
              disabled={saving}
              defaultValue={company.spending_limit_reset_frequency ?? ""}
            >
              {Object.values(ModuleCompanySpendingLimitResetFrequency).map(
                (value) => (
                  <option key={value} value={value}>
                    {value.charAt(0).toUpperCase() + value.slice(1)}
                  </option>
                )
              )}
            </Select>
          </label>
        )}
        {status === "missingName" && (
          <p role="alert" className="px-5 pb-5 text-sm text-ember sm:px-6">
            Enter your company name before saving.
          </p>
        )}
        {status === "error" && (
          <p role="alert" className="px-5 pb-5 text-sm text-ember sm:px-6">
            We couldn’t save your changes. Check your details and try again.
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3 border-t border-mist bg-paper-deep p-4 sm:px-6">
          <Button
            type="button"
            variant="transparent"
            disabled={saving}
            onClick={() => setStatus("view")}
          >
            Cancel
          </Button>
          <Button type="submit" isLoading={saving}>
            {saving ? "Saving" : "Save"}
          </Button>
        </div>
      </form>
    </Container>
  )
}
