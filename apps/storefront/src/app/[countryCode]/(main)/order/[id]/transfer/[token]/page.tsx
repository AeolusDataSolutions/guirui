import { Eyebrow } from "@modules/common/components/label"
import { Text } from "@modules/common/components/ui"
import TransferActions from "@modules/order/components/transfer-actions"
import TransferImage from "@modules/order/components/transfer-image"

export default async function TransferPage({
  params,
}: {
  params: { id: string; token: string }
}) {
  const { id, token } = params

  return (
    <div className="bg-paper py-12 small:py-20">
      <div className="content-container max-w-xl">
        <div className="bg-paper-light border border-mist p-7 small:p-10 flex flex-col gap-y-6 items-start">
          <TransferImage />
          <div className="flex flex-col gap-y-4 w-full">
            <Eyebrow>Order Transfer</Eyebrow>
            <h1 className="editorial-heading text-2xl small:text-3xl">
              Transfer request for order {id}
            </h1>
            <Text className="font-sans text-sm text-ink-soft leading-relaxed">
              You&#39;ve received a request to transfer ownership of your order
              ({id}). If you agree to this request, you can approve the transfer
              by clicking the button below.
            </Text>
            <div className="w-full h-px bg-mist" />
            <Text className="font-sans text-sm text-ink-soft leading-relaxed">
              If you accept, the new owner will take over all responsibilities
              and permissions associated with this order.
            </Text>
            <Text className="font-sans text-sm text-ink-soft leading-relaxed">
              If you do not recognize this request or wish to retain ownership,
              no further action is required.
            </Text>
            <div className="w-full h-px bg-mist" />
            <TransferActions id={id} token={token} />
          </div>
        </div>
      </div>
    </div>
  )
}
