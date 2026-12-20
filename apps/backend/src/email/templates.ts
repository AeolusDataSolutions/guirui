import { createElement } from "react"
import { render } from "@react-email/render"
import type { EmailEventPayload } from "./payload"
import {
  companyAddress,
  companyAddressUs,
  companyName,
  ServiceEmailLayout,
  type EmailBlock,
} from "./service-email-layout"
import { type OrderSummaryItem, type OrderSummaryRow } from "./order-summary"
import { shipmentText, type ShipmentBlock } from "./shipment-blocks"

const text = (value: unknown): string =>
  typeof value === "string" || typeof value === "number" ? String(value).trim() : ""

const records = (value: unknown): Record<string, unknown>[] =>
  Array.isArray(value)
    ? value.filter((item) => item && typeof item === "object" && !Array.isArray(item))
    : []

const line = (label: string, value: unknown) => text(value) ? `${label}: ${text(value)}` : ""

function money(value: unknown, currency: unknown): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return ""
  const code = text(currency).toUpperCase()
  if (!/^[A-Z]{3}$/.test(code)) return ""
  return new Intl.NumberFormat("en", { style: "currency", currency: code, currencyDisplay: "code" }).format(value)
}

function details(items: unknown): string[] {
  return records(items).map((item) => {
    const name = text(item.ItemName || item.ProductTitle)
    return name ? `• ${text(item.Quantity) || "1"} × ${name}` : ""
  }).filter(Boolean)
}

function card(brand: unknown, last4: unknown): string {
  const digits = text(last4)
  if (!/^\d{4}$/.test(digits)) return ""
  return `Payment card: ${[text(brand), `•••• ${digits}`].filter(Boolean).join(" ")}`
}

type OptionalBlock = EmailBlock | undefined

function action(label: string, value: unknown, primary = true): OptionalBlock {
  const url = text(value)
  if (!/^https?:\/\/[^\s]+$/i.test(url) || /[\\\x00-\x1f\x7f]/.test(url)) return undefined

  try {
    const parsed = new URL(url)
    if (!parsed.hostname || parsed.username || parsed.password) return undefined
    return { kind: "action", label, url, primary }
  } catch {
    return undefined
  }
}

function summary(title: string, lines: string[]): OptionalBlock {
  const available = lines.filter(Boolean)
  return available.length ? { kind: "summary", title, lines: available } : undefined
}

function totalRow(label: string, value: string, emphasis = false): OrderSummaryRow | undefined {
  return value ? { label, value, ...(emphasis ? { emphasis: true } : {}) } : undefined
}

function orderTotals(p: EmailEventPayload["properties"]) {
  return [
    totalRow("Subtotal", money(p.Subtotal, p.Currency)),
    totalRow("Shipping", money(p.ShippingTotal, p.Currency)),
    totalRow("Tax", money(p.TaxTotal, p.Currency)),
    totalRow("Discount", typeof p.DiscountTotal === "number" && p.DiscountTotal > 0 ? money(-p.DiscountTotal, p.Currency) : ""),
    totalRow("Total", money(p.TotalValue ?? p.Total, p.Currency), true),
  ]
}

function orderSummaryItems(items: unknown, currency: unknown): OrderSummaryItem[] {
  return records(items).flatMap((item) => {
    const name = text(item.ItemName || item.ProductTitle)
    if (!name) return []
    const rawVariant = text(item.VariantName)
    const cadence = text(item.SubscriptionCadence)
    const futureDeliveries = text(item.FutureDeliveries)
    const variant = rawVariant && !/^default(?:\s+variant)?$/i.test(rawVariant) ? rawVariant : undefined
    const quantity = text(item.Quantity) || "1"
    const numericQty = Number(quantity)
    const lineAmount =
      typeof item.ItemPrice === "number" &&
      Number.isFinite(item.ItemPrice) &&
      Number.isFinite(numericQty) &&
      numericQty > 0
        ? item.ItemPrice * numericQty
        : undefined
    const price = lineAmount !== undefined ? money(lineAmount, currency) : ""

    const description = [variant, cadence && `Subscription · ${cadence}`, futureDeliveries && `Future deliveries: ${futureDeliveries}`].filter(Boolean).join(" · ")
    return [{ name, quantity, ...(description ? { variant: description } : {}), ...(price ? { price } : {}) }]
  })
}

