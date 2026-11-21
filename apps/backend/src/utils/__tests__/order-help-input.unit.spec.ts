import {
  decodePhoto,
  ORDER_HELP_MAX_PHOTO_BYTES,
  ORDER_HELP_PHOTO_MIME_TYPES,
  countRecentHelpRequests,
  isOrderHelpLimitReached,
  itemIdsBelongToOrder,
  ORDER_HELP_LIMIT_MESSAGE,
  ORDER_HELP_MAX_REQUESTS_PER_DAY,
  ORDER_HELP_WINDOW_MS,
  sanitizeFilename,
  toAdminHelpRequest,
} from "../order-help-input"

const PNG_MIME = "image/png"

describe("decodePhoto", () => {
  it("decodes canonical base64 into the original bytes", () => {
    const photo = decodePhoto({
      filename: "box.png",
      mime_type: PNG_MIME,
      content_base64: Buffer.from("hello").toString("base64"),
    })
    expect(photo.data.toString("utf8")).toBe("hello")
    expect(photo.size).toBe(5)
    expect(photo.mimeType).toBe(PNG_MIME)
    expect(photo.filename).toBe("box.png")
  })

  it.each(ORDER_HELP_PHOTO_MIME_TYPES)("accepts %s", (mime) => {
    expect(() =>
      decodePhoto({
        filename: "photo",
        mime_type: mime,
        content_base64: Buffer.from("x").toString("base64"),
      })
    ).not.toThrow()
  })

  it.each(["image/gif", "text/html", "application/pdf", "image/svg+xml", "IMAGE/PNG"])(
    "rejects the mime type %s",
    (mime) => {
      expect(() =>
        decodePhoto({
          filename: "photo.png",
          mime_type: mime,
          content_base64: Buffer.from("x").toString("base64"),
        })
      ).toThrow(/mime type/i)
    }
  )

  it("rejects a data URL prefix, which is not raw base64", () => {
    expect(() =>
      decodePhoto({
        filename: "photo.png",
        mime_type: PNG_MIME,
        content_base64: `data:image/png;base64,${Buffer.from("x").toString("base64")}`,
      })
    ).toThrow(/base64/i)
  })

  it("rejects content with characters outside the base64 alphabet", () => {
    expect(() =>
      decodePhoto({ filename: "photo.png", mime_type: PNG_MIME, content_base64: "not base64!!" })
    ).toThrow(/base64/i)
  })

  it("rejects empty content", () => {
    expect(() =>
      decodePhoto({ filename: "photo.png", mime_type: PNG_MIME, content_base64: "" })
    ).toThrow(/empty/i)
  })

  it("accepts a photo of exactly the size limit", () => {
    const bytes = Buffer.alloc(ORDER_HELP_MAX_PHOTO_BYTES, 1)
    const photo = decodePhoto({
      filename: "big.jpg",
      mime_type: "image/jpeg",
      content_base64: bytes.toString("base64"),
    })
    expect(photo.size).toBe(ORDER_HELP_MAX_PHOTO_BYTES)
  })

  it("rejects a photo one byte over the 4 MB limit", () => {
    const bytes = Buffer.alloc(ORDER_HELP_MAX_PHOTO_BYTES + 1, 1)
    expect(() =>
      decodePhoto({
        filename: "big.jpg",
        mime_type: "image/jpeg",
        content_base64: bytes.toString("base64"),
      })
    ).toThrow(/4 MB/)
  })

  it("sanitises the filename it returns", () => {
    const photo = decodePhoto({
      filename: "../../My Photo (1).JPG",
      mime_type: "image/jpeg",
      content_base64: Buffer.from("x").toString("base64"),
    })
    expect(photo.filename).toBe("my-photo-1.jpg")
  })
})

describe("sanitizeFilename", () => {
  it("strips path traversal and separators", () => {
    expect(sanitizeFilename("../../etc/passwd.jpg", "image/jpeg")).toBe("etc-passwd.jpg")
  })

  it("collapses repeated dots and dashes", () => {
    expect(sanitizeFilename("a...b---c.png", "image/png")).toBe("a.b-c.png")
  })

  it("replaces non-ASCII characters and falls back to photo when nothing is left", () => {
    expect(sanitizeFilename("照片.jpg", "image/jpeg")).toBe("photo.jpg")
  })

  it("uses the mime type extension when the name has none", () => {
    expect(sanitizeFilename("selfie", "image/webp")).toBe("selfie.webp")
  })

  it("uses the mime type extension when the name ends in a dot", () => {
    expect(sanitizeFilename("photo.", "image/heic")).toBe("photo.heic")
  })

  it("maps jpeg to jpg and keeps an allowed original extension", () => {
    expect(sanitizeFilename("shot.jpeg", "image/jpeg")).toBe("shot.jpg")
  })

  it("falls back to the mime extension when the original extension is not an image type", () => {
    expect(sanitizeFilename("notes.exe", "image/png")).toBe("notes.exe.png")
  })

  it("never returns more than 120 characters and keeps the extension", () => {
    const result = sanitizeFilename(`${"a".repeat(200)}.png`, "image/png")
    expect(result.length).toBe(120)
    expect(result.endsWith(".png")).toBe(true)
  })

  it("only emits characters from the allowed set", () => {
    expect(sanitizeFilename("we!rd name%?.webp", "image/webp")).toMatch(/^[a-z0-9._-]+$/)
  })
})

