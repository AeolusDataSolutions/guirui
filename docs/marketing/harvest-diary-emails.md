# Harvest diary: email series draft

Status: DRAFT for Klaviyo. Every `[BRACKET]` is a fact or photo that must come
from the family before sending. Do not send an email with a bracket in it.
Never invent a date, quantity, weather detail or quote.

## Sequence overview

```
Sequence Name: Harvest Diary
Type:          Educational / brand-story newsletter series (seasonal)
Trigger:       Two entry paths
               A) Newsletter signup or first purchase -> receives Email 1 as a
                  welcome-to-the-diary, then rejoins the season calendar
               B) Season calendar: sent to everyone subscribed at each stage
Goal:          Build trust in the family and process; secondary conversion:
               repeat purchase / first purchase of the grade named in each issue
Length:        6 emails per season (spring harvest cycle)
Timing:        Issue 1 immediately on signup; the rest are tied to real
               garden events, roughly 1 per 1-3 weeks in season
Exit:          Unsubscribes. Purchasers get a "thanks" tag, stay in series.
               Suppress from promos for 7 days after an order.
```

Why tied to real events: a "diary" that arrives on a fixed schedule whether or
not anything happened turns into a fake. If the family has nothing to report
for a stage, skip that issue. Fewer, true emails beat full calendars.

### Data we need from the family before Issue 2 onward

1. Rough dates for each stage this year (shading starts, first pick, steaming
   and drying, milling, packing).
2. 3 to 6 photos per stage, with who is in them and permission to use them.
3. One sentence or voice note from the family per stage.
4. Which grade(s) come from which pick, as soon as the family confirms (the
   catalog currently holds placeholders for harvest window and cultivar).

## Metrics plan

| Metric | Target to watch | Notes |
| --- | --- | --- |
| Open rate | Track trend, not a benchmark | Apple Mail privacy inflates opens; use as directional only |
| Click-to-site rate | Above your own average promo email | The point is story-driven traffic |
| Replies to hello@ | Any count is good | Replies lift deliverability; invite them in Issue 1 and 6 |
| Revenue per recipient | Compare to promo emails | Issue-linked grade, last-touch within 5 days |
| Unsubscribe rate | Under ~0.5% per send | Spike means a send missed the "true and specific" bar |
| Spam complaints | Under 0.1% | Hard stop. Pause and investigate above it |

Deliverability: new domain, `p=reject` DMARC. Send through Klaviyo with its
dedicated sending domain and DKIM set up first (see `docs/infrastructure.md`
5.5, SPF/DMARC caveat for third-party senders). Ramp volume slowly.

## Required footer for every email

> Guirui Matcha, imported by Easterlies Trading Co, `[POSTAL ADDRESS]`, San
> Francisco, CA. You're getting this because you signed up at
> guiruimatcha.com. `{% unsubscribe %}` · Reply to this email, a person reads it.

(Postal address and one-click unsubscribe are CAN-SPAM requirements.)

---

## Email 1: Welcome to the diary

```
Send:     Immediately on signup
Subject:  What we'll send you from the mountain
Preview:  A short note from the family, then a letter every few weeks in season.
Segment:  All new subscribers
```

Body:

> Hello `{{ first_name|default:"" }}`,
>
> Thanks for signing up. Here is what you'll get from us.
>
> Guirui matcha comes from one family's tea garden on Fanjing Mountain in
> Guizhou, China, inside a UNESCO World Heritage Site. Through the season we'll
> send you a short diary: what's happening in the garden, what we're doing that
> week, and a photo or two.
>
> No more than one a fortnight, and some weeks nothing at all, because
> nothing worth telling happened.
>
> If you want to know something about how matcha is grown or made, reply to
> this email. A person reads it.
>
> `[SIGN-OFF in the family's/Leon's voice. Example shape: "The Guirui team"]`