function message(subject: string, ...parts: OptionalBlock[]) {
  const blocks = parts.filter((part): part is EmailBlock => Boolean(part))
  return { subject, blocks }
}

function safeUrl(value: unknown): string | undefined {
  const link = action("", value)
  return link && typeof link !== "string" && link.kind === "action" ? link.url : undefined
}

const countryNames = new Intl.DisplayNames(["en"], { type: "region" })

function countryName(value: unknown): string {
  const code = text(value).toUpperCase()
  return /^[A-Z]{2}$/.test(code) ? countryNames.of(code) ?? code : code
}

/** Written the way a label reads. A country on its own is not an address. */
function deliveryAddress(value: unknown): string[] {
  const [address] = records([value])
  if (!address) return []
  const region = [text(address.Province), text(address.PostalCode)].filter(Boolean).join(" ")
  const lines = [
    [text(address.FirstName), text(address.LastName)].filter(Boolean).join(" "),
    text(address.Company),
    text(address.Address1),
    text(address.Address2),
    [text(address.City), region].filter(Boolean).join(", "),
  ].filter(Boolean)
  return lines.length ? [...lines, countryName(address.CountryCode)].filter(Boolean) : []
}

/** One entry per parcel: a number entered twice is still one parcel. */
function parcelsOf(value: unknown): { number?: string; url?: string }[] {
  const parcels = new Map<string, { number?: string; url?: string }>()
  for (const item of records(value)) {
    const number = text(item.Number) || undefined
    const url = safeUrl(item.URL)
    const key = number ? `n:${number.toUpperCase()}` : url ? `u:${url}` : undefined
    if (!key) continue
    const seen = parcels.get(key)
    parcels.set(key, seen ? { ...seen, url: seen.url ?? url } : { number, url })
  }
  return [...parcels.values()]
}

/** The shipping email for retail and wholesale alike: tracking, then what is inside. */
function shipmentNotice(
  p: EmailEventPayload["properties"],
  ref: string,
  company: string,
  greeting: string | undefined,
): ShipmentBlock {
  const tracking = parcelsOf(p.Tracking)
  const canTrack = tracking.some((item) => item.url)
  const shipped = `Your order${company ? ` for ${company}` : ""} has shipped.`
  return {
    kind: "shipment",
    intro: [greeting, canTrack ? `${shipped} You can track it below.` : shipped]
      .filter((part): part is string => Boolean(part)),
    parcels: tracking.map((item, index) => ({
      label: tracking.length > 1 ? `Track parcel ${index + 1}` : "Track your parcel",
      ...item,
    })),
    ...parcelContents(p, ref),
    addressTitle: "Shipping to",
  }
}

/** The order confirmation, in the same layout as the shipping and delivery emails. */
function orderConfirmation(
  p: EmailEventPayload["properties"],
  ref: string,
  intro: (string | undefined)[],
  totals: (OrderSummaryRow | undefined)[],
): ShipmentBlock {
  return {
    kind: "shipment",
    intro: intro.filter((part): part is string => Boolean(part)),
    parcels: [],
    ...parcelContents(p, ref, p.Currency),
    itemsTitle: "Order summary",
    totals: totals.filter((row): row is OrderSummaryRow => Boolean(row)),
    addressTitle: "Shipping to",
  }
}

/** The items, where they go and which order they belong to. Prices need a currency. */
function parcelContents(p: EmailEventPayload["properties"], ref: string, currency?: unknown) {
  return {
    items: orderSummaryItems(p.Items, currency).map(({ variant, ...item }) => ({
      ...item,
      // Wholesale teas carry their size in the name ("01 Mist · 1 kg").
      variant: variant && !item.name.includes(variant) ? variant : undefined,
    })),
    address: deliveryAddress(p.ShippingAddress),
    orderNumber: ref || undefined,
    orderUrl: safeUrl(p.OrderURL),
  }
}

