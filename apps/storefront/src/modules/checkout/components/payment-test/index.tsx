import { clx } from "@modules/common/components/ui"

const PaymentTest = ({ className }: { className?: string }) => {
  return (
    <span
      className={clx(
        "inline-flex items-center border border-ember/40 bg-paper-deep px-2.5 py-0.5 text-ember rounded-none text-storefront-small",
        className
      )}
    >
      <span className="font-semibold mr-1">Attention:</span> For testing purposes
      only.
    </span>
  )
}

export default PaymentTest
