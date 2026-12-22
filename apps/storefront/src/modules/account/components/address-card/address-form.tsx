"use client"

import type { HttpTypes } from "@medusajs/types"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Modal from "@modules/common/components/modal"
import { useEffect } from "react"
import AddressFields, { useAddressAction } from "./address-fields"

type AddressFormProps = {
  /** Edits this address; adds a new one when omitted. */
  address?: HttpTypes.StoreCustomerAddress
  region: HttpTypes.StoreRegion
  close: () => void
}

/** The body of the add and edit address modals. */
export default function AddressForm({
  address,
  region,
  close,
}: AddressFormProps) {
  const [result, formAction] = useAddressAction(address?.id)

  useEffect(() => {
    if (result.success) close()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result])

  return (
    <form action={formAction}>
      <Modal.Body>
        <div className="flex flex-col gap-y-2">
          <AddressFields address={address} regions={[region]} />
        </div>
        {result.error && (
          <div
            role="alert"
            className="py-2 text-sm text-ember"
            data-testid="address-error"
          >
            {result.error}
          </div>
        )}
      </Modal.Body>
      <Modal.Footer>
        <div className="mt-6 flex gap-3">
          <button
            type="button"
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
  )
}
