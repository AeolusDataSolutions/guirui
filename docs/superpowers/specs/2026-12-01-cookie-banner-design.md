# Cookie notice: design

Date: 2026-12-01. Tracked in LEON-447. Status: approved by the owner on 2026-12-01.

## Intent

Give guiruimatcha.com a small, playful cookie notice in the brand voice. The notice tells the truth about the site: there are no tracking cookies. It has one action, then gets out of the way.

## Copy

- Line: "No tracking cookies here, only matcha and wholesomeness."
- Button: "Acknowledge"

The requested line ("we don't have cookies on our website...") is not accurate for the live site. A first visit sets a `_medusa_cache_id` cookie, and the cart, login and locale features set their own cookies. The owner chose the accurate line on 2026-12-01.

## Goals

- Show once per browser, with one button.
- Follow the quiet storefront rules (`docs/superpowers/specs/2026-11-30-quiet-storefront-design.md` on `main`): ink button, no radius, no shadow, no saturated colour.

## Non-goals

- No accept or reject choices, no consent management, no analytics.
- No change to `wholesale.guiruimatcha.com`, which is a separate app.
- No French copy. The storefront has no translation layer yet.

## Anti-goals

- The notice never sets a cookie.
- It never blocks the page: no modal, focus trap or scroll lock.
- It never says "no cookies".

## Constraints

Checked against `origin/main` at `83b9a1c`.

- `apps/storefront/src/app/layout.tsx` renders `<main>`, then scripts, inside `<body>`.
- Tokens are live in `apps/storefront/tailwind.config.js`: paper `#F8F1EC`, ink `#34352A`, ink hover `#414234`, mist `#CCC4BF`.
- The primary `Button` in `@modules/common/components/ui` is the ink style (`btn-ink`).
- Fixed UI already sits at the bottom edge: the free-shipping nudge (`z-40`, `bottom-4`, or `bottom-32` on `/products/` pages, right-aligned on desktop) and the mobile add-to-cart bar on product pages (`z-40`).
- The storefront has no test suite (root AGENTS.md).

## Approaches

- **A. Client component in the root layout, one flag in `localStorage` (chosen).** No server work and no cookie.
- B. Server-set cookie for the acknowledgement (rejected). It adds a cookie, which contradicts the notice.
- C. Show on every page load (rejected). "Acknowledge" would mean nothing.

## Design

- **Component:** `apps/storefront/src/modules/layout/components/cookie-notice/index.tsx`, a client component like the other layout modules.
- **Mount:** `apps/storefront/src/app/layout.tsx`, after `<main>`.
- **State:** renders nothing on the server or on first paint. After mount, it shows unless `localStorage["guirui-cookie-notice"] === "1"`. Acknowledge sets that key and hides the notice; `storage` and `pageshow` listeners keep already-open tabs and back/forward-cached views in sync so it never reappears after acknowledgement. If storage is blocked, the notice still closes for the current view and falls back to `sessionStorage` if available.
- **Position:** `z-40`, the same layer as the nudge and the mobile bar. Desktop: bottom-right (`small:right-5 small:bottom-5`), dynamically raised to `small:bottom-60` only while the free-shipping nudge is visibly open so it sits at the bottom by default and never covers the cart nudge. Mobile: `inset-x-4`, `bottom-4`. On `/products/` pages, `bottom-32` clears the mobile add-to-cart bar, using the same check as the nudge.
- **Look:** a card with `bg-paper`, a 1px `border-mist`, no radius and no shadow. No icon: the line and the button only. The line uses `text-storefront-small` in ink. The button is the primary `Button`. On mobile it is compact (36px high, 16px side padding, 12px text); from the `small:` breakpoint it returns to the primary size.
- **Motion:** a 300ms fade, under `motion-safe:` only.
- **Accessibility:** `<section aria-label="Cookie notice">`, a real `<button>`, the global focus ring, keyboard reachable, not a modal.

## Verification

- Lint and type-check `apps/storefront`, then `next build`.
- Browser check (Playwright or Chrome DevTools) at desktop and mobile widths: shown on a first visit; Acknowledge hides it; a reload keeps it hidden; on a mobile product page it clears the bar; reduced motion is honoured; the cookie list is unchanged by the notice.
- No test harness is added unless the owner asks for one.

## Ship

- Branch `leonliang/leon-447-add-a-cute-cookie-banner-with-an`, from `origin/main`, in an isolated worktree.
- Commit this spec first, then the implementation.
- No push, PR, merge or deploy without the owner's go-ahead.

## Calls made (change any)

- Storage key: `guirui-cookie-notice`.
- Icon: removed on 2026-12-01 at the owner's request.
- Owner change, 2026-12-01: the desktop notice moved from bottom-left to bottom-right, and the icon was removed. Mobile stays full width at the bottom.
- Owner change, 2026-12-01: the desktop bottom offset went from bottom-5 to bottom-60, so the notice clears the free-shipping nudge (196px tall). The mobile Acknowledge button became compact.
- Owner change, 2026-12-01: desktop stays at bottom-5 by default and shifts to bottom-60 only when the free-shipping nudge is open; added cross-tab `storage` and `pageshow` listeners to reinforce persistent dismissal.
