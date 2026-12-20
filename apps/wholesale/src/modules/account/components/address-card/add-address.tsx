"use client"

import { addCustomerAddress } from "@/lib/data/customer"
import useToggleState from "@/lib/hooks/use-toggle-state"
import type { MedusaAddressFields } from "@/lib/util/stripe-address"
import CountrySelect from "@/modules/checkout/components/country-select"
import StripeAddressField from "@/modules/checkout/components/stripe-address-field"
import { SubmitButton } from "@/modules/checkout/components/submit-button"
import Button from "@/modules/common/components/button"
import Input from "@/modules/common/components/input"
import Modal from "@/modules/common/components/modal"
import { Plus } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import { Heading } from "@medusajs/ui"
import { useActionState, useState } from "react"

const emptyAddress = (region: HttpTypes.StoreRegion): MedusaAddressFields => ({
  first_name: "",
  last_name: "",
  address_1: "",
  address_2: "",
  city: "",
  province: "",
  postal_code: "",
  country_code: region.countries?.[0]?.iso_2 ?? "us",
})

const AddAddress = ({ region, suggestion }: {
  region: HttpTypes.StoreRegion
  suggestion: HttpTypes.StoreCreateCustomerAddress | null
}) => {
  const initial = region.countries?.some((country) => country.iso_2 === suggestion?.country_code)
    ? suggestion
    : null
  const initialFields = (): MedusaAddressFields => initial ? {
    first_name: initial.first_name ?? "",
    last_name: initial.last_name ?? "",
    address_1: initial.address_1 ?? "",
    address_2: initial.address_2 ?? "",
    city: initial.city ?? "",
    province: initial.province ?? "",
    postal_code: initial.postal_code ?? "",
    country_code: initial.country_code ?? emptyAddress(region).country_code,
  } : emptyAddress(region)
  const { state, open, close } = useToggleState(false)
  const [addressFields, setAddressFields] = useState<MedusaAddressFields>(initialFields)
  const [resetKey, setResetKey] = useState(0)

  const handleClose = () => {
    setAddressFields(initialFields())
    setResetKey((k) => k + 1)
    close()
  }

  const [formState, formAction] = useActionState(
    async (
      state: { success: boolean; error: string | null },
      data: FormData
    ) => {
      const result = await addCustomerAddress(state, data)
      if (result.success) handleClose()
      return result
    },
    {
      success: false,
      error: null,
    }
  )

  return (
    <>
      <button
        type="button"
        className="flex h-full min-h-[220px] w-full flex-col justify-between bg-paper-deep p-6 text-left transition-colors hover:bg-mist"
        onClick={open}
        data-testid="add-address-button"
      >
        <span className="editorial-heading mt-1 block text-storefront-mobile-heading">
          {initial ? "Review company address" : "New address"}
        </span>
        <Plus className="text-ink-soft" />
      </button>

      <Modal isOpen={state} close={handleClose} data-testid="add-address-modal">
        <Modal.Title>
          <Heading className="mb-2">Add address</Heading>
        </Modal.Title>
        <form action={formAction}>
          <Modal.Body>
            <div className="flex flex-col gap-y-2">
              <StripeAddressField
                mode="shipping"
                region={region}
                fields={addressFields}
                resetKey={resetKey}
                onChange={setAddressFields}
                fallback={
                  <>
                    <div className="grid grid-cols-2 gap-x-2">
                      <Input
                        label="First name"
                        name="first_name"
                        defaultValue={initial?.first_name ?? ""}
                        required
                        autoComplete="given-name"
                        data-testid="first-name-input"
                      />
                      <Input
                        label="Last name"
                        name="last_name"
                        defaultValue={initial?.last_name ?? ""}
                        required
                        autoComplete="family-name"
                        data-testid="last-name-input"
                      />
                    </div>
                    <Input
                      label="Address"
                      name="address_1"
                      defaultValue={initial?.address_1 ?? ""}
                      required
                      autoComplete="address-line1"
                      data-testid="address-1-input"
                    />
                    <Input
                      label="Apartment, suite, etc."
                      name="address_2"
                      defaultValue={initial?.address_2 ?? ""}
                      autoComplete="address-line2"
                      data-testid="address-2-input"
                    />
                    <div className="grid grid-cols-[144px_1fr] gap-x-2">
                      <Input
                        label="Postal code"
                        name="postal_code"
                        defaultValue={initial?.postal_code ?? ""}
                        required
                        autoComplete="postal-code"
                        data-testid="postal-code-input"
                      />
                      <Input
                        label="City"
                        name="city"
                        defaultValue={initial?.city ?? ""}
                        required
                        autoComplete="address-level2"
                        data-testid="city-input"
                      />
                    </div>
                    <Input
                      label="Province / State"
                      name="province"
                      defaultValue={initial?.province ?? ""}
                      autoComplete="address-level1"
                      data-testid="state-input"
                    />
                    <CountrySelect
                      region={region}
                      name="country_code"
                      required
                      autoComplete="country"
                      data-testid="country-select"
                    />
                  </>
                }
              />
              <Input
                label="Company"
                name="company"
                defaultValue={initial?.company ?? ""}
                autoComplete="organization"
                data-testid="company-input"
              />
              <Input
                label="Phone"
                name="phone"
                defaultValue={initial?.phone ?? ""}
                autoComplete="tel"
                data-testid="phone-input"
              />
            </div>
            {formState.error && (
              <div
                className="py-2 text-small-regular text-ember"
                data-testid="address-error"
              >
                {formState.error}
              </div>
            )}
          </Modal.Body>
          <Modal.Footer>
            <div className="mt-6 flex gap-3">
              <Button
                type="reset"
                variant="secondary"
                onClick={handleClose}
                className="h-10"
                data-testid="cancel-button"
              >
                Cancel
              </Button>
              <SubmitButton data-testid="save-button">Save</SubmitButton>
            </div>
          </Modal.Footer>
        </form>
      </Modal>
    </>
  )
}

export default AddAddress
