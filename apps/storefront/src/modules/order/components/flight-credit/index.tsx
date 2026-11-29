import { HttpTypes } from "@medusajs/types"
import { Eyebrow } from "@modules/common/components/label"

/** SKU of the Fanjingshan Flight (6 x 20 g). Keep in step with the backend flight-credit utility. */
export const FLIGHT_SKU = "GR-FLIGHT-6X20"

export type FlightCreditState =
  | { kind: "none" }
  | { kind: "pending" }
  | { kind: "code"; code: string }

type ItemLike = Pick<HttpTypes.StoreOrderLineItem, "variant_sku"> | null | undefined

/**
 * What the Flight credit block should say. The code comes from the post-purchase
 * endpoint (Medusa strips order metadata from the store order), so it is passed
 * in rather than read from the order.
 */
export function flightCreditState(
  items: ItemLike[] | null | undefined,
  code: string | null | undefined
): FlightCreditState {
  if (typeof code === "string" && code.trim()) {
    return { kind: "code", code: code.trim() }
  }

  const hasFlight = (items ?? []).some(
    (item) => item?.variant_sku === FLIGHT_SKU
  )

  return hasFlight ? { kind: "pending" } : { kind: "none" }
}

const FlightCredit = ({
  items,
  code,
}: {
  items: ItemLike[] | null | undefined
  code: string | null | undefined
}) => {
  const state = flightCreditState(items, code)

  if (state.kind === "none") {
    return null
  }

  return (
    <section
      className="bg-paper border border-mist p-5 small:p-6 flex flex-col gap-y-3"
      data-testid="flight-credit"
    >
      <Eyebrow>Fanjingshan Flight</Eyebrow>
      {state.kind === "code" ? (
        <>
          <p className="font-sans text-sm text-ink-soft">
            Keep this code for your Fanjingshan Flight credit.
          </p>
          <p
            className="font-mono text-lg tracking-label text-matcha-dark bg-matcha-pale border border-matcha/30 px-3 py-2 w-fit"
            data-testid="flight-credit-code"
          >
            {state.code}
          </p>
        </>
      ) : (
        <p
          className="font-sans text-sm text-ink-soft leading-relaxed"
          data-testid="flight-credit-pending"
        >
          Your Flight credit code is on its way by email. Keep this order
          confirmation until it arrives.
        </p>
      )}
    </section>
  )
}

export default FlightCredit
