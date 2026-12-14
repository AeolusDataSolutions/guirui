"use client"

import { features } from "@/lib/features"
import { currencySymbolMap } from "@/lib/constants"
import { updateCompany } from "@/lib/data/companies"
import Button from "@/modules/common/components/button"
import Input from "@/modules/common/components/input"
import Select from "@/modules/common/components/native-select"
import {
  ModuleCompanySpendingLimitResetFrequency,
  StoreCompanyResponse,
  StoreUpdateCompany,
} from "@/types"
import { HttpTypes } from "@medusajs/types"
import Container from "@/modules/common/components/panel"
import { Text, clx, toast } from "@medusajs/ui"
import { useState } from "react"

const CompanyCard = ({
  company,
  regions,
}: StoreCompanyResponse & { regions: HttpTypes.StoreRegion[] }) => {
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  const [companyData, setCompanyData] = useState<StoreUpdateCompany>({
    id: company.id,
    name: company.name,
    email: company.email,
    phone: company.phone,
    address: company.address,
    city: company.city,
    state: company.state,
    zip: company.zip,
    country: company.country,
    ...(features.approvals
      ? {
          spending_limit_reset_frequency:
            company.spending_limit_reset_frequency,
        }
      : {}),
  })

  const handleSave = async () => {
    setIsSaving(true)
    await updateCompany(companyData).catch(() => {
      toast.error("Error updating company")
    })
    setIsSaving(false)
    setIsEditing(false)

    toast.success("Company updated")
  }

  const countriesInRegions = regions.flatMap((region) => region.countries ?? [])

  return (
    <div className="h-fit">
      <Container className="p-0 overflow-hidden">
        <form
          className={clx(
            "grid grid-cols-2 gap-4 border-b border-mist overflow-hidden transition-all duration-300 ease-in-out ",
            {
              "max-h-[422px] opacity-100 p-4": isEditing,
              "max-h-0 opacity-0": !isEditing,
            }
          )}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault()
              handleSave()
            }
          }}
        >
          <div className="flex flex-col gap-y-2">
            <Text className="font-medium text-ink">Company Name</Text>
            <Input
              label="Company name"
              name="name"
              value={companyData.name || ""}
              onChange={(e) =>
                setCompanyData({ ...companyData, name: e.target.value })
              }
            />
          </div>
          <div className="flex flex-col gap-y-2">
            <Text className="font-medium text-ink">Email</Text>
            <Input
              label="Email"
              name="email"
              value={companyData.email || ""}
              onChange={(e) =>
                setCompanyData({ ...companyData, email: e.target.value })
              }
            />
          </div>
          <div className="flex flex-col gap-y-2">
            <Text className="font-medium text-ink">Phone</Text>
            <Input
              label="Phone"
              name="phone"
              autoComplete="tel"
              value={companyData.phone || ""}
              onChange={(e) =>
                setCompanyData({ ...companyData, phone: e.target.value })
              }
            />
          </div>
          <div className="flex flex-col gap-y-2">
            <Text className="font-medium text-ink">Address</Text>
            <Input
              label="Address"
              name="address"
              autoComplete="street-address"
              value={companyData.address || ""}
              onChange={(e) =>
                setCompanyData({ ...companyData, address: e.target.value })
              }
            />
          </div>
          <div className="flex flex-col gap-y-2">
            <Text className="font-medium text-ink">City</Text>
            <Input
              label="City"
              name="city"
              autoComplete="address-level2"
              value={companyData.city || ""}
              onChange={(e) =>
                setCompanyData({ ...companyData, city: e.target.value })
              }
            />
          </div>
          <div className="flex flex-col gap-y-2">
            <Text className="font-medium text-ink">State</Text>
            <Input
              label="State"
              name="state"
              autoComplete="address-level1"
              value={companyData.state || ""}
              onChange={(e) =>
                setCompanyData({ ...companyData, state: e.target.value })
              }
            />
          </div>
          <div className="flex flex-col gap-y-2">
            <Text className="font-medium text-ink">Zip</Text>
            <Input
              label="Zip"
              name="zip"
              autoComplete="postal-code"
              value={companyData.zip || ""}
              onChange={(e) =>
                setCompanyData({ ...companyData, zip: e.target.value })
              }
            />
          </div>
          <div className="flex flex-col gap-y-2">
            <Text className="font-medium text-ink">Country</Text>
            <Select
              name="country"
              autoComplete="country"
              value={companyData.country || ""}
              onChange={(e) =>
                setCompanyData({ ...companyData, country: e.target.value })
              }
            >
              {countriesInRegions.map((country, index) => (
                <option key={index} value={country.id}>
                  {country.name}
                </option>
              ))}
            </Select>
          </div>
          {features.approvals && (
            <div className="flex flex-col gap-y-2">
              <Text className="font-medium text-ink">
                Spending limit reset frequency
              </Text>
              <Select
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
        </form>
        <div
          className={clx(
            "grid grid-cols-2 gap-4 border-b border-mist transition-all duration-300 ease-in-out",
            {
              "opacity-0 max-h-0": isEditing,
              "opacity-100 max-h-[280px] p-4": !isEditing,
            }
          )}
        >
          <div className="flex flex-col gap-y-2">
            <Text className="font-medium text-ink">Company Name</Text>
            <Text className=" text-ink-muted">{company.name}</Text>
          </div>
          <div className="flex flex-col gap-y-2">
            <Text className="font-medium text-ink">Email</Text>
            <Text className=" text-ink-muted">{company.email}</Text>
          </div>
          <div className="flex flex-col gap-y-2">
            <Text className="font-medium text-ink">Phone</Text>
            <Text className=" text-ink-muted">{company.phone}</Text>
          </div>
          <div className="flex flex-col gap-y-2">
            <Text className="font-medium text-ink">Address</Text>
            <Text className=" text-ink-muted">
              {company.address}, {company.city}, {company.state}, {company.zip},{" "}
              {company.country?.toUpperCase()}
            </Text>
          </div>
          <div className="flex flex-col gap-y-2">
            <Text className="font-medium text-ink">Currency</Text>
            <Text className=" text-ink-muted">
              {company.currency_code?.toUpperCase()}
              {company.currency_code &&
                currencySymbolMap[company.currency_code] &&
                ` (${currencySymbolMap[company.currency_code]})`}
            </Text>
          </div>
          {features.approvals && (
            <div className="flex flex-col gap-y-2">
              <Text className="font-medium text-ink">
                Spending limit reset frequency
              </Text>
              <Text className=" text-ink-muted">
                {company.spending_limit_reset_frequency
                  ?.charAt(0)
                  .toUpperCase() +
                  company.spending_limit_reset_frequency?.slice(1)}
              </Text>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 bg-paper-deep p-4">
          {isEditing ? (
            <>
              <Button
                variant="secondary"
                onClick={() => setIsEditing(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={handleSave}
                isLoading={isSaving}
              >
                Save
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={() => setIsEditing(true)}>
              Edit
            </Button>
          )}
        </div>
      </Container>
    </div>
  )
}

export default CompanyCard
