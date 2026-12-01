import { validateAndTransformBody } from "@medusajs/framework/http"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { stripReservedCartMetadata, withoutReservedMetadata } from "../cart-metadata-guard"

/** The shape of core's StoreCreateCart / StoreUpdateCart metadata field. */
const coreCartSchema = z.object({
  email: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).nullish(),
})

const forged = {
  us_sales_tax_transaction_id: "tax_forged",
  us_sales_tax_reversals: { re_1: "taxrev_forged" },
  us_sales_tax_anything_else: true,
}

function fakeReq(body: unknown): MedusaRequest {
  return { body } as unknown as MedusaRequest
}

function run(middleware: (req: MedusaRequest, res: MedusaResponse, next: (e?: unknown) => void) => unknown, req: MedusaRequest) {
  const next = jest.fn()
  return Promise.resolve(middleware(req, {} as MedusaResponse, next)).then(() => next)
}

describe("withoutReservedMetadata", () => {
  it("removes every key that starts with us_sales_tax_ and keeps the rest", () => {
    const body = { metadata: { ...forged, gift_note: "hi", source: "web" } }
    expect(withoutReservedMetadata(body)).toEqual({ metadata: { gift_note: "hi", source: "web" } })
  })

  it("removes standing_order_run keys but keeps the buyer's standing_order choice", () => {
    const body = {
      metadata: {
        standing_order_run_id: "sorun_forged",
        standing_order_run_anything: 1,
        standing_order: { cadence_weeks: 4 },
        keep: 1,
      },
    }
    expect(withoutReservedMetadata(body)).toEqual({
      metadata: { standing_order: { cadence_weeks: 4 }, keep: 1 },
    })
  })

  it("leaves other body fields alone", () => {
    const body = { email: "a@b.co", metadata: { ...forged } }
    expect(withoutReservedMetadata(body)).toEqual({ email: "a@b.co", metadata: {} })
  })

  it("does not change the input", () => {
    const body = { metadata: { ...forged, keep: 1 } }
    const snapshot = JSON.parse(JSON.stringify(body))
    withoutReservedMetadata(body)
    expect(body).toEqual(snapshot)
  })

  it("returns the same object when there is nothing to remove", () => {
    const body = { metadata: { us_other: 1, note: "x" } }
    expect(withoutReservedMetadata(body)).toBe(body)
  })

  it("matches the prefix only at the start of the key", () => {
    const body = { metadata: { my_us_sales_tax_note: "kept", US_SALES_TAX_x: "kept" } }
    expect(withoutReservedMetadata(body)).toBe(body)
  })

  it("passes through bodies without usable metadata", () => {
    for (const body of [undefined, null, "text", 5, [], {}, { metadata: null }, { metadata: "x" }, { metadata: [] }]) {
      expect(withoutReservedMetadata(body)).toBe(body)
    }
  })
})

describe("stripReservedCartMetadata", () => {
  it("cleans req.body and req.validatedBody, and calls next once", async () => {
    const req = fakeReq({ metadata: { ...forged, keep: 1 } })
    ;(req as unknown as { validatedBody: unknown }).validatedBody = { metadata: { ...forged, keep: 1 } }

    const next = await run(stripReservedCartMetadata, req)

    expect(req.body).toEqual({ metadata: { keep: 1 } })
    expect(req.validatedBody).toEqual({ metadata: { keep: 1 } })
    expect(next).toHaveBeenCalledTimes(1)
    expect(next).toHaveBeenCalledWith()
  })

  it("leaves validatedBody unset when validation has not run", async () => {
    const req = fakeReq({ metadata: { ...forged } })
    await run(stripReservedCartMetadata, req)
    expect(req.body).toEqual({ metadata: {} })
    expect(req.validatedBody).toBeUndefined()
  })

  it("cleans validatedBody even when req.body had nothing to clean", async () => {
    const req = fakeReq({})
    ;(req as unknown as { validatedBody: unknown }).validatedBody = { metadata: { ...forged } }
    await run(stripReservedCartMetadata, req)
    expect(req.validatedBody).toEqual({ metadata: {} })
  })

  describe("with core's validateAndTransformBody", () => {
    const validate = validateAndTransformBody(coreCartSchema) as unknown as Parameters<typeof run>[0]
    const body = () => ({ email: "a@b.co", metadata: { ...forged, keep: 1 } })

    it("is clean when the guard runs after validation, as Medusa orders them", async () => {
      const req = fakeReq(body())
      await run(validate, req)
      expect((req.validatedBody as { metadata: Record<string, unknown> }).metadata).toMatchObject(forged)

      await run(stripReservedCartMetadata, req)

      expect(req.validatedBody).toEqual({ email: "a@b.co", metadata: { keep: 1 } })
      expect(req.body).toEqual({ email: "a@b.co", metadata: { keep: 1 } })
    })

    it("is clean when the guard runs before validation", async () => {
      const req = fakeReq(body())
      await run(stripReservedCartMetadata, req)
      await run(validate, req)

      expect(req.validatedBody).toEqual({ email: "a@b.co", metadata: { keep: 1 } })
      expect(req.body).toEqual({ email: "a@b.co", metadata: { keep: 1 } })
    })
  })
})
