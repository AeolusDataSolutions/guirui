import { clx } from "@modules/common/components/ui"
import * as AccordionPrimitive from "@radix-ui/react-accordion"
import React from "react"

type AccordionItemProps = AccordionPrimitive.AccordionItemProps & {
  title: string
  subtitle?: string
  description?: string
  required?: boolean
  tooltip?: string
  forceMountContent?: true
  headingAs?: "h2" | "h3"
  headingSize?: "small" | "medium" | "large"
  customTrigger?: React.ReactNode
  indicator?: "chevron" | "plus"
  complete?: boolean
  active?: boolean
  triggerable?: boolean
  children: React.ReactNode
}

type AccordionProps =
  | (AccordionPrimitive.AccordionSingleProps &
      React.RefAttributes<HTMLDivElement>)
  | (AccordionPrimitive.AccordionMultipleProps &
      React.RefAttributes<HTMLDivElement>)

const Accordion: React.FC<AccordionProps> & {
  Item: React.FC<AccordionItemProps>
} = ({ children, ...props }) => {
  return (
    <AccordionPrimitive.Root {...props}>{children}</AccordionPrimitive.Root>
  )
}

const Item: React.FC<AccordionItemProps> = ({
  title,
  subtitle,
  description,
  children,
  className,
  headingAs = "h2",
  headingSize: _headingSize = "large",
  customTrigger = undefined,
  indicator = "chevron",
  forceMountContent = undefined,
  triggerable: _triggerable,
  ...props
}) => {
  const Heading = headingAs
  return (
    <AccordionPrimitive.Item
      {...props}
      className={clx(
        "border-mist group border-t first:border-t-0 py-3",
        className
      )}
    >
      <AccordionPrimitive.Header asChild>
        <Heading className="m-0">
          <AccordionPrimitive.Trigger className="flex w-full items-center gap-2.5 text-left py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
            {customTrigger || (indicator === "plus" ? <PlusTrigger /> : <ChevronTrigger />)}
            <span className="font-sans text-sm font-medium text-ink">{title}</span>
          </AccordionPrimitive.Trigger>
        </Heading>
      </AccordionPrimitive.Header>
      {subtitle && (
        <span className="mt-1 block text-sm text-ink-soft">{subtitle}</span>
      )}
      <AccordionPrimitive.Content
        forceMount={forceMountContent}
        className={clx(
          "radix-state-closed:pointer-events-none motion-safe:radix-state-closed:animate-accordion-close motion-safe:radix-state-open:animate-accordion-open",
          indicator === "chevron" && "pl-6"
        )}
      >
        <div className="max-w-prose text-storefront-small text-ink-muted">
          {description && <p className="pb-2">{description}</p>}
          <div className="w-full">{children}</div>
        </div>
      </AccordionPrimitive.Content>
    </AccordionPrimitive.Item>
  )
}

Accordion.Item = Item

const PlusTrigger = () => (
  <svg aria-hidden="true" viewBox="0 0 16 16" className="order-last ml-auto size-4 shrink-0 text-ink-muted">
    <path d="M3 8h10" stroke="currentColor" />
    <path d="M8 3v10" stroke="currentColor" className="group-radix-state-open:hidden" />
  </svg>
)

const ChevronTrigger = () => (
  <svg
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="w-3.5 h-3.5 shrink-0 text-ink-muted -rotate-90 group-radix-state-open:rotate-0 motion-safe:transition-transform motion-safe:duration-200"
  >
    <polyline points="4 6 8 10 12 6" />
  </svg>
)

export default Accordion
