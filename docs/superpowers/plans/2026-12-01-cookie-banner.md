# Cookie Notice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show a small cookie notice with an Acknowledge button on the Guirui storefront, once per browser.

**Architecture:** A client component in the storefront root layout. It reads one `localStorage` flag after mount and renders nothing on the server, so there is no hydration mismatch. Acknowledge writes the flag and hides the notice. The notice sets no cookies.

**Tech Stack:** Next.js 15 App Router, React 19, Tailwind 3 with the storefront tokens, Vitest with Testing Library (jsdom).

**Spec:** `docs/superpowers/specs/2026-12-01-cookie-banner-design.md`

## Global Constraints

- Copy, exact: the line `No tracking cookies here, only matcha and wholesomeness.` (with the final period), and the button `Acknowledge`.
- Storage key `guirui-cookie-notice`, value `"1"` once acknowledged. Storage only, never a cookie.
- Tokens only: `bg-paper`, `text-ink`, `border-mist`, and the primary `Button` (ink fill). No radius (`rounded-none`), no shadow.
- Layer `z-40`.
- Placement: mobile `inset-x-4 bottom-4`. From the `small:` breakpoint: `small:inset-x-auto small:left-5 small:bottom-5 small:w-96`. On product pages (`pathname` contains `/products/`): `bottom-32` on mobile, `small:bottom-5` on desktop.
- Motion: the fade is `motion-safe:transition-opacity motion-safe:duration-300`.
- Style (storefront `.prettierrc.json`): no semicolons, double quotes, 2-space indent. Kebab-case file names. No emojis.
- Touch only `apps/storefront/src/modules/layout/components/cookie-notice/`, `apps/storefront/src/app/layout.tsx`, and `docs/superpowers/plans/`. Do not edit lockfiles, `.env*` files, or other modules.

## Review Focus

1. Storage is blocked or throws (private mode, disabled storage): the notice still appears, and Acknowledge still hides it without error. Test: "still works when storage is blocked" (Task 1).
2. A stored value other than `"1"` (stale or hand-edited): the notice shows. Test: "shows again when the stored value is not acknowledged" (Task 1).
3. Keyboard-only visitor: Tab to Acknowledge and press Enter, and the notice hides. Test: "can be acknowledged from the keyboard" (Task 1).
4. Product page on a phone: the notice sits above the add-to-cart bar, not over it. Test: "clears the mobile bar on product pages" (Task 1); browser check at 390 px (Task 3).
5. Reduced motion: the fade only runs under `motion-safe:`. Test: "fades only under motion-safe" (Task 1); browser check with reduced motion emulated (Task 3).

---

### Task 1: Cookie notice component

**Files:**
- Create: `apps/storefront/src/modules/layout/components/cookie-notice/index.tsx`
- Test: `apps/storefront/src/modules/layout/components/cookie-notice/cookie-notice.spec.tsx`

**Interfaces:**
- Consumes: `clx` and `Button` from `@modules/common/components/ui`; `usePathname` from `next/navigation`.
- Produces: default export `CookieNotice` (no props) from `@modules/layout/components/cookie-notice`. It renders a `<section aria-label="Cookie notice">`, or `null`.

- [ ] **Step 1: Write the failing spec**

In the spec, mock `next/navigation` with `usePathname: vi.fn(() => "/us")`. Clear `localStorage` before each test. Restore all spies after each test. Nine tests, with these exact names and assertions:

1. `shows the line and an acknowledge button on a first visit`: `getByRole("region", { name: "Cookie notice" })` is present; the text `No tracking cookies here, only matcha and wholesomeness.` is present; `getByRole("button", { name: "Acknowledge" })` is present.
2. `stays hidden once acknowledged`: set `localStorage["guirui-cookie-notice"] = "1"` first; the region is absent.
3. `shows again when the stored value is not acknowledged`: set the value to `"yes"`; the region is present.
4. `hides and remembers the acknowledgement`: click Acknowledge; the line is absent; `localStorage.getItem("guirui-cookie-notice")` is `"1"`.
5. `sets no cookies`: after the click, `document.cookie` is `""`.
6. `can be acknowledged from the keyboard`: `userEvent.setup()`, then `user.tab()` and `user.keyboard("{Enter}")`; the line is absent.
7. `still works when storage is blocked`: spy `Storage.prototype.getItem` and `Storage.prototype.setItem` to throw; render; click Acknowledge; the line is absent and nothing throws.
8. `clears the mobile bar on product pages`: `usePathname` returns `"/us/products/01-mist-matcha"`; the region has class `bottom-32`.
9. `fades only under motion-safe`: the region has classes `motion-safe:transition-opacity` and `motion-safe:duration-300`.

- [ ] **Step 2: Run the spec to verify it fails**

Run: `cd apps/storefront && pnpm exec vitest run src/modules/layout/components/cookie-notice/cookie-notice.spec.tsx`
Expected: FAIL, because `./index` does not exist yet.

- [ ] **Step 3: Implement `index.tsx`**

