import {
  hasPhotoFile,
  photoContentType,
  photoUrlFor,
} from "../photo-access"

describe("photoUrlFor", () => {
  it("builds the same-origin admin route for one photo", () => {
    expect(photoUrlFor("ohr_01ABC", "file_01XYZ")).toBe(
      "/admin/order-help/ohr_01ABC/photos/file_01XYZ"
    )
  })

  it("encodes path-unsafe characters in both ids", () => {
    expect(photoUrlFor("a/b", "c?d")).toBe("/admin/order-help/a%2Fb/photos/c%3Fd")
  })
})

describe("hasPhotoFile", () => {
  it("is true only for a file id listed on the request", () => {
    expect(hasPhotoFile(["file_1", "file_2"], "file_2")).toBe(true)
    expect(hasPhotoFile(["file_1"], "file_9")).toBe(false)
  })

  it("is false when the stored value is not an array", () => {
    expect(hasPhotoFile(null, "file_1")).toBe(false)
    expect(hasPhotoFile({ 0: "file_1" }, "file_1")).toBe(false)
    expect(hasPhotoFile(undefined, "file_1")).toBe(false)
  })

  it("ignores non-string entries", () => {
    expect(hasPhotoFile([42, "file_1"], "file_1")).toBe(true)
    expect(hasPhotoFile([42], "42")).toBe(false)
  })
})

describe("photoContentType", () => {
  it("maps the allowed photo extensions", () => {
    expect(photoContentType("https://h/static/private-1-a.jpg")).toBe("image/jpeg")
    expect(photoContentType("https://h/static/private-1-a.jpeg")).toBe("image/jpeg")
    expect(photoContentType("https://h/static/private-1-a.png")).toBe("image/png")
    expect(photoContentType("https://h/static/private-1-a.webp")).toBe("image/webp")
    expect(photoContentType("https://h/static/private-1-a.heic")).toBe("image/heic")
  })

  it("ignores the query string and is case-insensitive", () => {
    expect(photoContentType("https://h/x/PHOTO.PNG?sig=abc.jpg")).toBe("image/png")
  })

  it("falls back to octet-stream for unknown or missing extensions", () => {
    expect(photoContentType("https://h/x/file.exe")).toBe("application/octet-stream")
    expect(photoContentType("https://h/x/noext")).toBe("application/octet-stream")
    expect(photoContentType(null)).toBe("application/octet-stream")
  })
})
