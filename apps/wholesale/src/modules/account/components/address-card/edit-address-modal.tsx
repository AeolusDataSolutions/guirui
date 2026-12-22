"use client"

import { deleteCustomerAddress } from "@/lib/data/customer"
import useToggleState from "@/lib/hooks/use-toggle-state"
import AddressForm from "@/modules/account/components/address-card/address-form"
import Modal from "@/modules/common/components/modal"
import Spinner from "@/modules/common/icons/spinner"
import { PencilSquare as Edit, Trash } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import { Heading, Text, clx } from "@medusajs/ui"
import React, { useState } from "react"

type EditAddressProps = {
  region: HttpTypes.StoreRegion
  address: HttpTypes.StoreCustomerAddress
  isActive?: boolean
}

const EditAddress: React.FC<EditAddressProps> = ({
  region,
  address,
  isActive = false,
}) => {
  const [removing, setRemoving] = useState(false)
  const { state, open, close } = useToggleState(false)

  const removeAddress = async () => {
    setRemoving(true)
    await deleteCustomerAddress(address.id)
    setRemoving(false)
  }

  return (
    <>
      <div
        className={clx(
          "flex h-full min-h-[220px] w-full min-w-0 flex-col justify-between border border-mist bg-paper p-6 transition-colors [overflow-wrap:anywhere]",
          {
            "border-ink": isActive,
          }
        )}
        data-testid="address-container"
      >
        <div className="flex flex-col gap-1">
          {isActive && (
            <span className="label-eyebrow mb-1 self-start bg-paper-deep px-2 py-1">
              Default
            </span>
          )}
          <Heading
            className="font-serif text-lg text-ink"
            data-testid="address-name"
          >
            {address.first_name} {address.last_name}
          </Heading>
          {address.company && (
            <Text
              className="font-sans text-sm font-medium text-ink"
              data-testid="address-company"
            >
              {address.company}
            </Text>
          )}
          <Text className="mt-2 flex flex-col gap-0.5 font-sans text-sm text-ink-soft">
            <span data-testid="address-address">
              {address.address_1}
              {address.address_2 && <span>, {address.address_2}</span>}
            </span>
            <span data-testid="address-postal-city">
              {[address.postal_code, address.city].filter(Boolean).join(", ")}
            </span>
            <span data-testid="address-province-country">
              {address.province && `${address.province}, `}
              {address.country_code?.toUpperCase()}
            </span>
          </Text>
        </div>
        <div className="mt-6 flex items-center gap-x-5 border-t border-mist pt-4">
          <button
            type="button"
            className="flex min-h-11 items-center gap-x-1.5 font-sans text-xs text-ink-soft transition-colors hover:text-ink"
            onClick={open}
            data-testid="address-edit-button"
          >
            <Edit />
            Edit
          </button>
          <button
            type="button"
            className="flex min-h-11 items-center gap-x-1.5 font-sans text-xs text-ink-soft transition-colors hover:text-ember"
            disabled={removing}
            onClick={removeAddress}
            data-testid="address-delete-button"
          >
            {removing ? <Spinner /> : <Trash />}
            Remove
          </button>
        </div>
      </div>

      <Modal isOpen={state} close={close} data-testid="edit-address-modal">
        <Modal.Title>
          <Heading className="mb-2">Edit address</Heading>
        </Modal.Title>
        <AddressForm region={region} address={address} close={close} />
      </Modal>
    </>
  )
}

export default EditAddress
