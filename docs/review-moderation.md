# Review moderation

Internal policy and runbook for product reviews. Applies to every review
that reaches the storefront, from the review form to the admin Reviews page.

Related: [post-purchase-lifecycle.md](./post-purchase-lifecycle.md) (how
customers are asked for reviews), [returns-policy.md](./returns-policy.md)
(low ratings), [brand-claims.md](./brand-claims.md) (what we may claim).

## 1. The rule

We publish every genuine review, whatever its rating.

This is the FTC Trade Regulation Rule on the Use of Consumer Reviews and
Testimonials (16 CFR Part 465). The rule prohibits suppressing reviews. The
practices it names include: asking only happy customers for reviews (review
gating), selectively soliciting reviews, and removing negative reviews. We do
none of these. A review that is genuine, from a verified buyer, and within our
rules is published, even when it says the tea was not for them.

## 2. What we reject

A review is rejected only when it contains one of:

| Reason | Example | Reject reason to enter |
| --- | --- | --- |
| Profanity or harassment | Insults to staff, the farm or other customers | "Profanity or harassment" |
| Personal data | A phone number, a home address, a full name of a third party | "Personal data" |
| Off-topic content | An advert for another shop, a political rant, a comment about shipping staff unrelated to the product | "Off-topic" |
| Disease, health or medical claims | "This cured my ..." or "lowered my blood pressure" | "Health claim" |

We do not reject a review for:

- a low rating, a critical opinion or a disappointing experience
- a spelling or grammar error (we do not edit the text)
- a complaint about shipping, price or the product itself

**Health claims** are rejected, not edited. Publishing a review with a health
claim would make the claim ours, and the brand-claims policy rules out health,
detox and cure claims in any form. Editing the text to remove the claim would
also change what the customer said, so the review is rejected. The reason to
enter is "Health claim", and reply to the reviewer only if they ask why.

The same rules apply to every rating. A one-star review and a five-star review
go through the same checks.

Reviews are checked for these reasons only. Do not reject for "tone", "not
helpful" or "suspicious" without a reason from the list above.

## 3. Review gating is not allowed

Every buyer of a shipped order gets the same review request, with the same star
buttons, and every rating lands on the same public review form.

- The review request email goes to every shipped order (lifecycle doc, 4.5).
  No filter removes a customer because they asked for help or rated a product low.
- The review link opens the same form for every rating. `?rating=n` only
  prefills the stars.
- No code path routes a low rating away from the public form to a private one.
  The `private_feedback` field exists for anything the customer wants to tell us
  without publishing it. It is not a substitute for publishing the review.
- Nobody on staff may ask only some customers for reviews, or ask customers
  who sent a complaint to review instead of replying to it.

## 4. Incentives

There are no paid or incentivised reviews at launch. Do not offer a discount,
free product, entry to a draw or any other reward for leaving a review.

If incentives are introduced later:

- The reward must not depend on the rating or the sentiment of the review.
- The review must disclose that the reviewer received an incentive. The
  reviewer must be able to say so on the review itself.
- The change needs a new section in this document before the first offer goes out.

## 5. The verified-buyer badge

The "Verified buyer" badge on a review means the review was written from an
order that contained the product and that the order had shipped.

- The review form only accepts a review for a product that is in an order which
  has at least one shipped, not-canceled fulfillment (`checkReviewEligibility`).
  Every stored review therefore has `verified_purchase = true` today.
- A review can only be created with a valid review link, or by a signed-in customer
  who owns the order. Anyone else gets an error.
- The badge is not an endorsement of the review's content. Do not describe it as
  "verified" to mean the review is accurate.

## 6. Brand replies

Any review can have a public reply, saved in Admin with "Save reply". Replies:

- follow the same claims rules as product pages ([brand-claims.md](./brand-claims.md))
- do not argue with the reviewer, offer a refund to change the rating, or ask
  the reviewer to edit or delete the review
- for a low rating, offer brewing help, and point to the returns policy only if
  the reviewer raises a refund (see returns-policy.md, section 3.8)
- are written and reviewed like any other public copy. There is no automatic reply
- can be saved on a review in any status. A reply on a pending review is not
  public until the review is approved.

## 7. Moderation workflow

1. A review is submitted. It is stored as `pending` and is not visible on the
   store. `Submitted Review` goes to Klaviyo. If `IsLowRating` is true, the
   internal alert goes to hello@ as well.
2. Open **Reviews** in Medusa Admin. The default filter is **Pending**, and
   pending reviews are listed first, then newest first.
3. Open a review and read it. Check it against section 2.
4. Choose one action:
   - **Approve**: publishes the review. The first approval sends "Review
     Published" to Klaviyo; the thank-you email follows. Approving an already
     approved review does nothing.
   - **Reject**: enter a reason from the list in section 2. The review is hidden.
     The reason is for internal records, and we do not email the reviewer. A
     rejected review can be approved later; the first approval publishes it.
   - **Save reply**: adds a public reply. Can be done before or after approval.
5. Leave a private note only through the review's "Private feedback" field, which
   is staff only. Do not paste customer contact details into a reply.

Review content and private feedback are never written to server logs. Event
payloads to Klaviyo carry the review text for the Submitted Review event, so
treat Klaviyo as holding customer content.

## 8. Admin Reviews page: reference

| Control | What it does |
| --- | --- |
| Status filter (Pending, Approved, Rejected, All) | Filters the list. Starts on Pending. |
| Next and previous | Pages through the list. |
| Product, title and status columns | Product name, review title (or "No title"), and status. |
| Detail drawer | Full review: title, body, the staff-only private feedback, the reject field, the reply field. |
| Approve | Publishes the review. Disabled when the review is already approved. |
| Reject review | Needs a reason of up to 500 characters. Hides the review. |
| Save reply | Public reply, up to 2000 characters. |

The order detail page shows the reviews and help requests for that order in its
feedback widget. That is the place to check before a return decision.

## 9. Checklist

- [ ] Review checked against section 2 only, the same for every rating.
- [ ] Health claims rejected, not edited.
- [ ] No incentive offered or implied.
- [ ] Reply, if any, follows brand-claims and does not offer a refund for a rating.
- [ ] Low ratings followed up within 1 business day.
