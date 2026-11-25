/** A US shipping address as Stripe Tax needs it. */
export type Address = {
  line1?: string
  line2?: string
  city?: string
  /** Two-letter code. Left out when unknown, so Stripe derives it from the ZIP. */
  state?: string
  postalCode: string
  country: "US"
}

/** One line sent to Stripe. `amount` is the line total in cents. */
export type CalcLineInput = {
  amount: number
  quantity: number
  taxCode: string
  reference?: string
}

export type CalcInput = {
  /** Lowercase ISO currency code, for example "usd". */
  currency: string
  address: Address
  lines: CalcLineInput[]
  /** Shipping in cents. Zero means no shipping is sent. */
  shippingCents: number
}

export type CalcLineResult = {
  /** Line total in cents, as echoed by Stripe. */
  amount: number
  /** Tax on the line in cents. */
  amountTax: number
}

export type CalcResult = {
  /** Stripe calculation id, for example taxcalc_123. */
  id: string
  /** Same order as the request lines. */
  lines: CalcLineResult[]
  shipping: CalcLineResult | null
  /** Total tax in cents across lines and shipping. */
  totalTax: number
}

export type CreateTransactionInput = {
  calculationId: string
  /** Must be unique across all Stripe tax transactions. */
  reference: string
  idempotencyKey: string
}

export type CreateReversalInput = {
  /** The Stripe tax transaction being reversed, for example tax_123. */
  originalTransactionId: string
  /** Must be unique across all Stripe tax transactions, reversals included. */
  reference: string
  idempotencyKey: string
  /** Negative whole cents: the total refunded including tax. */
  flatAmountCents: number
}

/** The calls this module needs from Stripe Tax. Faked in tests. */
export interface TaxEngine {
  calculate(input: CalcInput): Promise<CalcResult>
  createTransaction(input: CreateTransactionInput): Promise<{ id: string }>
  createReversal(input: CreateReversalInput): Promise<{ id: string }>
}
