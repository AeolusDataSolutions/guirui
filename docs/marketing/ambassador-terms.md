# Guirui ambassador terms (pilot)

Status: approved by the owner (2026-12-03). Linear: LEON-477. Not legal
advice. The rates and payout rules are
the defaults the owner adopted on 2026-12-03; the Canadian payout
minimum is C$35 (owner, 2026-12-03). This text is the source for the
full terms we send to every invited ambassador before they start. The public
`/ambassadors` page is a shorter overview plus the "Ask to join" form: it shows
the offer and the honesty rules, and leaves out the payout, tax and entity
details below.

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
  value on their qualifying first order. Net means the product subtotal after the discount. It does not
  include shipping, tax, or anything that is returned or refunded. Cash, not
  store credit.
- **A starter kit.** A tin to taste and photograph, plus photos and stories
  from the garden that you can use.

## How you get paid

- We count your orders once a month.
- An order earns commission once its 30-day return window has closed. An
  order delivered on 10 March is counted in the payout after 9 April.
- We pay when you have earned **US$25 / C$35 or more**. Smaller balances roll
  over to the next month and never expire while the program runs.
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
- Orders that are canceled, returned or refunded, in whole or in part. Only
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
  whose return window has closed, even if it's under US$25 / C$35.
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

- **Codes:** create each code with `POST /admin/ambassadors` (`{ name, email,
  country, code, payout_email?, notes? }`), not by hand in Promotions. It makes
  one Medusa promotion per ambassador: 15% percentage, order target,
  `is_automatic: false`, upper case, in the single "Ambassador pilot"
  campaign, and the ambassador record, in one step. The ambassador's name and
  email are kept in the promotion's metadata (this Medusa version has no
  promotion description). The campaign's budget is type Usage per attribute,
  limit 1, attribute `customer_email`, which makes each email address good for
  one ambassador discount in total, across all ambassador codes. The campaign
  is created by the release script
  `release-2026-12-11-ambassador-pilot-campaign.ts` when `db:migrate` runs,
  and an existing campaign is left as it is. `POST /admin/ambassadors/:id`
  with `status: "ended"` switches the code off.
- **Applications:** "Ask to join" requests are stored in Medusa. List them
  with `GET /admin/ambassador-applications` and mark them `invited` or
  `declined` with `POST /admin/ambassador-applications/:id`. Nobody is
  notified automatically, so look at the new ones now and then.
- **Monthly report:** `GET /admin/ambassadors/report?period=YYYY-MM` (CSV at
  `/admin/ambassadors/report.csv`). Orders placed with each code, retail
  channel only, not cancelled, not from the ambassador's own email, minus
  returns and refunds, once the return window has closed (30 days after
  delivery, from `returnsPolicy.returnWindowDays`). Delivery is the
  fulfillment's `delivered_at`, so mark parcels as delivered in Medusa Admin;
  without it, shipped date plus 10 days is used. Each ambassador shows
  commission, total paid, balance and whether it reaches US$25 / C$35. Pay
  those that do (PayPal for US, Interac e-Transfer for Canada), then record
  it with `POST /admin/ambassadors/:id/payouts` so the rest rolls over. See
  "Ambassador admin API" and "Monthly report" in
  [selling-playbook.md](../selling-playbook.md).
- **Open points for the owner:**
  - Check the 1099 threshold for the payout year before the first payout.
  - Cross-border orders: the report keeps USD and CAD commission in separate
    balances, each against its own minimum (US$25 / C$35), while the payout
    method follows the ambassador's country. A Canadian ambassador whose
    friends order from the US (or the reverse) can hold two small balances
    that never reach a minimum, or a balance their payout method can't send.
    Decide how to handle this before the first payout.
  - Revisit the US$25 / C$35 minimums after early pilot data. One 30 g tin
    earns roughly US$3 to US$5, so a first payout can take several orders.
- **Seeded codes:** check whether `MATCHA20` / `WELCOME10` / `TESTCOUPON`
  are live in production. A live `MATCHA20` beats the 15% ambassador code.
