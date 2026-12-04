import { CreditCard } from "@medusajs/icons"

export const stripeProviderId = "pp_stripe_stripe"
export const canadaStripeProviderId = "pp_stripe_stripe-ca"
export const paymentInfoMap = {
  [stripeProviderId]: { title: "creditCard", icon: <CreditCard /> },
  [canadaStripeProviderId]: { title: "creditCard", icon: <CreditCard /> },
} as const

export const isStripeLike = (providerId?: string): providerId is keyof typeof paymentInfoMap =>
  providerId === stripeProviderId || providerId === canadaStripeProviderId

export const getPaymentInfo = (providerId?: string) =>
  isStripeLike(providerId) ? paymentInfoMap[providerId] : undefined

export const currencySymbolMap: Record<string, string> = {
  usd: "$",
  eur: "€",
  gbp: "£",
  cad: "C$",
  aud: "A$",
  jpy: "¥",
  cny: "¥",
  chf: "CHF",
  hkd: "HK$",
  nzd: "NZ$",
  sek: "kr",
  krw: "₩",
  sgd: "S$",
  nok: "kr",
  mxn: "$",
  inr: "₹",
  rub: "₽",
  zar: "R",
  try: "₺",
  brl: "R$",
  twd: "NT$",
  dkk: "kr",
  pln: "zł",
  thb: "฿",
  idr: "Rp",
  huf: "Ft",
  czk: "Kč",
  ils: "₪",
  clp: "$",
  php: "₱",
  aed: "د.إ",
  cop: "$",
  sar: "﷼",
  myr: "RM",
  ron: "lei",
  vnd: "₫",
  egp: "£",
  pkr: "₨",
  ngn: "₦",
  bdt: "৳",
  uah: "₴",
  kes: "KSh",
  ars: "$",
  qar: "﷼",
  kwd: "د.ك",
  omr: "﷼",
  bhd: "ب.د",
  lkr: "₨",
  mmk: "K",
  uzs: "лв",
}
