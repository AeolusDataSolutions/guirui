import { brand } from "@lib/brand"

/**
 * Single source for customer-facing policy copy: the policy pages, the product
 * "Shipping & returns" tab, the checkout review line, the order pages and the
 * Email drafts in docs/post-purchase-lifecycle.md all quote this file.
 * Every line must pass docs/brand-claims.md.
 */

export const supportEmail = brand.email

/** Effective date of the Privacy and Terms pages. Change it with the text. */
export const policiesUpdated = "December 19, 2026"

/** Legal seller, with its street address once there is one to publish. */
export const sellerLine = [brand.seller.name, brand.seller.address]
  .filter(Boolean)
  .join(", ")

export const policyPaths = {
  returns: "/policies/returns",
  shipping: "/policies/shipping",
  privacy: "/policies/privacy",
  terms: "/policies/terms",
  contact: "/contact",
  faq: "/faq",
} as const

export const shippingPolicy = {
  processing: "Orders are packed within 1–2 business days.",
  freeShippingThreshold: { usd: 60, cad: 80 },
  freeShippingLine: "Standard shipping is free over $60 USD / $80 CAD.",
  warehouse: "Every order ships from our warehouse in the United States.",
  transit: [
    { region: "United States", standard: "3–5 business days", express: "1–2 business days" },
    { region: "Canada", standard: "5–8 business days", express: "2–4 business days" },
  ],
  ambient:
    "Matcha travels sealed at room temperature. It does not need cold shipping; keep it cool and dark once it arrives.",
  tracking: "You get a tracking link by email as soon as your parcel ships.",
  canadaDuties:
    "Orders to Canada ship from the United States. Any duties or taxes collected at delivery are shown at checkout where we can calculate them.",
}

export type ReturnCase = {
  key: "problem" | "unopened" | "opened" | "bundle" | "cancel" | "renewals"
  title: string
  remedy: string
  action: string
  /** Absent when there is nothing to do by a date. */
  window?: string
}

export const returnsPolicy = {
  name: "Returns",
  path: policyPaths.returns,
  problemWindowDays: 14,
  returnWindowDays: 30,
  refundBusinessDays: 3,
  cases: [
    {
      key: "problem",
      title: "Damaged, wrong or lost",
      remedy:
        "If it arrives damaged or leaking, is the wrong item or gets lost, we reship it or refund you in full, shipping included. You don't need to send anything back.",
      action: "Use “Report a problem” on your order with a photo and your order number.",
      window: "Within 14 days of delivery. For a lost parcel, within 14 days after its expected delivery date.",
    },
    {
      key: "unopened",
      title: "Unopened tea and unused teaware",
      remedy:
        "Refund to your original payment method, minus the original shipping. Tea must be sealed and teaware unused in its original packaging. Return postage is paid by you.",
      action: "Use “Start a return” on your order.",
      window: "Within 30 days of delivery.",
    },
    {
      key: "opened",
      title: "Opened tea",
      remedy:
        "We can't accept returns or give refunds on opened tea, including tea that isn't to your taste. It's food, so for safety we can't resell it once the seal is broken.",
      action:
        "Write to us if you would like help preparing your tea.",
    },
    {
      key: "bundle",
      title: "Sets and bundles",
      remedy:
        "Unopened parts of a bundle can be returned and are refunded in proportion to their share of the bundle price.",
      action: "Use “Start a return” on your order.",
      window: "Within 30 days of delivery.",
    },
    {
      key: "cancel",
      title: "Cancelling an order",
      remedy: "Full refund at any time before your order ships.",
      action: `Email ${brand.email} with your order number.`,
    },
    {
      key: "renewals",
      title: "Subscription renewal orders",
      remedy:
        "Renewal orders follow the same rules as one-time orders: full refund if cancelled before shipment, reship or full refund if damaged, wrong or lost, and returns accepted on unopened refills within 30 days (return postage paid by you). Opened tea cannot be returned. Cancelling a single order does not automatically cancel future renewals.",
      action: `To stop future renewals, cancel in your account under Subscriptions or email ${brand.email}.`,
    },
  ] satisfies ReturnCase[],
  refundTiming:
    "We issue refunds within 3 business days of approving your report or receiving your return. Your bank then takes 5–10 business days to show it on your card.",
  canada:
    "The same terms apply in Canada. Return postage to our US warehouse is at your cost, so unless an item arrived damaged we usually suggest keeping it.",
  lowRating:
    "Need help brewing your tea? Write to us. We'll reply personally with brewing help, though we can't refund opened tea.",
  /** One line shown before purchase: product tab, checkout review step, confirmation. */
  openedNotReturnable:
    "Opened tea can't be returned. It's food, so we can't resell it once the seal is broken. Unopened items can be returned within 30 days.",
  /** First half of the summary, for places that also show openedNotReturnable. */
  problemLine: "Damaged, wrong or lost? We reship or refund, no return needed.",
  /** Short summary for the confirmation page and email. */
  summary:
    "Damaged, wrong or lost? We reship or refund, no return needed. Unopened items can be returned within 30 days. Opened tea can't be returned.",
}