Client component (`"use client"`). The state is `status`, one of `"checking" | "visible" | "hidden"`, starting at `"checking"`. A mount effect sets `"hidden"` when storage reads `"1"` and `"visible"` otherwise. Read and write storage through two small helpers that catch errors. Return `null` unless `status` is `"visible"`. A second state, `entered`, starts `false`; when the notice becomes visible, a `requestAnimationFrame` sets it to `true`, and the class is `opacity-100` once entered and `opacity-0` before that. Acknowledge writes the flag and sets `status` to `"hidden"`. Compute `onProductPage` from `usePathname()`. Merge classes with `clx` and cover every class in Global Constraints. Inside the section, add a 24px inline matcha-bowl SVG (`aria-hidden="true"`, `stroke="currentColor"`), the line in a `<p>` with `text-storefront-small`, and `<Button type="button" className="shrink-0">Acknowledge</Button>`.

- [ ] **Step 4: Run the spec to verify it passes**

Run: `cd apps/storefront && pnpm exec vitest run src/modules/layout/components/cookie-notice/cookie-notice.spec.tsx`
Expected: PASS, 9 tests.

- [ ] **Step 5: Check formatting**

Run: `cd apps/storefront && pnpm exec prettier --check src/modules/layout/components/cookie-notice/`
Expected: "All matched files use Prettier code style!"

- [ ] **Step 6: Commit**

```bash
git add apps/storefront/src/modules/layout/components/cookie-notice
git commit -m "feat(storefront): add cookie notice component"
```

### Task 2: Mount the notice in the root layout

**Files:**
- Modify: `apps/storefront/src/app/layout.tsx`. Add an import of `CookieNotice` with the other `@modules` imports. Render `<CookieNotice />` directly after `<main className="relative">{props.children}</main>`, inside `<body>`.

**Interfaces:**
- Consumes: default export `CookieNotice` from Task 1.
- Produces: none.

- [ ] **Step 1: Record the typecheck baseline**

Run: `cd apps/storefront && pnpm run typecheck`
Note any errors already present, so new errors can be told apart.

- [ ] **Step 2: Make the two edits** described in Files.

- [ ] **Step 3: Typecheck again**

Run: `cd apps/storefront && pnpm run typecheck`
Expected: no errors beyond the Step 1 baseline.

- [ ] **Step 4: Lint**

Run: `cd apps/storefront && pnpm run lint`
Expected: no new errors or warnings in `src/app/layout.tsx` or `src/modules/layout/components/cookie-notice/`.

- [ ] **Step 5: Commit**

```bash
git add apps/storefront/src/app/layout.tsx
git commit -m "feat(storefront): mount cookie notice in the root layout"
```

The notice renders nothing on the server, so `curl` will not show the copy. Check it in a browser in Task 3.

### Task 3: Verification and browser check

No files change in this task. Screenshots go to the session temp folder, not the repo.

- [ ] **Step 1: Run the storefront tests**

Run: `cd apps/storefront && pnpm run test`
Expected: the existing node tests and vitest suites pass, including the 9 cookie notice tests.

- [ ] **Step 2: Check formatting of the changed files**

Run: `cd apps/storefront && pnpm exec prettier --check src/app/layout.tsx src/modules/layout/components/cookie-notice/`
Expected: all files pass.

- [ ] **Step 3: Build**

Stop the storefront dev server first, because `next build` and `next dev` share `.next`. Then run `cd apps/storefront && pnpm run build` under Node 22 (`npx -y -p node@22 -c "pnpm run build"`, run from the worktree root with `apps/storefront` as the working directory). Expected: build succeeds. Restart the dev server afterwards with `npx -y -p node@22 -c "pnpm run storefront:dev"` from the worktree root.

- [ ] **Step 4: Browser check at http://localhost:8000/us**

Expected for each item:
- Desktop 1440×900: notice at bottom-left, about 384 px wide, with the line and button on one row. Paper background, hairline border, no shadow, no rounded corners.
- Mobile 390×844: notice full width with 16 px side margins and 16 px from the bottom.
- Mobile product page `/us/products/01-mist-matcha`: the notice's bottom edge clears the add-to-cart bar.
- Acknowledge: the notice disappears. After a reload it stays hidden. `document.cookie` gains no new cookie.
- Keyboard: Tab focuses Acknowledge with a visible focus ring, and Enter hides the notice.
- Reduced motion emulated: the notice appears without a fade.
- Console: no hydration or React errors.

- [ ] **Step 5: Fix and commit only if a check fails**

If a check fails, fix it in the owning task's files, add or update the test that covers it, and commit with a `fix(storefront): ...` message.

---

## Self-Review Notes

- Spec coverage: copy, storage key, tokens, placement, product-page clearance, motion, region and button semantics, keyboard, blocked storage, no cookies, root mount, and verification each map to a task.
- Types: `CookieNotice` is the only cross-task name, and it matches in Tasks 1 and 2.
- Review Focus lines each map to a named test or a browser check.
