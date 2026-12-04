import type { EmailEventPayload } from "./payload"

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

function details(items: unknown): string {
  return records(items).map((item) => {
    const name = text(item.ItemName || item.ProductTitle)
    return name ? `• ${text(item.Quantity) || "1"} × ${name}` : ""
  }).filter(Boolean).join("\n")
}

function shippingAddress(value: unknown): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return ""
  const address = value as Record<string, unknown>
  const name = [text(address.FirstName), text(address.LastName)].filter(Boolean).join(" ")
  const city = [text(address.City), text(address.Province), text(address.PostalCode)].filter(Boolean).join(", ")
  const lines = [name, text(address.Address1), text(address.Address2), city, text(address.CountryCode)].filter(Boolean)
  return lines.length ? `Shipping address\n${lines.join("\n")}` : ""
}

function card(brand: unknown, last4: unknown): string {
  const digits = text(last4)
  if (!/^\d{4}$/.test(digits)) return ""
  return `Payment card: ${[text(brand), `•••• ${digits}`].filter(Boolean).join(" ")}`
}

function message(subject: string, ...parts: string[]) {
  return { subject, text: [...parts.filter(Boolean), "Guirui Matcha"].join("\n\n") }
}

export function renderServiceEmail(payload: EmailEventPayload) {
  const p = payload.properties
  const ref = text(p.OrderNumber ?? p.DisplayId ?? p.OrderId)
  const order = ref ? ` order ${ref}` : " your order"
  const support = line("Order help", p.HelpURL)
  const signIn = line("Wholesale account", p.LoginURL ?? p.AccountURL)

  switch (payload.metricName) {
    case "Wholesale Application Received":
      return message("We received your wholesale application", "Thanks for applying for a Guirui wholesale account. Your application is under review. We’ll email you when we’ve made a decision.")
    case "Wholesale Application Internal Notice":
      return message("New wholesale application", "A wholesale application is ready for review.", [
        line("Business", p.CompanyName),
        line("Applicant", p.ApplicantName),
        line("Email", p.ApplicantEmail),
      ].filter(Boolean).join("\n"), line("Review in Medusa Admin", p.AdminURL))
    case "Wholesale Application Approved":
      return message("Your wholesale account is approved", "You can now sign in to view wholesale prices and place an order.", signIn)
    case "Wholesale Application Rejected":
      return message("An update on your wholesale application", "We’re unable to approve your application at this time. Reply to this email if you’d like to discuss your application.", line("Reason", p.Reason), line("Find us on Faire", p.FaireURL))
    case "Placed Order":
      return message("Your Guirui order is confirmed", `Thanks for placing${order}. We’ll email you when it ships.`, details(p.Items), [line("Subtotal", money(p.Subtotal, p.Currency)), line("Shipping", money(p.ShippingTotal, p.Currency)), line("Tax", money(p.TaxTotal, p.Currency)), line("Total", money(p.TotalValue ?? p.Total, p.Currency))].filter(Boolean).join("\n"), shippingAddress(p.ShippingAddress), line("Flight credit", p.FlightCreditCode), line("Returns policy", p.ReturnsPolicyURL), line("Brewing guide", p.BrewGuideURL), support)
    case "Wholesale Order Placed":
      return message("Your Guirui order is confirmed", `Thanks for placing${order}.`, details(p.Items), line("Total", money(p.TotalValue ?? p.Total, p.Currency)), signIn, support)
    case "Canceled Order":
      return message("Your Guirui order was canceled", `We canceled${order}.`, support)
    case "Shipped Order": {
      const tracking = records(p.Tracking)
        .map((item) => [text(item.Number), text(item.URL)].filter(Boolean).join(" · "))
        .filter(Boolean).join("\n")
      const from = text(p.EstimatedDeliveryFrom)
      const to = text(p.EstimatedDeliveryTo)
      const estimate = from && to ? `Estimated arrival: ${from} to ${to}` : ""
      return message("Your Guirui shipment is on its way", `We shipped items from${order}.`, details(p.Items), tracking ? `Tracking\n${tracking}` : "", estimate, support, signIn)
    }
    case "Return Requested":
      return message("We received your return request", `We received a return request for${order}. We’ll follow up with next steps.`, details(p.ReturnItems), support)
    case "Return Received":
      return message("We received your return", `We received the returned items from${order}.`, details(p.ReturnItems), support)
    case "Refunded Order":
      return message("Your Guirui refund was issued", `We issued a refund for${order} to your original payment method. Your bank may take a few business days to show it.`, line("Refund amount", money(p.RefundAmount, p.Currency)), support)
    case "Exchange Created":
      return message("Your Guirui exchange was created", `We created an exchange for${order}.`, details(p.ExchangeItems), support)
    case "Claim Created":
      return message("An update on your Guirui order", `We opened a ${p.ClaimType === "replace" ? "replacement" : "refund"} request for${order}.`, details(p.ClaimItems), support)
    case "Requested Order Help":
      return message("We received your support request", `Thanks for contacting us about${order}. Our team will follow up by email.`, line("Reference", p.Reference), support)
    case "Requested Password Reset": {
      const url = text(p.ResetURL)
      if (!url) return undefined
      return message("Reset your Guirui password", "Use this link to choose a new password. If you didn’t request a reset, you can ignore this email.", url, line("Link expires in minutes", p.ExpiresInMinutes))
    }
    case "Standing Order Started":
      return message("Your Guirui standing order is active", "Your recurring wholesale order has been set up.", line("Next ship date", p.ShipDate), signIn)
    case "Standing Order Reminder":
      return message("Your next Guirui standing order", "Your standing order is scheduled.", details(p.Items), line("Charge date", p.ChargeDate), line("Ship date", p.ShipDate), line("Total", money(p.Total, p.Currency)), card(p.CardBrand, p.CardLast4), signIn)
    case "Standing Order Payment Failed":
      return message("A Guirui standing order payment failed", "The scheduled payment didn’t go through.", card(p.CardBrand, p.CardLast4), line("Retry date", p.RetryDate), line("Buyer", p.BuyerEmail), signIn)
    case "Standing Order Held":
    case "Standing Order Paused":
    case "Standing Order Canceled":
    case "Standing Order Needs Attention":
    case "Standing Order Not Started":
      return message(payload.metricName, "There is an update to a Guirui standing order.", line("Reason", p.Reason), line("Buyer", p.BuyerEmail), signIn)
    case "Wholesale Inquiry":
      return message("New Guirui café inquiry", [line("Business", p.BusinessName), line("Name", p.Name), line("Email", p.Email), line("City", p.City), line("Country", p.Country), line("Expected volume", p.MonthlyVolume), line("Grades", p.Grades)].filter(Boolean).join("\n"), text(p.Message))
    case "Partnership Inquiry":
      return message("New Guirui partnership inquiry", [line("Organization", p.Organization), line("Name", p.Name), line("Email", p.Email), line("Types", p.Types), line("Country", p.Country), line("City", p.City), line("Website or social", p.WebsiteOrSocial), line("Audience reach", p.AudienceReach), line("Timeline", p.Timeline)].filter(Boolean).join("\n"), text(p.Message), line("Review in Medusa Admin", p.AdminURL))
    case "Ambassador Application":
      return message("New Guirui ambassador application", [line("Name", p.Name), line("Email", p.Email), line("Country", p.Country), line("Where they share", p.WhereYouShare)].filter(Boolean).join("\n"), text(p.Message), line("Review in Medusa Admin", p.AdminURL))
    default:
      return undefined
  }
}