export const supportPromise = {
  responseTime: "We reply within 1 business day.",
  hours: "Monday to Friday, US Pacific time.",
}

export type FaqItem = { question: string; answer: string }

export const faq: FaqItem[] = [
  {
    question: "When will my order ship?",
    answer: `${shippingPolicy.processing} ${shippingPolicy.tracking}`,
  },
  {
    question: "How long does delivery take?",
    answer:
      "Standard shipping takes 3–5 business days in the United States and 5–8 to Canada. Express takes 1–2 business days in the United States and 2–4 to Canada.",
  },
  {
    question: "Do you offer free shipping?",
    answer: shippingPolicy.freeShippingLine,
  },
  {
    question: "My order arrived damaged, or something is missing. What now?",
    answer:
      "Open your order and choose “Report a problem”, add a photo, and we'll reship or refund you in full. You don't need to send anything back. Please let us know within 14 days of delivery.",
  },
  {
    question: "Can I return tea I've opened?",
    answer:
      "No. Tea is food, so for safety we can't resell it once it's opened.",
  },
  {
    question: "How do I return something unopened?",
    answer:
      "Open your order and choose “Start a return” within 30 days of delivery. Return postage is paid by you, and we refund the item price to your original payment method.",
  },
  {
    question: "How should I store matcha?",
    answer:
      "Keep it sealed in a cool, dry, dark place and use it within about six weeks of opening. Let a refrigerated tin come to room temperature before opening it.",
  },
  {
    question: "How do I recycle Guirui packaging?",
    answer:
      "Keep the stainless steel tin and refill it. When a refill cartridge is empty, press the foil seal into the can and recycle it with your metal cans. Flatten the cardboard box and insert and recycle them with cardboard. Recycling rules vary by area, so check your local program.",
  },
  {
    question: "Why don't you sell single-serve sticks?",
    answer:
      "Stick packs are paper laminated to foil, which most recycling programs can't take. We kept only formats you can reuse or recycle: the stainless steel tin and the all-metal 30 g refill.",
  },
  {
    question: "Can I cancel my order?",
    answer: `Yes, until it ships. Email ${brand.email} with your order number and we'll refund you in full.`,
  },
  {
    question: "How do refill subscriptions work?",
    answer:
      "When subscription enrollment is offered, your first order may include a reusable tin, and future renewals ship as a 30 g refill cartridge on the delivery schedule shown at checkout. Each renewal charges the payment method on file at the current refill price (with any subscription discount shown at checkout), plus applicable shipping and taxes. A single 30 g refill is below our free-shipping threshold ($60 USD / $80 CAD). One-time promo codes do not carry over to renewals unless stated otherwise.",
  },
  {
    question: "How do I skip, pause, or cancel a subscription?",
    answer: `Open Account → Subscriptions (you can sign in with a one-time email code, even if you checked out as a guest) to skip the next cycle, pause, or cancel anytime before your next renewal charge is processed. You can also email ${brand.email}. If a renewal has already been charged, email us before it ships for a full refund.`,
  },
  {
    question: "How do I change the card or shipping address on my subscription?",
    answer: `Sign in at Account → Subscriptions with your email code to add or update your payment method. To update the shipping address on an upcoming renewal before it is charged, email ${brand.email}.`,
  },
  {
    question: "I forgot my password.",
    answer: "Use “Forgot password?” on the sign-in page and we'll email you a reset link.",
  },
]
