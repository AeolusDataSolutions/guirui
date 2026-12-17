import { brand } from "@lib/brand"
import { clx } from "@modules/common/components/ui"

export default function Wordmark({
  className,
  inverse = false,
}: {
  className?: string
  inverse?: boolean
}) {
  return (
    <svg
      viewBox="54 30 492 134"
      width={492}
      height={134}
      fill="currentColor"
      className={clx("block h-auto shrink-0 overflow-visible", inverse ? "text-paper" : "text-ink", className)}
      aria-hidden="true"
      focusable="false"
    >
      <use href={`${brand.wordmarkPath}#guirui-wordmark`} />
    </svg>
  )
}
