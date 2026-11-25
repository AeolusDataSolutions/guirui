export type StripeTaxErrorDetails = {
  status: number
  code?: string
  type?: string
}

/** A failed or unusable Stripe Tax API response. */
export class StripeTaxError extends Error {
  readonly status: number
  readonly code?: string
  readonly type?: string

  constructor(message: string, { status, code, type }: StripeTaxErrorDetails) {
    super(message)
    this.name = "StripeTaxError"
    this.status = status
    this.code = code
    this.type = type
  }
}
