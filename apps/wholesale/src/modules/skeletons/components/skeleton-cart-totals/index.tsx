import Divider from "@/modules/common/components/divider"

const SkeletonCartTotals = ({ header = true }) => {
  return (
    <div className="flex flex-col">
      {header && <div className="w-32 h-4 bg-paper-deep mb-4"></div>}
      <div className="flex items-center justify-between">
        <div className="w-32 h-3 bg-paper-deep"></div>
        <div className="w-32 h-3 bg-paper-deep"></div>
      </div>

      <div className="flex items-center justify-between my-4">
        <div className="w-24 h-3 bg-paper-deep"></div>
        <div className="w-24 h-3 bg-paper-deep"></div>
      </div>

      <div className="flex items-center justify-between">
        <div className="w-28 h-3 bg-paper-deep "></div>
        <div className="w-20 h-3 bg-paper-deep"></div>
      </div>

      <Divider className="my-2" />

      <div className="flex items-center justify-between">
        <div className="w-32 h-6 bg-paper-deep mb-4"></div>
        <div className="w-24 h-6 bg-paper-deep mb-4"></div>
      </div>
      <Divider className="my-2" />
    </div>
  )
}

export default SkeletonCartTotals