describe("itemIdsBelongToOrder", () => {
  const order = { items: [{ id: "item_1" }, { id: "item_2" }, null] }

  it("is true when every id is a line item of the order", () => {
    expect(itemIdsBelongToOrder(["item_1"], order)).toBe(true)
    expect(itemIdsBelongToOrder(["item_2", "item_1"], order)).toBe(true)
  })

  it("is true for duplicate ids that all belong to the order", () => {
    expect(itemIdsBelongToOrder(["item_1", "item_1"], order)).toBe(true)
  })

  it("is false when any id belongs to another order", () => {
    expect(itemIdsBelongToOrder(["item_1", "item_9"], order)).toBe(false)
  })

  it("is false for an empty list", () => {
    expect(itemIdsBelongToOrder([], order)).toBe(false)
  })

  it("is false when the order has no items", () => {
    expect(itemIdsBelongToOrder(["item_1"], { items: null })).toBe(false)
  })
})

describe("toAdminHelpRequest", () => {
  it("maps a stored request and its resolved photo urls", () => {
    const row = {
      id: "ohr_1",
      order_id: "order_1",
      email: "ada@example.com",
      reason: "damaged" as const,
      item_ids: ["item_1"],
      note: "Tin was dented",
      photo_file_ids: ["file_1", "file_2"],
      created_at: new Date("2026-11-05T10:00:00.000Z"),
    }
    expect(
      toAdminHelpRequest(row, [
        { id: "file_1", url: "https://files.example.com/1" },
        { id: "file_2", url: null },
      ])
    ).toEqual({
      id: "ohr_1",
      order_id: "order_1",
      email: "ada@example.com",
      reason: "damaged",
      item_ids: ["item_1"],
      note: "Tin was dented",
      photos: [
        { id: "file_1", url: "https://files.example.com/1" },
        { id: "file_2", url: null },
      ],
      created_at: "2026-11-05T10:00:00.000Z",
    })
  })

  it("lists photos without urls when none were resolved", () => {
    const row = {
      id: "ohr_2",
      order_id: "order_1",
      email: "ada@example.com",
      reason: "other" as const,
      item_ids: [],
      note: "Hi",
      photo_file_ids: ["file_9"],
      created_at: "2026-11-05T10:00:00.000Z",
    }
    expect(toAdminHelpRequest(row, []).photos).toEqual([{ id: "file_9", url: null }])
  })
})

describe("order help request cap", () => {
  const NOW = new Date("2026-11-05T12:00:00.000Z")
  const HOUR_MS = 60 * 60 * 1000

  it("allows three requests per order in 24 hours", () => {
    expect(ORDER_HELP_MAX_REQUESTS_PER_DAY).toBe(3)
    expect(ORDER_HELP_WINDOW_MS).toBe(24 * HOUR_MS)
  })

  it("counts only requests created within the last 24 hours", () => {
    const rows = [
      { created_at: new Date(NOW.getTime() - 1 * HOUR_MS) },
      { created_at: new Date(NOW.getTime() - 23 * HOUR_MS) },
      { created_at: new Date(NOW.getTime() - 25 * HOUR_MS) },
      { created_at: new Date(NOW.getTime() - 48 * HOUR_MS) },
    ]
    expect(countRecentHelpRequests(rows, NOW)).toBe(2)
  })

  it("accepts ISO string timestamps as well as Date objects", () => {
    const rows = [
      { created_at: new Date(NOW.getTime() - HOUR_MS).toISOString() },
      { created_at: new Date(NOW.getTime() - 30 * HOUR_MS).toISOString() },
    ]
    expect(countRecentHelpRequests(rows, NOW)).toBe(1)
  })

  it("ignores rows with an unreadable timestamp", () => {
    expect(countRecentHelpRequests([{ created_at: "not a date" }], NOW)).toBe(0)
  })

  it("counts a request exactly 24 hours old as inside the window", () => {
    const rows = [{ created_at: new Date(NOW.getTime() - ORDER_HELP_WINDOW_MS) }]
    expect(countRecentHelpRequests(rows, NOW)).toBe(1)
  })

  it("is not reached below three and reached at three", () => {
    expect(isOrderHelpLimitReached(0)).toBe(false)
    expect(isOrderHelpLimitReached(2)).toBe(false)
    expect(isOrderHelpLimitReached(3)).toBe(true)
    expect(isOrderHelpLimitReached(4)).toBe(true)
  })

  it("uses the agreed customer-facing message", () => {
    expect(ORDER_HELP_LIMIT_MESSAGE).toBe(
      "We already have your request for this order. Our team will reply by email."
    )
  })
})
