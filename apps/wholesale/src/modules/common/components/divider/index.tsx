import { clx } from "@medusajs/ui"

const Divider = ({ className }: { className?: string }) => (
  <div className={clx("h-px w-full bg-mist my-2", className)} role="presentation" />
)

export default Divider
