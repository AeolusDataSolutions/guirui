"use client"

import { currencySymbolMap } from "@/lib/constants"
import { updateCompany } from "@/lib/data/companies"
import { features } from "@/lib/features"
import type { ApplicationAddressFields } from "@/lib/util/application-address"
import ApplicationAddressField from "@/modules/apply/components/application-address-field"
import Button from "@/modules/common/components/button"
import Input from "@/modules/common/components/input"
import Select from "@/modules/common/components/native-select"
import {
  ModuleCompanySpendingLimitResetFrequency,
  StoreCompanyResponse,
  StoreUpdateCompany,
} from "@/types"
import { HttpTypes } from "@medusajs/types"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"

const toFormState = (
  company: StoreCompanyResponse["company"]
): StoreUpdateCompany => ({
  id: company.id,
  name: company.name ?? "",
  email: company.email ?? "",
  phone: company.phone ?? "",
  address: company.address ?? "",
  city: company.city ?? "",
  state: company.state ?? "",
  zip: company.zip ?? "",
  country: company.country?.toLowerCase() ?? "us",
  ...(features.approvals
    ? {
        spending_limit_reset_frequency: company.spending_limit_reset_frequency,
      }
    : {}),
})

const CompanyCard = ({
  company,
  regions,
}: StoreCompanyResponse & { regions: HttpTypes.StoreRegion[] }) => {
  const router = useRouter()
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)
  const [companyData, setCompanyData] = useState<StoreUpdateCompany>(() =>
    toFormState(company)
  )

  const countryOptions = useMemo(() => {
    const seen = new Set<string>()
    const list: Array<{ iso_2: string; display_name: string }> = []
    for (const region of regions) {
      for (const country of region.countries ?? []) {
        const code = country.iso_2?.toLowerCase()
        if (!code || seen.has(code)) continue
        seen.add(code)
        list.push({
          iso_2: code,
          display_name: country.display_name || country.name || code.toUpperCase(),
        })
      }
    }
    return list.length > 0
      ? list
      : [
          { iso_2: "us", display_name: "United States" },
          { iso_2: "ca", display_name: "Canada" },
        ]
  }, [regions])

  const startEditing = () => {
    setCompanyData(toFormState(company))
    setError(null)
    setSavedMessage(null)
    setIsEditing(true)
  }

  const handleCancel = () => {
    setCompanyData(toFormState(company))
    setError(null)
    setIsEditing(false)
  }

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setIsSaving(true)
    try {
      await updateCompany(companyData)
      setIsEditing(false)
      setSavedMessage("Company details updated.")
      router.refresh()
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not update company details. Please try again."
      )
    } finally {
      setIsSaving(false)
    }
  }

  const addressFields: ApplicationAddressFields = {
    name: companyData.name ?? "",
    address: companyData.address ?? "",
    city: companyData.city ?? "",
    state: companyData.state ?? "",
    zip: companyData.zip ?? "",
    country: companyData.country ?? "us",
  }

  const handleAddressChange = (next: ApplicationAddressFields) => {
    setCompanyData((prev) => ({
      ...prev,
      name: next.name || prev.name,
      address: next.address,
      city: next.city,
      state: next.state,
      zip: next.zip,
      country: next.country.toLowerCase(),
    }))
  }

  const addressLines = [
    company.address,
    [company.city, company.state, company.zip].filter(Boolean).join(", "),
    company.country
      ? countryOptions.find((c) => c.iso_2 === company.country?.toLowerCase())
          ?.display_name ?? company.country.toUpperCase()
      : null,
  ].filter(Boolean)

  const currencyDisplay = company.currency_code
    ? `${company.currency_code.toUpperCase()}${
        currencySymbolMap[company.currency_code]
          ? ` (${currencySymbolMap[company.currency_code]})`
          : ""
      }`
    : "—"

  return (
    <section
      className="flex flex-col gap-6"
      data-testid="company-details-section"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="editorial-heading text-storefront-mobile-heading">
          Business details
        </h2>
        {!isEditing && (
          <Button
            type="button"
            variant="secondary"
            onClick={startEditing}
            data-testid="edit-company-button"
          >
            Edit
          </Button>
        )}
      </div>

      {savedMessage && !isEditing && (
        <p
          role="status"
          className="border border-mist bg-paper-deep px-4 py-3 font-sans text-sm text-matcha"
          data-testid="company-saved-message"
        >
          {savedMessage}
        </p>
      )}

      {isEditing ? (
        <form
          onSubmit={handleSave}
          className="flex flex-col gap-6 border border-mist bg-paper p-6"
          data-testid="company-edit-form"
        >
          <div className="grid grid-cols-1 gap-4 small:grid-cols-2">
            <Input
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={companyData.email || ""}
              onChange={(e) =>
                setCompanyData({ ...companyData, email: e.target.value })
              }
            />
            <Input
              label="Phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              value={companyData.phone || ""}
              onChange={(e) =>
                setCompanyData({ ...companyData, phone: e.target.value })
              }
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ApplicationAddressField
              fields={addressFields}
              onChange={handleAddressChange}
              fallback={
                <>
                  <div className="sm:col-span-2">
                    <Input
                      label="Company name"
                      name="name"
                      autoComplete="organization"
                      required
                      value={companyData.name || ""}
                      onChange={(e) =>
                        setCompanyData({ ...companyData, name: e.target.value })
                      }
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      label="Street address"
                      name="address"
                      autoComplete="street-address"
                      value={companyData.address || ""}
                      onChange={(e) =>
                        setCompanyData({
                          ...companyData,
                          address: e.target.value,
                        })
                      }
                    />
                  </div>
                  <Input
                    label="City"
                    name="city"
                    autoComplete="address-level2"
                    value={companyData.city || ""}
                    onChange={(e) =>
                      setCompanyData({ ...companyData, city: e.target.value })
                    }
                  />
                  <Input
                    label="State / Province"
                    name="state"
                    autoComplete="address-level1"
                    value={companyData.state || ""}
                    onChange={(e) =>
                      setCompanyData({ ...companyData, state: e.target.value })
                    }
                  />
                  <Input
                    label="ZIP / Postal code"
                    name="zip"
                    autoComplete="postal-code"
                    value={companyData.zip || ""}
                    onChange={(e) =>
                      setCompanyData({ ...companyData, zip: e.target.value })
                    }
                  />
                  <Select
                    name="country"
                    autoComplete="country"
                    value={companyData.country || "us"}
                    onChange={(e) =>
                      setCompanyData({
                        ...companyData,
                        country: e.target.value,
                      })
                    }
                  >
                    {countryOptions.map((country) => (
                      <option key={country.iso_2} value={country.iso_2}>
                        {country.display_name}
                      </option>
                    ))}
                  </Select>
                </>
              }
            />
          </div>

          {features.approvals && (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="spending_limit_reset_frequency"
                className="label-eyebrow"
              >
                Spending limit reset frequency
              </label>
              <Select
                id="spending_limit_reset_frequency"
                name="spending_limit_reset_frequency"
                value={companyData.spending_limit_reset_frequency || ""}
                onChange={(e) =>
                  setCompanyData({
                    ...companyData,
                    spending_limit_reset_frequency: e.target
                      .value as ModuleCompanySpendingLimitResetFrequency,
                  })
                }
              >
                {Object.values(ModuleCompanySpendingLimitResetFrequency).map(
                  (value) => (
                    <option key={value} value={value}>
                      {value.charAt(0).toUpperCase() + value.slice(1)}
                    </option>
                  )
                )}
              </Select>
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="font-sans text-sm text-ember"
              data-testid="company-save-error"
            >
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-mist pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={handleCancel}
              disabled={isSaving}
              data-testid="cancel-company-button"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={isSaving}
              data-testid="save-company-button"
            >
              Save changes
            </Button>
          </div>
        </form>
      ) : (
        <dl className="grid grid-cols-1 gap-x-10 gap-y-6 border-t border-mist pt-6 font-sans text-sm small:grid-cols-2">
          <div className="flex flex-col gap-1">
            <dt className="label-eyebrow">Company name</dt>
            <dd className="font-medium text-ink">{company.name || "—"}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="label-eyebrow">Email</dt>
            <dd className="break-words text-ink">{company.email || "—"}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="label-eyebrow">Phone</dt>
            <dd className="text-ink-soft">{company.phone || "—"}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="label-eyebrow">Currency</dt>
            <dd className="text-ink-soft">{currencyDisplay}</dd>
          </div>
          <div className="flex flex-col gap-1 small:col-span-2">
            <dt className="label-eyebrow">Business address</dt>
            <dd className="flex flex-col gap-0.5 text-ink-soft">
              {addressLines.length > 0 ? (
                addressLines.map((line, index) => (
                  <span key={index}>{line}</span>
                ))
              ) : (
                <span>—</span>
              )}
            </dd>
          </div>
          {features.approvals && company.spending_limit_reset_frequency && (
            <div className="flex flex-col gap-1">
              <dt className="label-eyebrow">Spending limit reset frequency</dt>
              <dd className="text-ink-soft">
                {company.spending_limit_reset_frequency
                  .charAt(0)
                  .toUpperCase() +
                  company.spending_limit_reset_frequency.slice(1)}
              </dd>
            </div>
          )}
        </dl>
      )}
    </section>
  )
}

export default CompanyCard
