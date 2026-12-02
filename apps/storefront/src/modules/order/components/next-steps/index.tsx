import {
  policyPaths,
  returnsPolicy,
  shippingPolicy,
  supportEmail,
} from "@lib/policies"
import { Eyebrow } from "@modules/common/components/label"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const steps = [
  {
    title: "We pack your order",
    body: shippingPolicy.processing,
  },
  {
    title: "Tracking arrives by email",
    body: shippingPolicy.tracking,
  },
  {
    title: "Brew your first cup",
    body: "The brew guide walks you through whisking your first cup, step by step.",
    href: "/brew",
    linkLabel: "Read the brew guide",
  },
  {
    title: "Need help?",
    body: `${returnsPolicy.summary} Write to ${supportEmail} or open your order to report a problem.`,
    href: policyPaths.returns,
    linkLabel: "Read our returns policy",
  },
]

const NextSteps = () => (
  <section
    className="flex flex-col gap-y-4 py-2"
    data-testid="next-steps"
    aria-labelledby="next-steps-heading"
  >
    <Eyebrow>Next</Eyebrow>
    <h2 id="next-steps-heading" className="editorial-heading text-storefront-mobile-heading">
      What happens next
    </h2>
    <ol className="flex flex-col gap-y-4">
      {steps.map((step, index) => (
        <li key={step.title} className="grid grid-cols-[2.5rem_1fr] gap-x-3">
          <span
            className="font-serif text-2xl text-matcha leading-none tabular-nums"
            aria-hidden="true"
          >
            {String(index + 1).padStart(2, "0")}
          </span>
          <div className="flex flex-col gap-y-1 font-sans text-sm text-ink-soft leading-relaxed">
            <span className="font-medium text-ink">{step.title}</span>
            <span>{step.body}</span>
            {step.href && step.linkLabel ? (
              <LocalizedClientLink
                href={step.href}
                className="underline underline-offset-4 text-ink hover:text-matcha w-fit transition-colors"
              >
                {step.linkLabel}
              </LocalizedClientLink>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  </section>
)

export default NextSteps
