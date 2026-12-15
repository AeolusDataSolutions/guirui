"use client"

import { Plus } from "@medusajs/icons"
import { useActionState, useEffect, useState } from "react"

import { addCustomerAddress } from "@lib/data/customer"
import useToggleState from "@lib/hooks/use-toggle-state"
import type { MedusaAddressFields } from "@lib/util/stripe-address"
import { HttpTypes } from "@medusajs/types"
import CountrySelect from "@modules/checkout/components/country-select"
import StripeAddressField from "@modules/checkout/components/stripe-address-field"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"
import Modal from "@modules/common/components/modal"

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

const AddAddress = ({
  region,
}: {
  region: HttpTypes.StoreRegion
  addresses: HttpTypes.StoreCustomerAddress[]
}) => {
  const [successState, setSuccessState] = useState(false)
  const { state, open, close: closeModal } = useToggleState(false)
  const [addressFields, setAddressFields] = useState<MedusaAddressFields>(() =>
    emptyAddress(region)
  )
  const [resetKey, setResetKey] = useState(0)

  const [formState, formAction] = useActionState(addCustomerAddress, {
    success: false,
    error: null,
  } as { success: boolean; error: string | null })

  const close = () => {
    setSuccessState(false)
    setAddressFields(emptyAddress(region))
    setResetKey((k) => k + 1)
    closeModal()
  }

  useEffect(() => {
    if (successState) {
      close()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [successState])

  useEffect(() => {
    if (formState.success) {
      setSuccessState(true)
    }
  }, [formState])

  return (
    <>
      <button
        type="button"
        className="flex h-full min-h-[220px] w-full flex-col justify-between bg-paper-deep p-6 text-left hover:bg-mist motion-safe:transition-colors"
        onClick={open}
        data-testid="add-address-button"
      >
        <div>
          <span className="editorial-heading mt-1 block text-storefront-mobile-heading">
            New address
          </span>
        </div>
        <Plus className="text-ink-soft" />
      </button>

      <Modal isOpen={state} close={close} data-testid="add-address-modal">
        <Modal.Title>Add address</Modal.Title>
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
                        required
                        autoComplete="given-name"
                        data-testid="first-name-input"
                      />
                      <Input
                        label="Last name"
                        name="last_name"
                        required
                        autoComplete="family-name"
                        data-testid="last-name-input"
                      />
                    </div>
                    <Input
                      label="Address"
                      name="address_1"
                      required
                      autoComplete="address-line1"
                      data-testid="address-1-input"
                    />
                    <Input
                      label="Apartment, suite, etc."
                      name="address_2"
                      autoComplete="address-line2"
                      data-testid="address-2-input"
                    />
                    <div className="grid grid-cols-[144px_1fr] gap-x-2">
                      <Input
                        label="Postal code"
                        name="postal_code"
                        required
                        autoComplete="postal-code"
                        data-testid="postal-code-input"
                      />
                      <Input
                        label="City"
                        name="city"
                        required
                        autoComplete="address-level2"
                        data-testid="city-input"
                      />
                    </div>
                    <Input
                      label="Province / State"
                      name="province"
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
                autoComplete="organization"
                data-testid="company-input"
              />
              <Input
                label="Phone"
                name="phone"
                autoComplete="tel"
                data-testid="phone-input"
              />
            </div>
            {formState.error && (
              <div
                role="alert"
                className="py-2 text-sm text-ember"
                data-testid="address-error"
              >
                {formState.error}
              </div>
            )}
          </Modal.Body>
          <Modal.Footer>
            <div className="mt-6 flex gap-3">
              <button
                type="reset"
                onClick={close}
                className="btn-secondary"
                data-testid="cancel-button"
              >
                Cancel
              </button>
              <SubmitButton data-testid="save-button">Save</SubmitButton>
            </div>
          </Modal.Footer>
        </form>
      </Modal>
    </>
  )
}

export default AddAddress
