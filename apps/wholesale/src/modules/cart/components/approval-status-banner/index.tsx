import { features } from "@/lib/features"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { B2BCart } from "@/types"
import { ApprovalStatusType } from "@/types/approval"
import { CheckMini, LockClosedSolid, XMarkMini } from "@medusajs/icons"
import { Text } from "@medusajs/ui"
import { useTranslations } from "next-intl"

const ApprovalStatusBanner = ({ cart }: { cart: B2BCart }) => {
  const t = useTranslations("Layout")
  const cartApprovalStatus = cart.approval_status?.status

  if (!features.approvals || !cartApprovalStatus) {
    return null
  }

  return (
    <div className="flex h-fit w-full items-center gap-2 self-stretch border-y border-mist py-4 text-ink">
      {cartApprovalStatus === ApprovalStatusType.PENDING && (
        <>
          <LockClosedSolid className="w-4 h-4" />
          <Text className="text-left">{t("approvalPending")}</Text>
        </>
      )}

      {cartApprovalStatus === ApprovalStatusType.REJECTED && (
        <>
          <XMarkMini className="w-4 h-4" />
          <Text className="text-left">
            {t.rich("approvalRejected", {
              checkout: (content) => (
                <LocalizedClientLink
                  href="/checkout"
                  className="underline underline-offset-4 hover:text-matcha"
                >
                  {content}
                </LocalizedClientLink>
              ),
            })}
          </Text>
        </>
      )}

      {cartApprovalStatus === ApprovalStatusType.APPROVED && (
        <>
          <CheckMini className="w-4 h-4" />
          <Text className="text-left">{t("approvalComplete")}</Text>
        </>
      )}
    </div>
  )
}

export default ApprovalStatusBanner
