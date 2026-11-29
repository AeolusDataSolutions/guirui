import { declineTransferRequest } from "@lib/data/orders"
import { Eyebrow } from "@modules/common/components/label"
import { Text } from "@modules/common/components/ui"
import TransferImage from "@modules/order/components/transfer-image"

export default async function TransferPage({
  params,
}: {
  params: { id: string; token: string }
}) {
  const { id, token } = params

  const { success, error } = await declineTransferRequest(id, token)

  return (
    <div className="bg-paper py-12 small:py-20">
      <div className="content-container max-w-xl">
        <div className="bg-paper-light border border-mist p-7 small:p-10 flex flex-col gap-y-6 items-start">
          <TransferImage />
          <div className="flex flex-col gap-y-4 w-full">
            <Eyebrow>Order Transfer</Eyebrow>
            {success && (
              <>
                <h1 className="editorial-heading text-2xl small:text-3xl">
                  Order transfer declined!
                </h1>
                <Text className="font-sans text-sm text-ink-soft leading-relaxed">
                  Transfer of order {id} has been successfully declined.
                </Text>
              </>
            )}
            {!success && (
              <>
                <Text className="font-sans text-sm text-ink-soft leading-relaxed">
                  There was an error declining the transfer. Please try again.
                </Text>
                {error && (
                  <Text
                    role="alert"
                    className="bg-ember/10 border border-ember/30 text-ember p-3 text-sm"
                  >
                    Error message: {error}
                  </Text>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
