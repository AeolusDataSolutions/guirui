"use client"

import { currencySymbolMap } from "@/lib/constants"
import { updateCompany } from "@/lib/data/companies"
import { features } from "@/lib/features"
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
import { useState } from "react"

const toFormState = (
  company: StoreCompanyResponse["company"]
): StoreUpdateCompany => ({
  id: company.id,
  name: company.name ?? "",
  phone: company.phone ?? "",
  ...(features.approvals
    ? {
        spending_limit_reset_frequency: company.spending_limit_reset_frequency,
      }
    : {}),
})

const CompanyCard = ({
  company,
  canEdit,
}: StoreCompanyResponse & {
  regions?: HttpTypes.StoreRegion[]
  canEdit: boolean
}) => {
  const router = useRouter()
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)
  const [companyData, setCompanyData] = useState<StoreUpdateCompany>(() =>
    toFormState(company)
  )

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
    const name = companyData.name?.trim()
    // `required` accepts a name made only of spaces.
    if (!name) {
      setError("Enter your company name before saving.")
      return
    }
    setIsSaving(true)
    try {
      await updateCompany({
        ...companyData,
        name,
        phone: companyData.phone?.trim(),
      })
      setIsEditing(false)
      setSavedMessage("Company details updated.")
      router.refresh()
    } catch {
      // Server action errors are redacted in production, so don't show them.
      setError("Could not update company details. Please try again.")
    } finally {
      setIsSaving(false)
    }
  }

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
        {canEdit && !isEditing && (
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

      {!canEdit && (
        <p className="font-sans text-sm text-ink-muted">
          Only a company admin can edit these details.
        </p>
      )}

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
              label="Company name"
              name="name"
              autoComplete="organization"
              required
              value={companyData.name || ""}
              onChange={(e) =>
                setCompanyData({ ...companyData, name: e.target.value })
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
          <div className="flex flex-col gap-1 border-t border-mist pt-4">
            <span className="label-eyebrow">Email</span>
            <span className="font-sans text-sm font-medium text-ink">
              {company.email || "—"}
            </span>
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
