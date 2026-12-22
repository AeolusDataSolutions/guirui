"use client"

import useToggleState from "@/lib/hooks/use-toggle-state"
import AddressForm from "./address-form"
import Modal from "@/modules/common/components/modal"
import { Plus } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"

const AddAddress = ({ region }: { region: HttpTypes.StoreRegion }) => {
  const { state, open, close } = useToggleState(false)

  return (
    <>
      <button
        className="flex h-full min-h-[220px] w-full flex-col justify-between border border-mist bg-paper-deep p-5 text-left transition-colors hover:bg-mist"
        onClick={open}
        data-testid="add-address-button"
      >
        <span className="font-serif text-xl text-ink">Add shipping address</span>
        <Plus />
      </button>

      <Modal isOpen={state} close={close} data-testid="add-address-modal">
        <Modal.Title>Add shipping address</Modal.Title>
        <AddressForm region={region} close={close} />
      </Modal>
    </>
  )
}

export default AddAddress
