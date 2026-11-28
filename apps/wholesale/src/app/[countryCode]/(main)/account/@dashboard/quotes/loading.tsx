import { features } from "@/lib/features"
import Spinner from "@/modules/common/icons/spinner"

export default function Loading() {
  if (!features.quotes) {
    return null
  }

  return (
    <div className="flex items-center justify-center w-full h-full text-ui-fg-base">
      <Spinner size={36} />
    </div>
  )
}
