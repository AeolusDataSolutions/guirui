import Spinner from "@modules/common/icons/spinner"

export default function Loading() {
  return (
    <div className="bg-paper flex items-center justify-center w-full min-h-[50vh] text-ink">
      <Spinner size={36} />
    </div>
  )
}
