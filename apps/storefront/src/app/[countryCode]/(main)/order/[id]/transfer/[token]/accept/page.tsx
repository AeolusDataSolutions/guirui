import { acceptTransferRequest } from "@lib/data/orders"
import { Text } from "@modules/common/components/ui"
import TransferImage from "@modules/order/components/transfer-image"
import { redirect } from "next/navigation"

export default async function TransferAcceptPage({
  params,
}: {
  params: Promise<{ countryCode: string; id: string; token: string }>
}) {
  const { countryCode, id, token } = await params

  const { success } = await acceptTransferRequest(id, token)

  if (success) {
    redirect(`/${countryCode}/account/orders/details/${id}`)
  }

  return (
    <div className="bg-paper py-16 small:py-24">
      <div className="content-container max-w-xl">
        <div className="flex flex-col gap-y-6 items-start">
          <TransferImage />
          <div className="flex flex-col gap-y-4 w-full">
            <h1 className="display text-storefront-section small:text-storefront-display">
              We couldn&#39;t add this order
            </h1>
            <Text className="font-sans text-sm text-ink-soft leading-relaxed">
              The link may have expired or already been used. Make sure
              you&#39;re signed in to the account that requested it, or request
              the transfer again from your account&#39;s Orders page.
            </Text>
          </div>
        </div>
      </div>
    </div>
  )
}
