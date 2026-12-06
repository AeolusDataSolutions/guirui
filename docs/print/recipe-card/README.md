# Recipe card (A6, two pages)

Printed card for the box: "Your first bowl" (usucha, three steps) on the front, other ways to prepare plus a QR code to the brew guides on the back. 105 x 148 mm, 5 mm safe margins, no bleed.

## Regenerate

```bash
node docs/print/recipe-card/make-qr.mjs   # only if the QR URL changes; writes qr-brew.svg
docs/print/recipe-card/render.sh          # writes recipe-card.pdf (needs Google Chrome)
```

`make-qr.mjs` loads `qrcode` from the pnpm store (it is a transitive dependency, not a declared one). Fonts and images are referenced by relative path from `apps/storefront`, so run `pnpm install` first.

## Copy

All step text, numbers and method summaries are copied from `apps/storefront/src/lib/preparation/methods.ts`. When those numbers or sentences change, update `index.html` by hand and re-check it against `docs/brand-claims.md` before sending to print. Do not add amounts or claims that are not in `methods.ts`.

## For the printer

Confirm the A6 trim size and paper stock with the printer. The PDF has no bleed or crop marks; ask whether they need them.
