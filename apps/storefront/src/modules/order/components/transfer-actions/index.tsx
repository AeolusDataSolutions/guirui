"use client"

import { acceptTransferRequest, declineTransferRequest } from "@lib/data/orders"
import { Text } from "@modules/common/components/ui"
import { useParams, useRouter } from "next/navigation"
import { useState } from "react"

// Backend errors name internal ids ("Order order_01… does not have an
// order transfer request"), so shoppers get one plain explanation instead.
const LINK_FAILED =
  "This link has expired or was already used. Request the transfer again from your account's Orders page."

type Status = "idle" | "accepting" | "declining" | "accepted" | "declined"

const TransferActions = ({ id, token }: { id: string; token: string }) => {
  const router = useRouter()
  const { countryCode } = useParams<{ countryCode: string }>()
  const [status, setStatus] = useState<Status>("idle")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const accept = async () => {
    setStatus("accepting")
    setErrorMessage(null)
    const { success } = await acceptTransferRequest(id, token)
    if (!success) {
      setErrorMessage(LINK_FAILED)
      setStatus("idle")
      return
    }
    setStatus("accepted")
    // Show the order that just moved into the account.
    router.push(`/${countryCode}/account/orders/details/${id}`)
  }

  const decline = async () => {
    setStatus("declining")
    setErrorMessage(null)
    const { success } = await declineTransferRequest(id, token)
    if (!success) {
      setErrorMessage(LINK_FAILED)
      setStatus("idle")
      return
    }
    setStatus("declined")
  }

  if (status === "accepted") {
    return (
      <Text className="font-sans text-sm text-ink-soft" role="status">
        Order added. Opening it now…
      </Text>
    )
  }

  if (status === "declined") {
    return (
      <Text className="font-sans text-sm text-ink-soft" role="status">
        Request cancelled. The order stays as it was.
      </Text>
    )
  }

  const busy = status === "accepting" || status === "declining"

  return (
    <div className="flex flex-col gap-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          className="btn-ink"
          onClick={accept}
          disabled={busy}
        >
          {status === "accepting" ? "Adding…" : "Add to my account"}
        </button>
        <button
          type="button"
          className="font-sans text-sm text-ink-soft underline underline-offset-4 hover:text-ink transition-colors disabled:opacity-50"
          onClick={decline}
          disabled={busy}
        >
          {status === "declining" ? "Cancelling…" : "Cancel request"}
        </button>
      </div>
      {errorMessage && (
        <Text
          role="alert"
          className="bg-ember/10 border border-ember/30 text-ember p-3 text-sm"
        >
          {errorMessage}
        </Text>
      )}
    </div>
  )
}

export default TransferActions
