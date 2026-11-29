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
      viewBox="56 33.25 488 125.5"
      width={488}
      height={125.5}
      fill={inverse ? "#FBF9F4" : "#353B29"}
      className={clx("block h-auto shrink-0", className)}
      aria-hidden="true"
      focusable="false"
    >
      <use href={`${brand.wordmarkPath}#guirui-wordmark`} />
    </svg>
  )
}
