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
    <Disclosure as="div" defaultOpen={defaultOpen} className="group border-b border-mist py-3">
      <h3>
        <DisclosureButton className="flex min-h-control w-full items-center gap-2.5 py-1 text-left font-sans text-sm font-medium text-ink focus:outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-ink">
          <svg
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="size-3.5 shrink-0 -rotate-90 text-ink-muted group-data-[open]:rotate-0 motion-safe:transition-transform motion-safe:duration-200"
          >
            <polyline points="4 6 8 10 12 6" />
          </svg>
          {title}
        </DisclosureButton>
      </h3>
      <DisclosurePanel className="pl-6 text-storefront-small text-ink-muted">
        {children}
      </DisclosurePanel>
    </Disclosure>
  )
}
