import {
  buildReviewPublishedEvent,
  buildReviewSubmittedEvent,
  LOW_RATING_THRESHOLD,
  type ReviewEventReview,
} from "../utils/review-events"

const review: ReviewEventReview = {
  id: "prev_1",
  product_id: "prod_a",
  order_id: "order_1",
  rating: 2,
  title: "Too bitter",
  body: "Took two tries to find a ratio I like.",
  private_feedback: "Please check the tin seal next time",
  verified_purchase: true,
}

describe("buildReviewSubmittedEvent", () => {
  const base = {
    review,
    productName: "01 Mist",
    orderNumber: 1042,
    adminBaseUrl: "https://api.example.com",
  }

  it("builds the Submitted Review properties with the contract keys", () => {
    const event = buildReviewSubmittedEvent(base)
    expect(event.uniqueId).toBe("review-submitted-prev_1")
    expect(event.metricName).toBe("Submitted Review")
    expect(event.properties).toEqual({
      ReviewId: "prev_1",
      ProductID: "prod_a",
      ProductName: "01 Mist",
      Rating: 2,
      Title: "Too bitter",
      Body: "Took two tries to find a ratio I like.",
      HasPrivateFeedback: true,
      PrivateFeedback: "Please check the tin seal next time",
      VerifiedPurchase: true,
      OrderId: "order_1",
      OrderNumber: 1042,
      AdminURL: "https://api.example.com/app/reviews",
      IsLowRating: true,
    })
  })

  it("flags IsLowRating at the threshold and below only", () => {
    expect(LOW_RATING_THRESHOLD).toBe(3)
    const at = buildReviewSubmittedEvent({ ...base, review: { ...review, rating: 3 } })
    const above = buildReviewSubmittedEvent({ ...base, review: { ...review, rating: 4 } })
    expect(at.properties.IsLowRating).toBe(true)
    expect(above.properties.IsLowRating).toBe(false)
  })

  it("reports HasPrivateFeedback false and empty strings as absent", () => {
    const event = buildReviewSubmittedEvent({
      ...base,
      review: { ...review, private_feedback: null, title: null, body: null },
    })
    expect(event.properties.HasPrivateFeedback).toBe(false)
    expect(event.properties.PrivateFeedback).toBeUndefined()
    expect(event.properties.Title).toBeUndefined()
    expect(event.properties.Body).toBeUndefined()
  })

  it("treats whitespace-only private feedback as absent", () => {
    const event = buildReviewSubmittedEvent({
      ...base,
      review: { ...review, private_feedback: "   " },
    })
    expect(event.properties.HasPrivateFeedback).toBe(false)
  })

  it("omits OrderNumber when the order has no display id", () => {
    const event = buildReviewSubmittedEvent({ ...base, orderNumber: null })
    expect(event.properties.OrderNumber).toBeUndefined()
  })

  it("strips a trailing slash from the admin base URL", () => {
    const event = buildReviewSubmittedEvent({ ...base, adminBaseUrl: "https://api.example.com/" })
    expect(event.properties.AdminURL).toBe("https://api.example.com/app/reviews")
  })

  it("rejects an invalid rating instead of sending it", () => {
    expect(() =>
      buildReviewSubmittedEvent({ ...base, review: { ...review, rating: 9 } })
    ).toThrow(/rating/i)
  })
})

describe("buildReviewPublishedEvent", () => {
  it("builds the Review Published properties and uniqueId", () => {
    const event = buildReviewPublishedEvent({
      review: { ...review, rating: 5 },
      productName: "01 Mist",
      reviewUrl: "https://shop.example.com/us/products/01-mist#reviews",
    })
    expect(event).toEqual({
      metricName: "Review Published",
      uniqueId: "review-published-prev_1",
      properties: {
        ReviewId: "prev_1",
        ProductID: "prod_a",
        ProductName: "01 Mist",
        Rating: 5,
        ReviewURL: "https://shop.example.com/us/products/01-mist#reviews",
      },
    })
  })

  it("rejects an empty review URL", () => {
    expect(() =>
      buildReviewPublishedEvent({ review, productName: "x", reviewUrl: "" })
    ).toThrow(/reviewUrl/)
  })
})