function deliveredParcel(
  p: EmailEventPayload["properties"],
  ref: string,
  company: string,
  greeting: string | undefined,
): ShipmentBlock {
  return {
    kind: "shipment",
    intro: [
      greeting,
      `Your order${company ? ` for ${company}` : ""} has been delivered. We hope you enjoy it.`,
    ].filter((part): part is string => Boolean(part)),
    parcels: [],
    ...parcelContents(p, ref),
    addressTitle: "Delivered to",
  }
}

const replyForHelp = "If you have a question, reply to this email and we’ll help."
const missingParcel = "Can’t find it, or something isn’t right? Reply to this email and we’ll help."

function buildServiceEmail(payload: EmailEventPayload) {
  const p = payload.properties
  const ref = text(p.OrderNumber ?? p.DisplayId ?? p.OrderId)
  const withRef = (subject: string) => (ref ? `${subject} (${ref})` : subject)
  const order = ref ? ` order ${ref}` : " your order"
  const company = text(p.CompanyName)
  const firstName = text(payload.profile.first_name)
  const greeting = firstName ? `Hi ${firstName},` : undefined
  const support = action("Get help with your order", p.HelpURL)
  const signIn = action("Sign in to wholesale", p.LoginURL ?? p.AccountURL)
  const standingOrder = action("Manage your standing order", p.AccountURL)
  const staff = p.Audience === "internal"
  const customerHelp = support ?? replyForHelp

  switch (payload.metricName) {
    case "Wholesale Application Received":
      return message("We received your wholesale application", greeting,
        company ? `Thanks for applying for a wholesale account for ${company}.` : "Thanks for applying for a Guirui wholesale account.",
        "We’ll review your application and email you with our decision. If you’d like to add anything about your business or menu, just reply here.")
    case "Wholesale Application Internal Notice":
      return message("New wholesale application", "A business has applied for a Guirui wholesale account.",
        summary("Application details", [
          line("Business", p.CompanyName), line("Applicant", p.ApplicantName), line("Email", p.ApplicantEmail),
          line("Interested in", p.InquiryTypes),
          line("Business type", p.BusinessType), line("Country", p.Country), line("Expected monthly volume", p.ExpectedMonthlyVolume),
        ]),
        action("Review in Medusa Admin", p.AdminURL))
    case "Wholesale Application Approved":
      return message("Your wholesale account is ready", greeting,
        company ? `We’ve approved the wholesale account for ${company}.` : "We’ve approved your Guirui wholesale account.",
        "Sign in to see wholesale pricing and order a sample box.", signIn,
        "Reply to this email with any questions regarding matcha selection, pricing, shipping or just say hi.\nWe'd love to hear from you!")
    case "Cafe Offer Sample Box Code":
      return message("Your complimentary sample box", greeting,
        company ? `We’ve set aside a complimentary sample box for ${company}.` : "We’ve set aside a complimentary sample box for you.",
        "Add the sample box to your cart and it comes off at checkout by itself.",
        action("See the sample box", p.SampleBoxURL),
        line("Your code", p.Code),
        "If the box doesn’t show as complimentary, enter this code at checkout. It works once, for your business only.",
        "Reply to this email with any questions. We’d love to hear from you!")
    case "Wholesale Application Rejected":
      return message("An update on your wholesale application", greeting,
        "Thank you for telling us about your business. We can’t approve your wholesale application at this time.",
        line("Reason", p.Reason),
        action("Find us on Faire", p.FaireURL),
        "If your business details have changed or you’d like to discuss the decision, reply to this email.")
    case "Wholesale Bulk Quote Request":
      return message(
        `Bulk quote request${p.CompanyName ? ` — ${p.CompanyName}` : ""}`,
        "An approved wholesale buyer requested a bulk quote from the product page.",
        summary("Quote request", [
          line("Business", p.CompanyName),
          line("Contact", p.BuyerName),
          line("Email", p.BuyerEmail),
          line("Phone", p.BuyerPhone),
          line("Country", p.Country),
          line("Product", p.ProductTitle),
          line("SKU", p.VariantSku),
          line("Quantity", p.Quantity),
          line("Currency", p.Currency),
          line("Order type", p.OrderType),
          line("Target delivery", p.Timeline),
          line("Notes", p.Notes),
        ]),
        action("View company in Medusa Admin", p.AdminURL),
        "Reply directly to this email to respond to the buyer.")
    case "Placed Order":
      return message("Thank you for your order",
        orderConfirmation(p, ref, [greeting, "We’re preparing your order now and will email you when it ships."], orderTotals(p)),
        action("Manage your subscription", p.SubscriptionManagementURL),
        line("Flight credit", p.FlightCreditCode),
        customerHelp,
        action("Returns policy", p.ReturnsPolicyURL, false),
        action("Brewing guide", p.BrewGuideURL, false))
    case "Wholesale Order Placed":
      return message("Your wholesale order is confirmed",
        orderConfirmation(p, ref, [
          greeting,
          `We’ve received your order${company ? ` for ${company}` : ""} and will email you when it ships.`,
        ], orderTotals(p)),
        safeUrl(p.OrderURL) ? undefined : signIn, customerHelp)
    case "Wholesale Order Shipped":
      return message("Your wholesale order is on its way", shipmentNotice(p, ref, company, greeting), customerHelp)
    case "Wholesale Order Delivered":
      return message("Your wholesale order has arrived", deliveredParcel(p, ref, company, greeting), missingParcel)
    case "Canceled Order":
      return message(withRef("Your order was canceled"), `We’ve canceled${order}. If you weren’t expecting this, get in touch and we’ll look into it.`, customerHelp)
    case "Shipped Order":
      return message("Your order is on its way", shipmentNotice(p, ref, company, greeting),
        customerHelp, action("Brewing guide", p.BrewGuideURL, false))
    case "Delivered Order":
      return message("Your order has arrived", deliveredParcel(p, ref, company, greeting),
        missingParcel, action("Brewing guide", p.BrewGuideURL, false))
    case "Review Request": {
      const reviewItems = records(p.ReviewItems)
      const actions = reviewItems.map((item, index) => {
        const title = text(item.Title)
        const label = title ? `Write a review for ${title}` : "Write a review"
        return action(label, item.ReviewURL, index === 0)
      })
      if (!actions.some(Boolean)) return undefined
      return message("How was your order?", greeting,
        "We hope you’ve had a chance to enjoy your order. If you have a moment, we’d love to hear what you think. Your review helps us provide a better experience for all of our customers.",
        ...actions,
        replyForHelp)
    }
    case "Return Requested":
      return message(withRef("We received your return request"), `We’ve received your return request for${order}. We’ll follow up with the next steps.`,
        summary("Items in the request", details(p.ReturnItems)), customerHelp)
    case "Return Received":
      return message(withRef("We received your return"), `Your returned items from${order} have arrived. If a refund applies, we’ll email you when it’s issued.`,
        summary("Items received", details(p.ReturnItems)), customerHelp)
    case "Refunded Order":
      return message(withRef("Your refund has been issued"), `We’ve issued a refund for${order} to your original payment method. Your bank may take a few business days to show it.`,
        summary("Refund details", [line("Refund amount", money(p.RefundAmount, p.Currency))]), customerHelp)
    case "Exchange Created":
      return message(withRef("Your exchange is underway"), `We’ve opened an exchange for${order}. Here are the items on the exchange.`,
        summary("Exchange items", details(p.ExchangeItems)), customerHelp)
    case "Claim Created":
      return message(withRef("An update on your order"), `We’ve opened a ${p.ClaimType === "replace" ? "replacement" : "refund"} request for${order}. We’ll follow up when there’s an update.`,
        summary("Items in the request", details(p.ClaimItems)), customerHelp)
    case "Requested Order Help":
      return message(withRef("We received your support request"), `Thanks for getting in touch about${order}. Our team will follow up by email. You can reply here to add anything to your request.`,
        summary("Support request", [line("Reference", p.Reference)]))
    case "Order Transfer Requested": {
      const confirm = action("Review the transfer", p.ConfirmURL)
      if (!confirm) return undefined
      return message(withRef("Confirm adding your order to an account"),
        `Someone signed in to a Guirui account asked to add${order} to that account.`,
        "If that was you, review the request below, sign in, and accept it. The order will then appear in that account.", confirm,
        "If you didn’t ask for this, decline it on that page or ignore this email. Nothing changes until it is accepted.")
    }
    case "Requested Password Reset": {
      const reset = action("Reset your password", p.ResetURL)
      if (!reset) return undefined
      const minutes = text(p.ExpiresInMinutes)
      return message("Reset your Guirui password",
        "Use the link below to choose a new password for your Guirui account.", reset,
        minutes ? `This link expires in ${minutes} minutes.` : undefined,
        "If you didn’t request a password reset, you can ignore this email.")
    }
    case "Retail Subscription Started":
      return message("Your Guirui refill subscription is active", greeting,
        "Your refill subscription is set up. You can manage or cancel it in your account.",
        summary("Your subscription", [line("Product", p.Product), line("Frequency", p.Frequency), line("Next renewal", p.RenewalDate)]),
        action("Manage your subscription", p.AccountURL), replyForHelp)
    case "Retail Subscriptions Started": {
      const subscriptions = records(p.Subscriptions)
      if (!subscriptions.length) return undefined
      const blocks = subscriptions.map((item, index) => {
        const reference = text(item.Reference)
        const product = [text(item.Product), text(item.Variant)].filter(Boolean).join(" / ")
        return summary(reference ? `Subscription ${reference}` : `Subscription ${index + 1}`, [
          line("Product", product), line("Frequency", item.Frequency),
          line("Renewal price", item.RenewalPrice), line("Next renewal", item.RenewalDate),
        ])
      })
      return message("Your Guirui refill subscriptions are active", greeting,
        `You set up ${subscriptions.length} refill subscriptions. You can manage or cancel them in your account.`,
        ...blocks, action("Manage your subscriptions", p.AccountURL), replyForHelp)
    }
    case "Retail Subscription Reminder":
      return message("Your Guirui refill is coming up", greeting,
        "Your next refill is scheduled soon. You can review your subscription in your account.",
        summary("Upcoming refill", [line("Product", p.Product), line("Renewal date", p.RenewalDate)]),
        action("Manage your subscription", p.AccountURL), replyForHelp)
    case "Retail Subscription Payment Failed":
      return message("Your Guirui refill payment needs attention", greeting,
        "We couldn’t process your refill payment. Please review your payment details in your account.",
        action("Manage your subscription", p.AccountURL), replyForHelp)
    case "Retail Subscription Paused":
      return message("Your Guirui refill subscription is paused", greeting,
        "We couldn’t process your refill payment, so we canceled that refill and paused your subscription. You haven’t been charged for it.",
        "To start again, add a new card or choose a saved one in your account, then resume your subscription. Your next refill will follow your usual schedule.",
        action("Update your card", p.AccountURL), replyForHelp)
    case "Retail Subscription Canceled":
      return message("Your Guirui refill subscription is canceled", greeting,
        "Your refill subscription has been canceled. You can review its status in your account.",
        action("View your subscription", p.AccountURL), replyForHelp)
    case "Standing Order Started":
      return message("Your Guirui standing order is active", greeting,
        "We’ve set up your recurring wholesale order. We’ll email you before each scheduled charge with the order details.",
        summary("Schedule", [line("Next ship date", p.ShipDate)]), standingOrder)
    case "Standing Order Reminder":
      return message("Your next Guirui standing order", greeting,
        "Your next standing order is scheduled. Review the items, amount, and charge date below.",
        summary("Upcoming order", [
          ...details(p.Items), line("Charge date", p.ChargeDate), line("Ship date", p.ShipDate),
          line("Total", money(p.Total, p.Currency)), card(p.CardBrand, p.CardLast4),
        ]),
        standingOrder)
    case "Standing Order Payment Failed":
      return message("A Guirui standing order payment failed",
        staff ? "The scheduled charge didn’t go through. Review the standing order before contacting the buyer." : "We couldn’t charge the card for your upcoming standing order. Review your payment details in your wholesale account.",
        summary("Payment details", [card(p.CardBrand, p.CardLast4), line("Retry date", p.RetryDate), line("Buyer", p.BuyerEmail)]),
        standingOrder)
    case "Standing Order Held":
      return message("Your standing order is on hold",
        staff ? "A scheduled wholesale order was put on hold. Review the reason below." : "We’ve put your next standing order on hold. Check the order status in your wholesale account or reply if you need help.",
        summary("Order status", [line("Reason", p.Reason), line("Buyer", p.BuyerEmail)]), standingOrder)
    case "Standing Order Paused":
      return message("Your standing order is paused",
        staff ? "A wholesale standing order was paused." : "Your recurring order is paused. Sign in to review it or resume the schedule.",
        summary("Order status", [line("Reason", p.Reason), line("Buyer", p.BuyerEmail)]), standingOrder)
    case "Standing Order Canceled":
      return message("Your standing order is canceled", "We’ve canceled this recurring wholesale order. You can still place individual orders from your wholesale account.",
        line("Reason", p.Reason), standingOrder)
    case "Standing Order Needs Attention":
      return message("A standing order needs attention", "Review the order and the reason below before taking any further action.",
        summary("Order status", [line("Reason", p.Reason), line("Buyer", p.BuyerEmail)]), standingOrder)
    case "Standing Order Not Started":
      return message("A standing order wasn’t set up", "A buyer requested a recurring order at checkout, but the setup didn’t complete.",
        summary("Setup details", [line("Order", p.OrderId), line("Reason", p.Reason)]))
    case "Wholesale Inquiry":
      return message("New Guirui café inquiry", summary("Inquiry details", [
        line("Business", p.BusinessName), line("Name", p.Name), line("Email", p.Email), line("City", p.City),
        line("Country", p.Country), line("Expected volume", p.MonthlyVolume), line("Grades", p.Grades),
      ]), text(p.Message))
    case "Partnership Inquiry Received": {
      const organization = text(p.Organization)
      return message("We received your partnership inquiry", greeting,
        organization
          ? `Thanks for reaching out about partnering with Guirui on behalf of ${organization}.`
          : "Thanks for reaching out about partnering with Guirui.",
        "We have your note and a person on our team will reply within 1 business day.",
        summary("Your inquiry", [line("Organization", p.Organization), line("Topics", p.Types), line("Country", p.Country)]),
        "If you’d like to share more details, just reply to this email.")
    }
    case "Ambassador Application Received":
      return message("We received your ambassador application", greeting,
        "Thanks for applying to join the Guirui ambassador program. We have your note and a person on our team will review it and reply within 1 business day.",
        summary("What you shared", [line("Country", p.Country), line("Where you share", p.WhereYouShare)]),
        "If you’d like to add anything, just reply to this email.")
    case "Ambassador Application Invited": {
      const onboarding = action("Complete your ambassador setup", p.OnboardingURL)
      if (onboarding) {
        return message("You’re invited to the Guirui ambassador pilot", greeting,
          "Thank you for asking to join our ambassador pilot. We’d love to have you in this first group.",
          "Your friends get 15% off with your code and link, and you earn 15% of what they spend in cash, paid monthly.",
          "Use the link below to pick your referral code, confirm your payout email, and enter your starter-tin shipping address. Your code activates as soon as you finish.",
          onboarding,
          action("Read the program overview", p.OverviewURL, false),
          "If anything is unclear, just reply to this email.")
      }
      return message("You’re invited to the Guirui ambassador pilot", greeting,
        "Thank you for asking to join our ambassador pilot. We’d love to have you in this first group.",
        summary("To finish setting you up, reply with", [
          "1. The referral code you’d like (3–32 letters or digits, e.g. your name + 15)",
          text(p.PayoutMethod) ? `2. Your payout email (${text(p.PayoutMethod)})` : "2. Your payout email (PayPal in the US, Interac e-Transfer in Canada)",
          "3. The shipping address for your starter tin",
        ]),
        "Your friends get 15% off with your code and link, and you earn 15% of what they spend in cash, paid monthly.",
        action("Read the program overview", p.OverviewURL, false),
        "Once you reply with those details, we’ll create your code and send your welcome note.")
    }
    case "Ambassador Onboarded":
      return message("An ambassador completed self-service setup",
        "An invited ambassador has finished setting up their code and starter-tin address.",
        summary("Ambassador details", [
          line("Name", p.Name),
          line("Email", p.Email),
          line("Country", p.Country),
          line("Code", p.Code),
          line("Payout email", p.PayoutEmail),
        ]),
        text(p.Notes),
        action("View in Medusa Admin", p.AdminURL))
    case "Ambassador Application Declined":
      return message("An update on your Guirui ambassador application", greeting,
        "Thank you for asking to join our ambassador pilot, and for liking our tea enough to share it.",
        "This first group is very small, so we aren’t able to add everyone right now. We’ll reach out when we open the program more widely.",
        "If you ever have a question about our matcha or how to make it, just reply to this email.")
    case "Ambassador Welcome":
      return message(firstName ? `Welcome to the village, ${firstName}` : "Welcome to the Guirui ambassador pilot", greeting,
        "You’re in. Thank you for joining the Guirui ambassador pilot.",
        summary("Your ambassador details", [
          line("Your code", p.Code),
          line("Your link", p.PrimaryLink),
          p.SecondaryLink ? line(`For ${text(p.SecondaryCountryLabel) || "other"} friends`, p.SecondaryLink) : "",
        ]),
        action("Open your referral link", p.PrimaryLink),
        action("Check your referrals and payouts", p.StatusURL, false),
        "Your link applies your code automatically and remembers it for 30 days. Your friends get 15% off (once per email address), and you earn 15% of what they spend, after discounts and excluding shipping and tax.",
        summary("Three things we ask", [
          "1. Say you’re an ambassador every time — put #ad, #GuiruiAmbassador, or “I’m a Guirui ambassador” where people see it before they click.",
          "2. Talk about taste, origin, and how you prepare it. Please don’t make health claims or call it organic, lab-tested, or stone-ground.",
          "3. Keep your code off coupon sites, paid search ads on our name, and bulk messages.",
        ]),
        text(p.PayoutMethod) && text(p.PayoutThreshold)
          ? `Getting paid: we count orders monthly after each order’s 30-day return window closes and pay by ${text(p.PayoutMethod)}${text(p.PayoutEmail) ? ` to ${text(p.PayoutEmail)}` : ""} once you’ve earned ${text(p.PayoutThreshold)}. Smaller balances roll over to the next month.`
          : undefined,
        text(p.Country) === "US"
          ? "For US ambassadors: before your first payout, we’ll send you a secure link for your W-9 form (please don’t attach a tax ID over plain email)."
          : undefined,
        "If anything is unclear, just reply to this email. Welcome to the village.")
    case "Ambassador Status Link": {
      const statusAction = action("View your referrals and payouts", p.StatusURL)
      if (!statusAction) return undefined
      return message("Your Guirui ambassador status link", greeting,
        "Use the link below to view your referral code, accrued balance, pending commissions, and payout history.",
        statusAction,
        "This link expires in 24 hours. If you didn’t request it, you can ignore this email.")
    }
    case "Partnership Inquiry":
      return message("New Guirui partnership inquiry", "A potential partner has submitted an inquiry.",
        summary("Inquiry details", [
          line("Organization", p.Organization), line("Name", p.Name), line("Email", p.Email), line("Types", p.Types),
          line("Country", p.Country), line("City", p.City), line("Website or social", p.WebsiteOrSocial),
          line("Audience reach", p.AudienceReach), line("Timeline", p.Timeline),
        ]),
        text(p.Message), action("Review in Medusa Admin", p.AdminURL))
    case "Retail Renewal Needs Attention":
      return message("A subscription renewal needs attention",
        p.Stopped
          ? "A refill renewal failed on its last try and won’t be tried again. Fix the cause, then force the renewal in Medusa Admin. The customer has not been charged."
          : "A refill renewal failed before payment. We’ll try again automatically. The customer has not been charged.",
        summary("Renewal details", [
          line("Subscription", p.Reference), line("Product", p.Product), line("Customer", p.CustomerEmail),
          line("Reason", p.Reason), line("Tries", p.Attempts), line("Next try", p.NextRetry),
        ]),
        action("Review in Medusa Admin", p.AdminURL))
    case "Shipment Needs Attention":
      return message(withRef("A parcel needs attention"),
        "Chit Chats reported a problem delivering this parcel. Check the tracking page, then contact the customer or Chit Chats. The customer has not been emailed about it.",
        summary("Parcel details", [
          line("Order", ref), line("Customer", p.CustomerEmail), line("Tracking number", p.TrackingNumber),
        ]),
        action("Track the parcel", p.TrackingURL),
        action("Open the order in Medusa Admin", p.AdminURL, false))
    case "Chit Chats Label Needs Attention":
      return message(withRef("A shipping label needs attention"),
        "The shipping label for this order could not be bought automatically. Nothing was bought or charged. Open the order and use the Chit Chats panel to buy the label by hand.",
        summary("Order details", [
          line("Order", ref), line("Customer", p.CustomerEmail), line("Reason", p.Reason),
        ]),
        action("Open the order in Medusa Admin", p.AdminURL))
    case "Ambassador Application":
      return message("New Guirui ambassador application", "Someone has applied to the Guirui ambassador program.",
        summary("Applicant details", [
          line("Name", p.Name), line("Email", p.Email), line("Country", p.Country), line("Where they share", p.WhereYouShare),
        ]),
        text(p.Message), action("Review in Medusa Admin", p.AdminURL))
    default:
      return undefined
  }
}

