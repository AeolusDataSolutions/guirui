import CircleMinus from "@/modules/common/icons/circle-minus"
import CirclePlus from "@/modules/common/icons/circle-plus"
import {
  Disclosure,
  DisclosureButton,
  DisclosurePanel,
} from "@headlessui/react"
import { Text, clx } from "@medusajs/ui"

export default function Accordion({
  title,
  className,
  children,
}: {
  title: string
  className?: string
  children: React.ReactNode
}) {
  return (
    <Disclosure as="div" className={clx("border-grey-20 py-3", className)}>
      <h3 className="px-1">
        <DisclosureButton className="group flex w-full items-center gap-4">
          <span className="relative size-[18px]">
            <CircleMinus className="absolute inset-0 hidden group-data-[open]:block" />
            <CirclePlus className="absolute inset-0 group-data-[open]:hidden" />
          </span>
          <Text as="span" className="text-xl font-normal text-neutral-950">
            {title}
          </Text>
        </DisclosureButton>
      </h3>
      <DisclosurePanel className="px-1">{children}</DisclosurePanel>
    </Disclosure>
  )
}
