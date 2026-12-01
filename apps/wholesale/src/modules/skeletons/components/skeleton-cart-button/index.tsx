import ShoppingBag from "@/modules/common/icons/shopping-bag"

export default function SkeletonCartButton() {
  return (
    <button className="transition-fg relative inline-flex w-fit items-center justify-center overflow-hidden outline-none txt-compact-small-plus gap-x-1.5 px-3 py-1.5 hover:bg-paper-deep">
      <ShoppingBag />
      <span className="text-sm font-normal hidden small:inline-block">
        Cart
      </span>
      <div className="bg-ink text-white text-xs px-1.5 py-px">
        0
      </div>
    </button>
  )
}
