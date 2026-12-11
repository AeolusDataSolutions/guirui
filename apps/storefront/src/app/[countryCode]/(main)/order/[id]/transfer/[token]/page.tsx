import { retrieveCustomer } from "@lib/data/customer"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Text } from "@modules/common/components/ui"
import TransferActions from "@modules/order/components/transfer-actions"
import TransferImage from "@modules/order/components/transfer-image"

export default async function TransferPage({
  params,
}: {
  params: Promise<{ id: string; token: string }>
}) {
  const { id, token } = await params
  const customer = await retrieveCustomer().catch(() => null)

  return (
    <div className="bg-paper py-16 small:py-24">
      <div className="content-container max-w-xl">
        <div className="flex flex-col gap-y-6 items-start">
          <TransferImage />
          <div className="flex flex-col gap-y-4 w-full">
            <h1 className="display text-storefront-section small:text-storefront-display">
              Add this order to your account
            </h1>
            {customer ? (
              <>
                <Text className="font-sans text-sm text-ink-soft leading-relaxed">
                  Confirm to add your guest order to {customer.email}. You can
                  then track it and start returns from your account.
                </Text>
                <TransferActions id={id} token={token} />
              </>
            ) : (
              <>
                <Text className="font-sans text-sm text-ink-soft leading-relaxed">
                  Sign in to the account that requested this order, then open
                  the link in your email again.
                </Text>
                <LocalizedClientLink href="/account" className="btn-ink w-fit">
                  Sign in
                </LocalizedClientLink>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
