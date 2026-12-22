"use client"

import type { HttpTypes } from "@medusajs/types"
import Modal from "@modules/common/components/modal"
import { useEffect } from "react"
import AddressFields, { useAddressAction } from "./address-fields"

type AddressFormProps = {
  address?: HttpTypes.StoreCustomerAddress
  region: HttpTypes.StoreRegion
  close: () => void
}

export default function AddressForm({
  address,
  region,
  close,
}: AddressFormProps) {
  const [result, action, pending] = useAddressAction(address?.id)

  useEffect(() => {
    if (result.success) close()
  }, [result.success, close])

  return (
    <form action={action} className="flex min-h-0 flex-col">
      <Modal.Body>
        <AddressFields address={address} regions={[region]} />
      </Modal.Body>
      {result.error && (
        <div
          role="alert"
          className="mt-2 max-h-16 shrink-0 overflow-y-auto text-sm text-ember"
          data-testid="address-error"
        >
          {result.error}
        </div>
      )}
      <Modal.Footer>
        <button
          type="button"
          onClick={close}
          disabled={pending}
          className="btn-secondary"
          data-testid="cancel-button"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={pending}
          className="btn-ink"
          data-testid="save-button"
        >
          {pending ? "Saving…" : "Save"}
        </button>
      </Modal.Footer>
    </form>
  )
}
