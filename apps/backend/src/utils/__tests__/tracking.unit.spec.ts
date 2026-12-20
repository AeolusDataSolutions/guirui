import { parcelTracking, trackingUrl } from "../tracking"

describe("trackingUrl", () => {
  const savedCarrier = process.env.SHIPPING_CARRIER

  afterEach(() => {
    if (savedCarrier === undefined) {
      delete process.env.SHIPPING_CARRIER
    } else {
      process.env.SHIPPING_CARRIER = savedCarrier
    }
  })

  describe("label tracking_url", () => {
    it("uses an https tracking_url as given", () => {
      expect(
        trackingUrl(
          { tracking_number: "123", tracking_url: "https://track.example.com/123" },
          "usps"
        )
      ).toBe("https://track.example.com/123")
    })

    it("accepts an http tracking_url", () => {
      expect(
        trackingUrl({ tracking_url: "http://track.example.com/abc" }, "ups")
      ).toBe("http://track.example.com/abc")
    })

    it("prefers the label tracking_url over the carrier template", () => {
      expect(
        trackingUrl(
          { tracking_number: "1Z999", tracking_url: "https://carrier.example/x" },
          "ups"
        )
      ).toBe("https://carrier.example/x")
    })

    it("ignores a javascript: tracking_url and falls back to the template", () => {
      expect(
        trackingUrl(
          { tracking_number: "9400", tracking_url: "javascript:alert(1)" },
          "usps"
        )
      ).toBe("https://tools.usps.com/go/TrackConfirmAction?tLabels=9400")
    })

    it("ignores a relative tracking_url", () => {
      expect(
        trackingUrl({ tracking_number: "1Z", tracking_url: "/track/1Z" }, "ups")
      ).toBe("https://www.ups.com/track?tracknum=1Z")
    })

    it("ignores a malformed tracking_url without a number to template from", () => {
      expect(
        trackingUrl({ tracking_url: "https://[bad" }, "usps")
      ).toBeUndefined()
    })

    it("ignores a blank tracking_url", () => {
      expect(
        trackingUrl({ tracking_number: "1Z", tracking_url: "   " }, "ups")
      ).toBe("https://www.ups.com/track?tracknum=1Z")
    })
  })

  describe("carrier templates", () => {
    it("builds a USPS link", () => {
      expect(trackingUrl({ tracking_number: "9400111" }, "usps")).toBe(
        "https://tools.usps.com/go/TrackConfirmAction?tLabels=9400111"
      )
    })

    it("builds a UPS link", () => {
      expect(trackingUrl({ tracking_number: "1Z999AA1" }, "ups")).toBe(
        "https://www.ups.com/track?tracknum=1Z999AA1"
      )
    })

    it("builds a Canada Post link", () => {
      expect(trackingUrl({ tracking_number: "PJ123CA" }, "canada_post")).toBe(
        "https://www.canadapost-postescanada.ca/track-reperage/en#/search?searchFor=PJ123CA"
      )
    })

    it("URL-encodes the tracking number", () => {
      expect(trackingUrl({ tracking_number: "A B/C?D&E" }, "usps")).toBe(
        "https://tools.usps.com/go/TrackConfirmAction?tLabels=A%20B%2FC%3FD%26E"
      )
    })

    it("trims surrounding whitespace from the tracking number", () => {
      expect(trackingUrl({ tracking_number: "  1Z999  " }, "ups")).toBe(
        "https://www.ups.com/track?tracknum=1Z999"
      )
    })

    it("accepts the carrier in any letter case", () => {
      expect(trackingUrl({ tracking_number: "1Z" }, "UPS")).toBe(
        "https://www.ups.com/track?tracknum=1Z"
      )
    })

    it("returns undefined for an unknown carrier", () => {
      expect(trackingUrl({ tracking_number: "123" }, "fedex")).toBeUndefined()
    })

    it("returns undefined when there is no carrier", () => {
      expect(trackingUrl({ tracking_number: "123" }, undefined)).toBeUndefined()
      expect(trackingUrl({ tracking_number: "123" }, "")).toBeUndefined()
    })

    it("returns undefined when there is no tracking number", () => {
      expect(trackingUrl({ tracking_number: null }, "usps")).toBeUndefined()
      expect(trackingUrl({}, "usps")).toBeUndefined()
    })

    it("returns undefined for a blank tracking number", () => {
      expect(trackingUrl({ tracking_number: "   " }, "usps")).toBeUndefined()
    })
  })

  describe("carrier from the environment", () => {
    it("reads SHIPPING_CARRIER when no carrier argument is passed", () => {
      process.env.SHIPPING_CARRIER = "canada_post"

      expect(trackingUrl({ tracking_number: "PJ1" })).toBe(
        "https://www.canadapost-postescanada.ca/track-reperage/en#/search?searchFor=PJ1"
      )
    })

    it("returns undefined when SHIPPING_CARRIER is unset and no carrier is passed", () => {
      delete process.env.SHIPPING_CARRIER

      expect(trackingUrl({ tracking_number: "PJ1" })).toBeUndefined()
    })

    it("lets an explicit carrier argument win over the environment", () => {
      process.env.SHIPPING_CARRIER = "canada_post"

      expect(trackingUrl({ tracking_number: "1Z" }, "ups")).toBe(
        "https://www.ups.com/track?tracknum=1Z"
      )
    })
  })
})

describe("parcelTracking", () => {
  it("merges labels that share a tracking number", () => {
    expect(parcelTracking([
      { tracking_number: "923001797797548753", tracking_url: "https://chitchats.com/tracking/q5d" },
      { tracking_number: " 923001797797548753 ", tracking_url: null },
      null,
    ])).toEqual([{ Number: "923001797797548753", URL: "https://chitchats.com/tracking/q5d" }])
  })

  it("keeps separate parcels and drops labels with nothing to track", () => {
    expect(parcelTracking([
      { tracking_number: "A1", tracking_url: "https://chitchats.com/tracking/a" },
      { tracking_number: "B2", tracking_url: "https://chitchats.com/tracking/b" },
      { tracking_number: "", tracking_url: "" },
    ])).toHaveLength(2)
  })
})
