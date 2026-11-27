import { Button, Drawer, Input, Label, Select, Text } from "@medusajs/ui"
import { useId, useState } from "react"
import type { QueryCompany } from "../../../../types"
import type { CompanyUpdate } from "../../../hooks/api/companies"
import { useRegions } from "../../../hooks/api/regions"

const textFields = [
  { name: "name", label: "Company name", type: "text" },
  { name: "phone", label: "Phone", type: "tel" },
  { name: "email", label: "Email", type: "email" },
  { name: "address", label: "Address", type: "text" },
  { name: "city", label: "City", type: "text" },
  { name: "state", label: "State or province", type: "text" },
  { name: "zip", label: "ZIP or postal code", type: "text" },
  { name: "logo_url", label: "Logo URL", type: "url" },
] as const

export function CompanyForm({
  company,
  handleSubmit,
  loading,
  error,
}: {
  company: QueryCompany
  handleSubmit: (data: CompanyUpdate) => void
  loading: boolean
  error: Error | null
}) {
  const formId = useId()
  const [changes, setChanges] = useState<CompanyUpdate>({})
  const { regions } = useRegions()
  const countries = new Map<string, string>()
  const currencies = new Set<string>()

  if (company.country) {
    countries.set(company.country, company.country.toUpperCase())
  }
  if (company.currency_code) {
    currencies.add(company.currency_code)
  }
  for (const region of regions ?? []) {
    currencies.add(region.currency_code)
    for (const country of region.countries ?? []) {
      if (country.iso_2) {
        countries.set(
          country.iso_2,
          country.display_name || country.iso_2.toUpperCase(),
        )
      }
    }
  }

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        handleSubmit(changes)
      }}
    >
      <Drawer.Body className="flex flex-col gap-3 overflow-y-auto">
        {textFields.map(({ name, label, type }) => (
          <div key={name} className="flex flex-col gap-1">
            <Label htmlFor={`${formId}-${name}`}>{label}</Label>
            <Input
              id={`${formId}-${name}`}
              type={type}
              required={name === "name" || name === "email"}
              value={(name in changes ? changes[name] : company[name]) ?? ""}
              onChange={(event) =>
                setChanges({
                  ...changes,
                  [name]:
                    name === "logo_url"
                      ? event.target.value || null
                      : event.target.value,
                })
              }
            />
          </div>
        ))}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${formId}-country`}>Country</Label>
            <Select
              value={changes.country ?? company.country ?? ""}
              onValueChange={(country) => setChanges({ ...changes, country })}
            >
              <Select.Trigger id={`${formId}-country`}>
                <Select.Value placeholder="Select a country" />
              </Select.Trigger>
              <Select.Content>
                {[...countries].map(([code, label]) => (
                  <Select.Item key={code} value={code}>
                    {label}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${formId}-currency`}>Currency</Label>
            <Select
              value={changes.currency_code ?? company.currency_code ?? ""}
              onValueChange={(currency_code) =>
                setChanges({ ...changes, currency_code })
              }
            >
              <Select.Trigger id={`${formId}-currency`}>
                <Select.Value placeholder="Select a currency" />
              </Select.Trigger>
              <Select.Content>
                {[...currencies].map((code) => (
                  <Select.Item key={code} value={code}>
                    {code.toUpperCase()}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
          </div>
        </div>
        {error && (
          <Text role="alert" className="text-ui-fg-error" size="small">
            {error.message}
          </Text>
        )}
      </Drawer.Body>
      <Drawer.Footer>
        <Drawer.Close asChild>
          <Button type="button" variant="secondary" disabled={loading}>
            Cancel
          </Button>
        </Drawer.Close>
        <Button
          type="submit"
          isLoading={loading}
          disabled={!Object.keys(changes).length}
        >
          Save
        </Button>
      </Drawer.Footer>
    </form>
  )
}
