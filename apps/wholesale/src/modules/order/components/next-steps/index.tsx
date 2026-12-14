import LocalizedClientLink from "@/modules/common/components/localized-client-link"

const WHOLESALE_SUPPORT_EMAIL = "cafes@guiruimatcha.com"

const steps = [
  {
    title: "Confirmation and invoice sent",
    body: "Your order confirmation and PDF invoice have been emailed to your account address.",
  },
  {
    title: "We pack your order",
    body: "Wholesale orders are packed from cold-stored stock and ship within 1–2 business days.",
  },
  {
    title: "Tracking arrives by email",
    body: "We'll send tracking details as soon as your shipment leaves our warehouse.",
  },
  {
    title: "Need help?",
    body: `Questions about your shipment, standing orders, or invoice? Write to ${WHOLESALE_SUPPORT_EMAIL} or view your orders in your account.`,
    href: "/account/orders",
    linkLabel: "View your orders",
  },
]

const NextSteps = () => (
  <section
    className="flex flex-col gap-y-4 py-2"
    data-testid="next-steps"
    aria-labelledby="next-steps-heading"
  >
    <h2
      id="next-steps-heading"
      className="editorial-heading text-storefront-mobile-heading"
    >
      What happens next
    </h2>
    <ol className="flex flex-col gap-y-4">
      {steps.map((step, index) => (
        <li key={step.title} className="grid grid-cols-[2.5rem_1fr] gap-x-3">
          <span
            className="font-serif text-2xl leading-none tabular-nums text-matcha"
            aria-hidden="true"
          >
            {String(index + 1).padStart(2, "0")}
          </span>
          <div className="flex flex-col gap-y-1 font-sans text-sm leading-relaxed text-ink-soft">
            <span className="font-medium text-ink">{step.title}</span>
            <span>{step.body}</span>
            {step.href && step.linkLabel ? (
              <LocalizedClientLink
                href={step.href}
                className="w-fit text-ink underline underline-offset-4 transition-colors hover:text-matcha"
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
