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
    body: `Questions about your shipment, standing orders, or invoice? Write to ${WHOLESALE_SUPPORT_EMAIL}.`,
  },
]

const NextSteps = () => (
  <section
    className="flex flex-col gap-y-6"
    data-testid="next-steps"
    aria-labelledby="next-steps-heading"
  >
    <h2
      id="next-steps-heading"
      className="editorial-heading text-storefront-mobile-heading"
    >
      What happens next
    </h2>
    <ol className="grid grid-cols-1 gap-x-10 gap-y-6 small:grid-cols-2">
      {steps.map((step, index) => (
        <li key={step.title} className="grid grid-cols-[2.25rem_1fr] gap-x-3">
          <span
            className="font-serif text-2xl leading-none tabular-nums text-matcha"
            aria-hidden="true"
          >
            {String(index + 1).padStart(2, "0")}
          </span>
          <div className="flex flex-col gap-y-1 font-sans text-sm leading-relaxed text-ink-soft">
            <span className="font-medium text-ink">{step.title}</span>
            <span>{step.body}</span>
          </div>
        </li>
      ))}
    </ol>
    <div className="flex flex-wrap items-center gap-3 pt-2">
      <LocalizedClientLink href="/account/orders" className="btn-ink">
        View your orders
      </LocalizedClientLink>
      <LocalizedClientLink href="/store" className="btn-secondary">
        Continue shopping
      </LocalizedClientLink>
    </div>
  </section>
)

export default NextSteps