function isUsEmailPayload(payload: EmailEventPayload): boolean {
  const p = payload.properties
  const currency = text(p.Currency).toLowerCase()
  if (currency === "usd") return true
  if (currency === "cad") return false

  const shipping = p.ShippingAddress && typeof p.ShippingAddress === "object"
    ? (p.ShippingAddress as Record<string, unknown>)
    : undefined
  const country = (
    text(shipping?.CountryCode) ||
    text(p.CountryCode) ||
    text(p.Country)
  ).toLowerCase()
  return country === "us" || country === "usa" || country === "united states"
}

export async function renderServiceEmail(payload: EmailEventPayload) {
  const copy = buildServiceEmail(payload)
  if (!copy) return undefined
  const footerAddress = isUsEmailPayload(payload) ? companyAddressUs : companyAddress
  return renderEmail({ ...copy, footerAddress })
}

/** Renders any store email in the shared layout, which always includes the company address. */
export async function renderEmail(copy: { subject: string; blocks: EmailBlock[]; footerAddress?: string }) {
  const footerAddress = copy.footerAddress ?? companyAddress
  const paragraphs = copy.blocks.map((block) => {
    if (typeof block === "string") return block
    if (block.kind === "action") return `${block.label}: ${block.url}`
    if (block.kind === "shipment") return shipmentText(block)
    return [block.title, ...block.lines].join("\n")
  })

  return {
    subject: copy.subject,
    text: [...paragraphs, `${companyName}\n${footerAddress}`].join("\n\n"),
    html: await render(createElement(ServiceEmailLayout, { ...copy, footerAddress })),
  }
}
