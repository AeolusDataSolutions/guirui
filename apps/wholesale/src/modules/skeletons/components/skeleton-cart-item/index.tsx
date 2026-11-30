import { Container } from "@medusajs/ui"

const SkeletonCartItem = () => {
  return (
    <Container className="flex gap-4 w-full h-full items-center justify-between animate-pulse">
      <div className="flex gap-x-4 items-start">
        <div className="bg-paper-deep w-20 h-20" />
        <div className="flex flex-col gap-y-2 justify-between min-h-full self-stretch">
          <div className="flex flex-col gap-y-1">
            <div className="w-10 h-2 bg-paper-deep" />
            <div className="w-32 h-4 bg-paper-deep" />
            <div className="w-24 h-3 bg-paper-deep" />
          </div>
          <div className="flex small:flex-row flex-col gap-2">
            <div className="flex gap-x-2">
              <div className="w-20 h-6 bg-paper-deep" />
              <div className="w-20 h-6 bg-paper-deep" />
              <div className="w-20 h-6 bg-paper-deep" />
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-col items-start justify-between min-h-full self-stretch">
        <div className="w-20 h-4 bg-paper-deep" />
      </div>
    </Container>
  )
}

export default SkeletonCartItem
