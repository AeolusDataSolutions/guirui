import { declineTransferRequest } from "@lib/data/orders"
import { Text } from "@modules/common/components/ui"
import TransferImage from "@modules/order/components/transfer-image"

export default async function TransferDeclinePage({
  params,
}: {
  params: Promise<{ id: string; token: string }>
}) {
  const { id, token } = await params

  const { success } = await declineTransferRequest(id, token)

  return (
    <div className="bg-paper py-16 small:py-24">
      <div className="content-container max-w-xl">
        <div className="flex flex-col gap-y-6 items-start">
          <TransferImage />
          <div className="flex flex-col gap-y-4 w-full">
            <h1 className="display text-storefront-section small:text-storefront-display">
              {success ? "Request cancelled" : "We couldn't cancel this request"}
            </h1>
            <Text className="font-sans text-sm text-ink-soft leading-relaxed">
              {success
                ? "The order stays as it was. You can request it again from your account's Orders page."
                : "The link may have expired or already been used."}
            </Text>
          </div>
        </div>
      </div>
    </div>
  )
}
