"use client"

import useToggleState from "@/lib/hooks/use-toggle-state"
import AddressForm from "@/modules/account/components/address-card/address-form"
import Modal from "@/modules/common/components/modal"
import { Plus } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import { Heading } from "@medusajs/ui"

const AddAddress = ({ region, suggestion }: {
  region: HttpTypes.StoreRegion
  suggestion: HttpTypes.StoreCreateCustomerAddress | null
}) => {
  const initial = region.countries?.some((country) => country.iso_2 === suggestion?.country_code)
    ? suggestion
    : null
  const { state, open, close } = useToggleState(false)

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

      <Modal isOpen={state} close={close} data-testid="add-address-modal">
        <Modal.Title>
          <Heading className="mb-2">Add address</Heading>
        </Modal.Title>
        <AddressForm region={region} suggestion={initial} close={close} />
      </Modal>
    </>
  )
}

export default AddAddress