CTA: **Meet the family** → `/family` (once page is live; otherwise
**See how it's made** → `/quality`)

Notes: one job: set expectations and invite a reply. No discount here unless
you decide on a welcome offer separately.

---

## Email 2: Shade

```
Send:     When shading goes up on the garden (real date from family)
Subject:  We've covered the bushes
Preview:  Why a matcha garden goes dark for a few weeks before harvest.
```

Body:

> This week `[NAME]` and the family `[ACTUAL ACTION, e.g. "put the shade over
> the rows"]`.
>
> It looks odd. Tea bushes love light, and we're taking it away. But matcha
> leaf is grown in shade on purpose. With less sun, the leaf deepens in colour
> and gets its savoury sweetness (the umami taste people notice in a good
> matcha).
>
> `[ONE REAL DETAIL FROM THE GARDEN THIS WEEK, from family: weather, mist, what
> the rows looked like.]`
>
> `[PHOTO: the shaded rows]`
>
> We'll write again when picking starts.

CTA: **Taste the difference in a bowl** → `/brew`

Notes: educational, 150-250 words. Do not state number of shading days.

---

## Email 3: First pick

```
Send:     First day of the spring pick (real date)
Subject:  Picking has started
Preview:  Hand-picked, youngest leaves first.
```

Body:

> Picking started on `[DATE]`.
>
> The leaves are picked by hand. For our higher grades we take the youngest
> leaves, the small ones at the tip of the shoot, because they are the
> tenderest and the sweetest.
>
> `[PHOTO: hands picking]`
>
> `[NAME] says: "[QUOTE FROM FAMILY, in their words]"`
>
> The size of the harvest is set by the mountain. The garden is inside a
> protected site and can't just be expanded, so the batches stay small.

CTA: **See the grades from mist to summit** → `/categories/matcha`

---

## Email 4: Steam, dry, mill

```
Send:     When milling starts, or about a week after the pick
Subject:  From leaf to powder
Preview:  Steamed, dried, then slowly ground between stone.
```

Body:

> After picking, the leaf has to be turned into something you can whisk.
>
> It's steamed and dried `[CONFIRM WITH FAMILY: where, how long they will say
> publicly]`. Then it's ground on stone mills into a fine, bright green powder.
> Stone milling is slow on purpose.
>
> `[PHOTO: the stone mill, or the dried leaf]`
>
> `[ONE REAL DETAIL: e.g. what the room smells like, what the family listens
> for. Only if supplied.]`

CTA: **See how it's made** → `/quality`

Notes: use only process steps already in `docs/brand-claims.md`. No mill speed,
no mesh, no hours.

---

## Email 5: Meet the grades (first buy moment)

```
Send:     When the new batch is packed and in stock (real availability)
Subject:  This year's matcha is ready
Preview:  Five matcha grades and a hojicha, from the mist to the summit.
Segment:  Everyone; suppress recent purchasers (7 days)
```

Body:

> The new batch is packed and ready to ship.
>
> We name the grades for the climb up the mountain, from the mist at the foot
> to the summit:
>
> - **01 Mist and 02 Dew**: for lattes and iced drinks
> - **03 Grove to 05 Summit**: for whisking in a bowl
> - **06 Ember**: roasted hojicha, for the evening
>
> Not sure where to start? Answer three quick questions and we'll point you to
> one.

CTA: **Find your matcha** → `/find-your-matcha`

Notes: the only email with a direct sales ask. Check product names and
availability in the catalog before sending (harvest windows and tasting notes
are still placeholders in the seed data; do not quote them until confirmed).
No scarcity wording unless stock really is limited.

---

## Email 6: A reply from the garden

```
Send:     ~2 weeks after Email 5
Subject:  Your questions, answered by the family
Preview:  What readers asked this season.
```

Body:

> You wrote to us this season. Here are the questions we got most.
>
> **`[REAL QUESTION FROM A READER]`**
> `[ANSWER from the family]`
>
> **`[REAL QUESTION]`**
> `[ANSWER]`
>
> Got a question? Reply to this email.

CTA: **Read the journal** → `/journal`

Notes: only run this once real replies exist. Until then, skip it or swap in a
brewing how-to.

---

## Subject-line options (A/B test candidates)

| Email | A | B |
| --- | --- | --- |
| 1 | What we'll send you from the mountain | A short hello from the garden |
| 2 | We've covered the bushes | Why we put the tea in the dark |
| 3 | Picking has started | The first leaves are in |
| 4 | From leaf to powder | What happens after picking |
| 5 | This year's matcha is ready | New batch, packed and ready |

Test one variable at a time, on a 50/50 split of at least a few hundred
recipients, and judge by clicks, not opens.

## Klaviyo build notes

- Flow type: one **metric-triggered** welcome flow (Email 1) plus a manual
  **campaign** per seasonal issue (2 to 6), since they depend on real events.
- Segments: `Engaged 90d` for issues 2-4; `All subscribed` for Issue 5, with a
  "placed order in last 7 days" exclusion.
- Merge tags: first name only, with a fallback (`default:""`), so no "Hello ,".
- UTM: `utm_source=klaviyo&utm_medium=email&utm_campaign=harvest-diary-<n>`.
- Pending: Klaviyo auth in this environment is not connected. Build in the
  Klaviyo UI or authorise the Klaviyo MCP via `/mcp`.
