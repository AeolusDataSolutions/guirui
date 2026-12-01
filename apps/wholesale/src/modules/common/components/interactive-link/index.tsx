import { ArrowUpRightMini } from "@medusajs/icons"
import { Text } from "@medusajs/ui"
import LocalizedClientLink from "../localized-client-link"

type InteractiveLinkProps = {
  href: string
  children?: React.ReactNode
  onClick?: () => void
}

const InteractiveLink = ({
  href,
  children,
  onClick,
  ...props
}: InteractiveLinkProps) => {
  return (
    <LocalizedClientLink
      className="group flex items-center gap-x-1 underline underline-offset-4 hover:text-matcha"
      href={href}
      onClick={onClick}
      {...props}
    >
      <Text className="text-inherit">{children}</Text>
      <ArrowUpRightMini
        className="motion-safe:group-hover:rotate-45 motion-safe:transition-transform motion-safe:duration-150"
        aria-hidden="true"
      />
    </LocalizedClientLink>
  )
}

export default InteractiveLink
