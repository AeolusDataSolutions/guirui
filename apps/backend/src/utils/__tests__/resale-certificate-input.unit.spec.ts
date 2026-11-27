import { MedusaError } from "@medusajs/framework/utils"
import {
  decodeResaleCertificate,
  resaleCertificateContentType,
  RESALE_CERTIFICATE_MAX_BYTES,
} from "../resale-certificate-input"

const b64 = (text: string) => Buffer.from(text).toString("base64")

const decode = (overrides: Partial<Parameters<typeof decodeResaleCertificate>[0]>) =>
  decodeResaleCertificate({
    filename: "certificate.pdf",
    mime_type: "application/pdf",
    content_base64: b64("%PDF-1.4"),
    ...overrides,
  })

const invalidData = { type: MedusaError.Types.INVALID_DATA }

describe("decodeResaleCertificate", () => {
  it("accepts a small PDF and normalises the filename", () => {
    const result = decode({ filename: "  My Resale Certificate.PDF " })
    expect(result).toMatchObject({
      filename: "my-resale-certificate.pdf",
      mimeType: "application/pdf",
      size: 8,
    })
    expect(result.data.toString("utf8")).toBe("%PDF-1.4")
  })

  it.each([
    ["application/pdf", "a.pdf", "pdf"],
    ["image/png", "a.png", "png"],
    ["image/jpeg", "a.jpeg", "jpg"],
  ])("accepts %s", (mime, filename, extension) => {
    const result = decode({ mime_type: mime, filename })
    expect(result.mimeType).toBe(mime)
    expect(result.filename.endsWith(`.${extension}`)).toBe(true)
  })

  it("takes the extension from the mime type when the name has none or a wrong one", () => {
    expect(decode({ filename: "scan" }).filename).toBe("scan.pdf")
    expect(decode({ filename: "scan.exe" }).filename).toBe("scan.exe.pdf")
    expect(decode({ mime_type: "image/png", filename: "scan.pdf" }).filename).toBe(
      "scan.pdf.png",
    )
  })

  it.each(["image/gif", "text/html", "image/webp", "image/svg+xml", "APPLICATION/PDF"])(
    "rejects mime type %s",
    (mime) => {
      expect(() => decode({ mime_type: mime })).toThrow(
        expect.objectContaining(invalidData),
      )
    },
  )

  it("rejects content over 4 MB before decoding", () => {
    const over = "A".repeat(Math.ceil((RESALE_CERTIFICATE_MAX_BYTES + 1) / 3) * 4)
    const spy = jest.spyOn(Buffer, "from")
    try {
      expect(() =>
        decodeResaleCertificate({
          filename: "c.pdf",
          mime_type: "application/pdf",
          content_base64: over,
        }),
      ).toThrow(expect.objectContaining(invalidData))
      expect(spy).not.toHaveBeenCalled()
    } finally {
      spy.mockRestore()
    }
  })

  it("accepts content of exactly 4 MB", () => {
    const exact = Buffer.alloc(RESALE_CERTIFICATE_MAX_BYTES, 1).toString("base64")
    expect(decode({ content_base64: exact }).size).toBe(RESALE_CERTIFICATE_MAX_BYTES)
  })

  it.each([
    [`data:application/pdf;base64,${b64("hello")}`],
    ["abc"],
    ["aGVsbG8"],
    [" aGVsbG8= "],
    ["aGVsbG9="],
    [""],
  ])("rejects data URLs and non-canonical base64 (%s)", (content) => {
    expect(() => decode({ content_base64: content })).toThrow(
      expect.objectContaining(invalidData),
    )
  })

  it("strips path traversal from the filename", () => {
    const { filename } = decode({ filename: "../../etc/passwd.pdf" })
    expect(filename).toBe("etc-passwd.pdf")
    expect(filename).not.toContain("/")
    expect(filename).not.toContain("..")
  })

  it("falls back to a default stem and caps the length", () => {
    expect(decode({ filename: "...pdf" }).filename.endsWith(".pdf")).toBe(true)
    expect(decode({ filename: `${"a".repeat(300)}.pdf` }).filename.length).toBeLessThanOrEqual(120)
  })
})

describe("resaleCertificateContentType", () => {
  it.each([
    ["http://localhost:9000/static/private-1-cert.pdf", "application/pdf"],
    ["https://cdn.example.com/private-1-cert.png?sig=abc", "image/png"],
    ["/static/private-1-cert.jpg", "image/jpeg"],
    ["/static/private-1-cert.jpeg", "image/jpeg"],
    ["/static/private-1-cert.exe", "application/octet-stream"],
    ["", "application/octet-stream"],
    [null, "application/octet-stream"],
  ])("maps %s to %s", (url, expected) => {
    expect(resaleCertificateContentType(url)).toBe(expected)
  })
})
