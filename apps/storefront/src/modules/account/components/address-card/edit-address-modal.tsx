"use client"

import { deleteCustomerAddress } from "@lib/data/customer"
import useToggleState from "@lib/hooks/use-toggle-state"
import { PencilSquare as Edit, Trash } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import Modal from "@modules/common/components/modal"
import { Text, clx } from "@modules/common/components/ui"
import Spinner from "@modules/common/icons/spinner"
import React, { useState } from "react"
import AddressForm from "./address-form"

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
          "flex h-full min-h-[220px] w-full flex-col justify-between border-t border-mist py-6",
          {
            "bg-paper-deep px-6": isActive,
          }
        )}
        data-testid="address-container"
      >
        <div className="flex flex-col">
          <h2
            className="editorial-heading text-left text-storefront-mobile-heading"
            data-testid="address-name"
          >
            {address.first_name} {address.last_name}
          </h2>
          {address.company && (
            <Text
              className="mt-1 label-eyebrow"
              data-testid="address-company"
            >
              {address.company}
            </Text>
          )}
          <Text className="mt-3 flex flex-col text-left text-sm leading-relaxed text-ink-soft">
            <span data-testid="address-address">
              {address.address_1}
              {address.address_2 && <span>, {address.address_2}</span>}
            </span>
            <span data-testid="address-postal-city">
              {address.postal_code}, {address.city}
            </span>
            <span data-testid="address-province-country">
              {address.province && `${address.province}, `}
              {address.country_code?.toUpperCase()}
            </span>
          </Text>
        </div>
        <div className="flex items-center gap-x-5 border-t border-mist pt-4">
          <button
            type="button"
            className="flex items-center gap-x-1.5 text-storefront-small text-ink-soft transition-colors hover:text-ink"
            onClick={open}
            data-testid="address-edit-button"
          >
            <Edit />
            Edit
          </button>
          <button
            type="button"
            className="flex items-center gap-x-1.5 text-storefront-small text-ink-soft transition-colors hover:text-ember"
            onClick={removeAddress}
            data-testid="address-delete-button"
          >
            {removing ? <Spinner /> : <Trash />}
            Remove
          </button>
        </div>
      </div>

      <Modal isOpen={state} close={close} data-testid="edit-address-modal">
        <Modal.Title>Edit address</Modal.Title>
        <AddressForm region={region} address={address} close={close} />
      </Modal>
    </>
  )
}

export default EditAddress
