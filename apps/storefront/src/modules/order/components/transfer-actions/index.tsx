"use client"

import { acceptTransferRequest, declineTransferRequest } from "@lib/data/orders"
import { Text } from "@modules/common/components/ui"
import { useState } from "react"

type TransferStatus = "pending" | "success" | "error"

const TransferActions = ({ id, token }: { id: string; token: string }) => {
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [status, setStatus] = useState<{
    accept: TransferStatus | null
    decline: TransferStatus | null
  } | null>({
    accept: null,
    decline: null,
  })

  const acceptTransfer = async () => {
    setStatus({ accept: "pending", decline: null })
    setErrorMessage(null)

    const { success, error } = await acceptTransferRequest(id, token)

    if (error) setErrorMessage(error)
    setStatus({ accept: success ? "success" : "error", decline: null })
  }

  const declineTransfer = async () => {
    setStatus({ accept: null, decline: "pending" })
    setErrorMessage(null)

    const { success, error } = await declineTransferRequest(id, token)

    if (error) setErrorMessage(error)
    setStatus({ accept: null, decline: success ? "success" : "error" })
  }

  return (
    <div className="flex flex-col gap-y-4">
      {status?.accept === "success" && (
        <Text className="bg-matcha-pale border border-matcha/30 text-matcha-dark p-4 text-sm">
          Order transferred successfully!
        </Text>
      )}
      {status?.decline === "success" && (
        <Text className="bg-matcha-pale border border-matcha/30 text-matcha-dark p-4 text-sm">
          Order transfer declined successfully!
        </Text>
      )}
      {status?.accept !== "success" && status?.decline !== "success" && (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className="btn-matcha"
            onClick={acceptTransfer}
            disabled={
              status?.accept === "pending" || status?.decline === "pending"
            }
          >
            {status?.accept === "pending" ? "Accepting…" : "Accept transfer"}
          </button>
          <button
            type="button"
            className="btn-outline"
            onClick={declineTransfer}
            disabled={
              status?.accept === "pending" || status?.decline === "pending"
            }
          >
            {status?.decline === "pending"
              ? "Declining…"
              : "Decline transfer"}
          </button>
        </div>
      )}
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
