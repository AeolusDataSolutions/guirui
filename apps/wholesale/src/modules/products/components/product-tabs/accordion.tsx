import CircleMinus from "@/modules/common/icons/circle-minus"
import CirclePlus from "@/modules/common/icons/circle-plus"
import {
  Disclosure,
  DisclosureButton,
  DisclosurePanel,
} from "@headlessui/react"

export default function Accordion({
  title,
  defaultOpen,
  children,
}: {
  title: string
  defaultOpen?: boolean
  children: React.ReactNode
}) {
  return (
    <Disclosure as="div" defaultOpen={defaultOpen} className="border-b border-mist">
      <h3>
        <DisclosureButton className="group flex min-h-control w-full items-center gap-3 py-2 text-left font-sans text-sm font-medium">
          <span aria-hidden="true" className="relative size-[18px] shrink-0">
            <CircleMinus className="absolute inset-0 hidden group-data-[open]:block" />
            <CirclePlus className="absolute inset-0 group-data-[open]:hidden" />
          </span>
          {title}
        </DisclosureButton>
      </h3>
      <DisclosurePanel className="pl-7 text-storefront-small text-ink-muted">
        {children}
      </DisclosurePanel>
    </Disclosure>
  )
}
