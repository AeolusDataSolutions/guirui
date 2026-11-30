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
  headingSize?: "small" | "medium" | "large"
  customTrigger?: React.ReactNode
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
  headingSize: _headingSize = "large",
  customTrigger = undefined,
  forceMountContent = undefined,
  triggerable: _triggerable,
  ...props
}) => {
  return (
    <AccordionPrimitive.Item
      {...props}
      className={clx(
        "border-mist group border-t first:border-t-0 py-3",
        className
      )}
    >
      <AccordionPrimitive.Header>
        <AccordionPrimitive.Trigger className="flex w-full items-center gap-2.5 text-left py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2">
          {customTrigger || <ChevronTrigger />}
          <span className="font-sans text-sm font-medium text-ink">{title}</span>
        </AccordionPrimitive.Trigger>
        {subtitle && (
          <span className="mt-1 block text-sm text-ink-soft">{subtitle}</span>
        )}
      </AccordionPrimitive.Header>
      <AccordionPrimitive.Content
        forceMount={forceMountContent}
        className="pl-6 radix-state-closed:pointer-events-none motion-safe:radix-state-closed:animate-accordion-close motion-safe:radix-state-open:animate-accordion-open"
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
