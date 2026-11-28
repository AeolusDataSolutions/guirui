import { features } from "@/lib/features"
import LocalizedClientLink from "@/modules/common/components/localized-client-link"
import { B2BCart } from "@/types"
import { ApprovalStatusType } from "@/types/approval"
import { CheckMini, LockClosedSolid, XMarkMini } from "@medusajs/icons"
import { Container, Text } from "@medusajs/ui"
import { useTranslations } from "next-intl"

const ApprovalStatusBanner = ({ cart }: { cart: B2BCart }) => {
  const t = useTranslations("Layout")
  const cartApprovalStatus = cart.approval_status?.status

  if (!features.approvals || !cartApprovalStatus) {
    return null
  }

  return (
    <Container className="flex gap-2 self-stretch relative w-full h-fit overflow-hidden items-center">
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
                  className="text-ui-bg-interactive hover:text-ui-fg-interactive-hover"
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
    </Container>
  )
}

export default ApprovalStatusBanner
