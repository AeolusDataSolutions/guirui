import { getPaymentInfo } from "@/lib/constants"
import Divider from "@/modules/common/components/divider"
import Radio from "@/modules/common/components/radio"
import { RadioGroup } from "@headlessui/react"
import { Text, clx } from "@medusajs/ui"

export default function PaymentContainer({
  paymentProviderId,
  selectedPaymentOptionId,
}: {
  paymentProviderId: string
  selectedPaymentOptionId: string | null
}) {
  const paymentInfo = getPaymentInfo(paymentProviderId)
  const selected = selectedPaymentOptionId === paymentProviderId

  return (
    <>
      <RadioGroup.Option
        value={paymentProviderId}
        className={clx(
          "flex cursor-pointer flex-col gap-y-2 py-2 text-small-regular",
          { "border-ui-border-interactive": selected }
        )}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-x-4">
            <Radio checked={selected} />
            <Text className="text-base-regular">{paymentInfo?.title}</Text>
          </div>
          <span className="text-ui-fg-base">{paymentInfo?.icon}</span>
        </div>
      </RadioGroup.Option>
      <Divider />
    </>
  )
}
