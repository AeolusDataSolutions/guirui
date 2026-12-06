const SkeletonProductPreview = () => {
  return (
    <div className="animate-pulse">
      <div className="aspect-square w-full bg-paper-deep" />
      <div className="space-y-2 pt-3">
        <div className="h-5 w-3/4 bg-paper-deep" />
        <div className="h-4 w-1/2 bg-paper-deep" />
      </div>
    </div>
  )
}

export default SkeletonProductPreview
