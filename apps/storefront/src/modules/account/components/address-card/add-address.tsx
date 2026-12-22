"use client"

import { Plus } from "@medusajs/icons"

import useToggleState from "@lib/hooks/use-toggle-state"
import { HttpTypes } from "@medusajs/types"
import Modal from "@modules/common/components/modal"
import AddressForm from "./address-form"

const AddAddress = ({
  region,
}: {
  region: HttpTypes.StoreRegion
  addresses: HttpTypes.StoreCustomerAddress[]
}) => {
  const { state, open, close } = useToggleState(false)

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
        <AddressForm region={region} close={close} />
      </Modal>
    </>
  )
}

export default AddAddress
