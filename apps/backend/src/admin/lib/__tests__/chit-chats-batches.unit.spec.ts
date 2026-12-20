import { editableBatches, parcelTitle, selectedIds, type BatchParcel } from "../chit-chats-batches"

const parcel = (overrides: Partial<BatchParcel> = {}): BatchParcel => ({
  shipment_id: "A1",
  status: "ready",
  to_name: "Pat",
  order_id: "order_1",
  order_code: "GR-ABC",
  carrier: null,
  tracking_number: null,
  amount_cad: null,
  label_pdf_url: null,
  ...overrides,
})

describe("batch page helpers", () => {
  it("keeps selected ids that are still on screen, in order", () => {
    const parcels = [parcel(), parcel({ shipment_id: "A2" }), parcel({ shipment_id: "A3" })]
    expect(selectedIds(parcels, { A3: true, A1: true, A2: false, GONE: true })).toEqual(["A1", "A3"])
  })

  it("titles a parcel by order code, then name, then id", () => {
    expect(parcelTitle(parcel())).toBe("GR-ABC")
    expect(parcelTitle(parcel({ order_code: null }))).toBe("Pat")
    expect(parcelTitle(parcel({ order_code: null, to_name: null }))).toBe("A1")
  })

  it("lists only editable batches", () => {
    const board = {
      enabled: true,
      mode: "sandbox" as const,
      unbatched: [],
      batches: [
        { id: "1", status: "pending", description: null, created_at: null, label_pdf_url: null, editable: true, shipments: [] },
        { id: "2", status: "ready", description: null, created_at: null, label_pdf_url: null, editable: false, shipments: [] },
      ],
    }
    expect(editableBatches(board).map((batch) => batch.id)).toEqual(["1"])
    expect(editableBatches(undefined)).toEqual([])
  })
})
