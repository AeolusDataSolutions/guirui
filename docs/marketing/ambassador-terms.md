# Guirui ambassador terms (pilot)

Status: DRAFT for owner review (2026-12-03). Linear: LEON-477. Not legal
advice; have it read before the first payout. The rates and payout rules are
the defaults the owner adopted on 2026-12-03. This text is the source for the
`/ambassadors` page and the invitation email.

Copy rules: [brand-claims.md](../brand-claims.md) and
[soul.md](../brand/soul.md). No comparison with Japanese matcha.

---

## It takes a village to raise a tea farm

Our matcha is grown and made by one family on Fanjing Mountain, in Guizhou.
Most people hear about it from someone they trust. Ambassadors are those
people: customers, baristas, cooks and writers who already pour our tea for
friends and want to share it a little further.

The pilot is small and by invitation. These are the whole terms, in plain
words.

## What you get

- **Your own code and link.** A code such as `MEIQI15` and a link such as
  `guiruimatcha.com/us?ref=MEIQI15`. The link applies the code for your
  friends. It stays with them for 30 days, so they don't have to buy right
  away.
- **15% off for the people you share with.** The code takes 15% off their
  first ambassador order at checkout. It works once per person: one
  ambassador discount per email address.
- **15% of what they spend, paid in cash.** You earn 15% of the net order
  value. Net means the product subtotal after the discount. It does not
  include shipping, tax, or anything that is returned or refunded. Cash, not
  store credit.
- **A starter kit.** A tin or a Flight to taste and photograph, plus photos
  and stories from the garden that you can use.

## How you get paid

- We count your orders once a month.
- An order earns commission once its 30-day return window has closed. An
  order delivered on 10 March is counted in the payout after 9 April.
- We pay when you have earned **US$25 / C$25 or more**. Smaller balances roll
  over to the next month and never expire while the programme runs.
- **United States:** we pay by PayPal. Before your first payout we need a
  completed W-9. If what we pay you in a year reaches the IRS reporting
  threshold, we send you a 1099. You handle your own taxes. The payer is
  Easterlies Trading LLC, the importer and seller of Guirui Matcha in the US.
- **Canada:** we pay by Interac e-Transfer. You report the income yourself.
  The payer is Easterlies Consulting until Easterlies Trading Corp. takes
  over the Canadian business. We will tell you when that happens.

## What doesn't earn commission

- Your own orders, or orders for your household.
- Wholesale orders. Café staff are welcome as ambassadors, but only retail
  orders on guiruimatcha.com count.
- Orders that are cancelled, returned or refunded, in whole or in part. Only
  the part that is kept counts.
- Orders that used another discount code instead of yours.

## Sharing honestly

- **Always say you are an ambassador.** Use "#ad", "#GuiruiAmbassador" or
  "I'm a Guirui ambassador" where people will see it before they click: in
  the caption or on the video, not hidden in the comments. US and Canadian
  advertising law require this, and it's the honest thing to do.
- **Talk about taste, origin and how you make it.** Don't say our matcha
  treats, cures, prevents or detoxes anything, or makes anyone healthier.
  Don't call it organic, lab-tested, stone-ground or "the only UNESCO
  matcha". If you're unsure, ask us, or use our wording from the starter kit.
- **Only say what you've seen or tasted.** No made-up reviews, no posing as a
  customer who isn't you.
- **Places your code doesn't go:** coupon and deal sites, paid search ads on
  "Guirui" or "Guirui Matcha", spam or bulk messages, and Guirui's own pages
  or reviews.
- Use our name and photos only to talk about Guirui, and don't change our
  logo.

## Leaving, or changing the terms

- You can stop at any time by telling us. We pay what you've earned on orders
  whose return window has closed, even if it's under US$25 / C$25.
- We can end the pilot, or one ambassador's place in it, with 30 days'
  notice. If we end someone's place because they broke the rules above, we
  can withhold the commission on the orders involved.
- If we change these terms, we tell you first. The change applies only to
  orders placed after it.

## Questions

Write to hello@guiruimatcha.com. A person in our team replies, usually within
one business day.

---

## Internal notes (not for publication)

- **Codes:** one Medusa promotion per ambassador: 15% percentage, order
  target, `is_automatic: false`. Name it after the ambassador and use upper
  case. Note the ambassador's name and email in the promotion's description
  so it can be reported on. Every ambassador promotion goes in the single
  "Ambassador pilot" campaign, whose budget is type Usage, limit 1, "Limit
  usage per: Customer Email". That makes each email address good for one
  ambassador discount in total, across all ambassador codes.
- **Monthly report:** orders placed with each code, minus refunds, filtered
  to orders whose return window has closed (delivered more than 30 days ago,
  from `returnsPolicy.returnWindowDays`). Retail sales channel only. Exclude
  orders whose customer email matches the ambassador's own email.
- **Open points for the owner:**
  - Should the payout minimum be C$25 or C$35 in Canada? The draft uses
    US$25 / C$25.
  - Check the 1099 threshold for the payout year before the first payout.
- **Seeded codes:** check whether `MATCHA20` / `WELCOME10` / `TESTCOUPON`
  are live in production. A live `MATCHA20` beats the 15% ambassador code.
