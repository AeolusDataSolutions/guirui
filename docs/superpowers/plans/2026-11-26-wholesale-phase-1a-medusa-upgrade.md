# Phase 1a: Medusa 2.23.1 Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the backend and storefront Medusa packages from 2.21.2 to 2.23.1, with no wholesale code. The retail store must behave exactly as before.

**Architecture:**
- This is a dependency upgrade guarded by a new characterization test and a staging regression pass.
- A first HTTP integration test pins today's middleware behaviour before the upgrade. It must still pass afterwards.
- The rollout gives the BullMQ 6 change the care it needs, because that change is one-way.
- If the retail subscriptions plugin's admin breaks on 2.23, the work **stops** so the owner can decide.

**Tech Stack:**
- Medusa 2.23.1 (Express 5, BullMQ 6 / ioredis 6, admin on React 19 and Tailwind 4)
- pnpm 9.15.2, Turborepo, Jest with `@swc/jest`
- Next.js 15.5 storefront (unchanged)
- Docker Compose on Coolify

**Spec:** `docs/superpowers/specs/2026-11-26-wholesale-portal-design.md` (section 4 Constraints, section 7 item 1a).

## Global Constraints

- **Core packages** in every `package.json` are exactly `2.23.1`: `admin-sdk`, `admin-shared`, `caching`, `cli`, `dashboard`, `draft-order`, `event-bus-redis`, `file-s3`, `framework`, `icons`, `medusa`, `payment-stripe`, `workflow-engine-redis`, `test-utils`, `eslint-plugin`, `js-sdk`, `instantsearch-adapter`, `ui-preset` and `types`.
- **`@medusajs/ui`** is `4.3.0`. It is versioned separately from core.
- **Backend admin peer set**, taken from the 2.23.0 release notes:
  - `react` and `react-dom` at `^19.3.1`
  - `vite` at `^8.3.8`
  - `zod` at `4.6.7`
  - `@tanstack/react-query` at `5.107.1`
  - `react-i18next` at `18.0.1`
  - `react-router-dom` at `7.18.5`
- **Storefront** keeps `react` 19.0.5, `next` 15.5.24 and `tailwindcss` ^3. Only its `@medusajs/*` packages change.
- **Node** stays `>=22.22.0`. The Dockerfiles stay `node:22-alpine`.
- **Lockfile and patch.** Use pnpm only. Never hand-edit `pnpm-lock.yaml`. The pnpm patch `patches/@reorderjs__reorder.patch` must still apply.
- **Project rules** follow AGENTS.md:
  - Never disable `@medusajs/*` lint rules.
  - Never edit existing migrations.
  - Never commit `.env` files.
  - Code style is no semicolons and 2-space indent. Match each file's existing quote style.
- **Commits.** Use conventional commit messages. Each one ends with the line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Pushing.** Get the owner's go-ahead before any push.
  - Staging: cherry-pick onto `origin/staging` (it diverges from `main`, see `docs/staging.md`) and never force-push it.
  - Production: merge to `main`.
- **No partial deploys.** BullMQ 6 migrates scheduled jobs on startup and can't be downgraded. Every backend instance (migrator, server, worker) in an environment must run the same image, deployed together.

## Review Focus

These are the failure modes most likely to hurt a real shopper or the owner, most likely first. Each is pinned by a check in the task that owns it.

1. **Retail subscription renewals under BullMQ 6** must create exactly one order and one charge per cycle: no missed renewals, no duplicates. Pinned in Task 4, step 4.
2. **Cart completion now requires a shipping method** (2.23.1). Any retail path that completes a cart, whether normal checkout, a bundle or inventory kit, or the subscription `subscribe` route, must still complete. Pinned in Task 4, step 3.
3. **Admin pages after React 19 and Tailwind 4.** The reviews page, the order-feedback widget and the subscriptions plugin's pages must render, with no blank pages. Pinned in Task 3.
4. **Express 5 middleware matching.** The `/*` security headers and auth rate limiting still apply to every route, and `/store/order-help` still accepts large uploads. Pinned in Task 1.
5. **Storefront search after the 2.22 search changes.** Search on the retail storefront still returns products. Pinned in Task 4, step 3.

---

### Task 1: HTTP integration test harness and middleware characterization test (on 2.21.2)

**Files:**
- Create: `apps/backend/integration-tests/http/platform.spec.ts`
- Create: `apps/backend/.env.test.template` (committed; documents the test DB variables)
- Modify: `apps/backend/jest.config.js` (only if the runner needs it; see step 3)
- Modify: `.github/workflows/ci.yml` (the e2e job gains an integration-test step)

**Interfaces:**
- Consumes: the existing `apps/backend/src/api/middlewares.ts`:
  - `securityHeadersMiddleware` and `authRateLimitMiddleware` on `/*`
  - `securityTxtMiddleware` on `/.well-known/security.txt`
  - `bodyParser.sizeLimit: '18mb'` on `/store/order-help`
- Produces: a working `pnpm run test:integration:http` setup with a test DB that Phase 1b's integration suites build on. It uses `medusaIntegrationTestRunner` from `@medusajs/test-utils`.

- [ ] **Step 1: Write the characterization test** `integration-tests/http/platform.spec.ts` using `medusaIntegrationTestRunner({ testSuite: ({ api }) => { ... } })` with these cases:

```ts
it("serves security.txt with the contact line", async () => {
  const res = await api.get("/.well-known/security.txt")
  expect(res.status).toEqual(200)
  expect(res.headers["content-type"]).toContain("text/plain")
  expect(res.data).toContain("Contact: mailto:hello@guiruimatcha.com")
})

it("sets security headers on every route via the /* matcher", async () => {
  const res = await api.get("/.well-known/security.txt")
  expect(res.headers["x-content-type-options"]).toEqual("nosniff")
  expect(res.headers["x-frame-options"]).toEqual("DENY")
  expect(res.headers["strict-transport-security"]).toContain("max-age=31536000")
})

it("rate limits sensitive auth routes after 5 attempts", async () => {
  const attempt = () =>
    api.post("/auth/user/emailpass", { email: "x@example.com", password: "wrong" }).catch((e) => e.response)
  const statuses = []
  for (let i = 0; i < 6; i++) statuses.push((await attempt()).status)
  expect(statuses.slice(0, 5)).not.toContain(429)
  expect(statuses[5]).toEqual(429)
})

it("accepts a 2 MB body on /store/order-help (body parser limit is 18mb)", async () => {
  const big = "a".repeat(2 * 1024 * 1024)
  const res = await api
    .post("/store/order-help", { message: big }, { headers: { "x-publishable-api-key": "pk_missing" } })
    .catch((e) => e.response)
  expect(res.status).not.toEqual(413)
})
```

- [ ] **Step 2: Run it to confirm it fails because no test DB is configured**

Run: `cd apps/backend && pnpm run test:integration:http -- integration-tests/http/platform.spec.ts`
Expected: FAIL at database connection.

- [ ] **Step 3: Configure the test database**
  - Read `node_modules/@medusajs/test-utils/AGENTS.md` (in a checkout where `pnpm install` has run) for the exact environment variables `medusaIntegrationTestRunner` reads. They are expected to be `DB_HOST`, `DB_USERNAME`, `DB_PASSWORD` and possibly `DB_PORT`/`DB_TEMP_NAME`.
  - Write `apps/backend/.env.test.template` with values for the local dev Postgres from `infra/docker-compose.dev.yml` (`localhost`, port `5434`, user `postgres`, password `postgres`).
  - Copy it to a git-ignored `apps/backend/.env.test`. `jest.config.js` already calls `loadEnv("test", ...)`.
  - Only if the runner fails on ESM-only dependencies, set `preset: "@medusajs/test-utils"` in `jest.config.js`. The 2.23.0 notes describe this fix.
  - Start the DB with `pnpm infra:up` from the repo root.

- [ ] **Step 4: Run it to confirm it passes on 2.21.2**

Run: `cd apps/backend && pnpm run test:integration:http -- integration-tests/http/platform.spec.ts`
Expected: PASS, 4 tests.

- [ ] **Step 5: Add the suite to CI.** In `.github/workflows/ci.yml`, job `e2e`, add a step after "Migrate again (must be a no-op)":

```yaml
      - name: Backend HTTP integration tests
        working-directory: apps/backend
        env:
          DB_HOST: localhost
          DB_USERNAME: postgres
          DB_PASSWORD: postgres
        run: pnpm run test:integration:http
```

Use the variable names confirmed in step 3. Then run `docker compose -f infra/docker-compose.prod.yml config --quiet` to confirm nothing else changed, and confirm the YAML parses with `node -e "require('yaml')"` or an equivalent YAML lint.

- [ ] **Step 6: Commit**

```bash
git add apps/backend/integration-tests/http/platform.spec.ts apps/backend/.env.test.template apps/backend/jest.config.js .github/workflows/ci.yml
git commit -m "test: add HTTP integration harness and middleware characterization suite"
```

Check that `apps/backend/.env.test` is git-ignored before committing (`git check-ignore apps/backend/.env.test`).

---

### Task 2: Bump packages to 2.23.1 and get build, lint, typecheck and tests green

**Files:**
- Modify: `apps/backend/package.json` (dependencies and devDependencies, per Global Constraints)
- Modify: `apps/storefront/package.json` (the `@medusajs/*` entries only)
- Modify: `package.json` (root `@medusajs/eslint-plugin` to `2.23.1`; root devDependency `react`/`react-dom` from `18.3.1` to `19.3.1`)
- Modify: `pnpm-lock.yaml` (only through `pnpm install`)
- Modify: any source file the compiler or tests flag. Expected to be few: the repo has no `req.params[0]`, `redisOptions`, `ioredis` or `instrumentation` usage.

**Interfaces:**
- Consumes: the Task 1 suite, as a regression gate.
- Produces: a repo on 2.23.1 where `pnpm lint`, `pnpm typecheck`, `test:unit`, `test:integration:http` and both builds pass.

- [ ] **Step 1: Edit the versions** exactly as listed in Global Constraints.
  - In `apps/backend/package.json`, set `@types/react` and `@types/react-dom` to `19.0.5`, which matches the root `pnpm.overrides`.
  - If a pinned third-party version doesn't resolve, use the version from the 2.23.0 release notes' dependency table (https://github.com/medusajs/medusa/releases/tag/v2.23.0) and record it in the commit body.

- [ ] **Step 2: Install, then confirm the lockfile changed and the reorder patch still applied**

Run: `pnpm install`
Expected: install succeeds. Peer warnings for `@reorderjs/reorder` (it pins 2.19.0) are expected and are not failures.

Run: `grep -c "Local patch" $(pnpm --filter @dtc/backend exec node -p "require.resolve('@reorderjs/reorder/package.json').replace('package.json','')").medusa/server/src/modules/renewal/utils/scheduler-query.js`
Expected: `1` or more. A failure here means the patch didn't apply, so stop and fix the patch before continuing.

- [ ] **Step 3: Run the gates and fix only what they flag**

Run: `pnpm lint && pnpm typecheck`
Expected: PASS.

Run: `cd apps/backend && pnpm run test:unit && pnpm run test:integration:http`
Expected: all existing unit suites pass, and `platform.spec.ts` passes all 4 tests.

Run: `pnpm --filter @dtc/backend build && NODE_ENV=production pnpm --filter @dtc/storefront build`
Expected: both builds succeed.

Fix failures in source, never by loosening lint rules. Expected areas:
- **zod 4.6** schema typing in `src/api/**/validators.ts`.
- **Mutation callback** signatures in `src/admin`. `onSuccess` and `onError` in `src/admin/routes/reviews/page.tsx` use only the first argument, so they should be fine.
- **`BigNumber`/`MathBN`** now throw on invalid input instead of returning NaN. Check callers in `src/utils` if a unit test fails.

- [ ] **Step 4: Migrate a fresh DB twice**, as CI does

Run: `cd apps/backend && DATABASE_URL=postgres://postgres:postgres@localhost:5434/guirui_upgrade_check pnpm exec medusa db:migrate`, then run it again.
Expected: the first run succeeds, and the second run executes no migration script. No line reads `Running migration script /`.

- [ ] **Step 5: Commit**

```bash
git add package.json apps/backend/package.json apps/storefront/package.json pnpm-lock.yaml <any fixed source files>
git commit -m "chore: upgrade Medusa to 2.23.1"
```

---

### Task 3: Admin and subscriptions-plugin check under React 19 and Tailwind 4 (decision gate)

**Files:**
- Modify: `apps/backend/src/admin/routes/reviews/page.tsx` and `apps/backend/src/admin/widgets/order-feedback.tsx`, only if visual checks show breakage. Today they use only `rounded-md` and `rounded-lg`, which Tailwind 4 left unchanged.
- Create: `docs/runbooks/medusa-2-23-upgrade-checks.md`, a short record of the checks below and their results, for the rollout in Task 4.

**Interfaces:**
- Consumes: the upgraded repo from Task 2.
- Produces: a go/no-go result for the subscriptions plugin's admin on 2.23.1, recorded in the runbook.

- [ ] **Step 1: Start the stack locally with Redis**, so BullMQ 6 is exercised

Run: `pnpm infra:up`, then in `apps/backend`: `REDIS_URL=redis://localhost:6380 pnpm exec medusa db:migrate && REDIS_URL=redis://localhost:6380 pnpm run dev`
Expected:
- The backend logs "Server is ready", with no BullMQ or ioredis errors.
- The scheduled job from `@reorderjs/reorder` (renewal scheduler) is registered and runs within 5 minutes. Look for its log line or the absence of job errors.

- [ ] **Step 2: Check the admin in a browser**, using Playwright or Chrome DevTools MCP per the owner's workflow. Log in at http://localhost:9000/app (create a user with `pnpm exec medusa user -e admin@dtc-store.local -p <local-only password>`).
  - **Our admin pages:** confirm that the Reviews route (`/app/reviews`) renders its table and that the order-feedback widget renders on an order detail page.
  - **Subscriptions plugin pages:** open each one: subscriptions, plans and offers, renewals, dunning and cancellations. Each must render without a blank page or console errors.
  - Take a screenshot of each and save them in the scratchpad, not the repo.

- [ ] **Step 3: Record the results** in `docs/runbooks/medusa-2-23-upgrade-checks.md`: for each page, pass or fail with a short note.

- [ ] **Step 4: Decision gate.**
  - **If any subscriptions-plugin page fails:** stop. Do not continue to Task 4. Report to the owner with these options:
    - (a) Ship with the plugin's admin pages broken, and manage subscriptions through the API until upstream fixes it.
    - (b) Fork the plugin and rebuild its admin against 2.23.
    - (c) Hold the upgrade, which delays the wholesale work.
  - **If our own pages fail:** fix them, using Tailwind 4 renames such as `shadow-sm`→`shadow-xs`, `rounded`→`rounded-sm` and `outline-none`→`outline-hidden`, then re-run step 2.

- [ ] **Step 5: Commit**

```bash
git add docs/runbooks/medusa-2-23-upgrade-checks.md <any fixed admin files>
git commit -m "docs: record Medusa 2.23 admin and subscriptions checks"
```

---

### Task 4: Staging rollout, retail regression and production rollout

**Files:**
- Modify: `docs/runbooks/medusa-2-23-upgrade-checks.md` (add the staging and production results)

**Interfaces:**
- Consumes: Tasks 1–3 committed on this branch, and the owner's go-ahead to push.
- Produces: 2.23.1 live on staging, then production, with the retail regression list passed.

- [ ] **Step 1: Put the commits on staging** (owner go-ahead required). Follow `docs/staging.md`.
  - Check `git merge-base --is-ancestor origin/staging HEAD`.
  - If that check fails, create a worktree on `origin/staging`, cherry-pick this branch's commits, and run `pnpm install --frozen-lockfile && pnpm lint && pnpm typecheck && pnpm --filter @dtc/backend test:unit` there.
  - Push `HEAD:staging` as a fast-forward. Never force-push it.

Expected: the CI `validate` and `e2e` jobs pass, including the new integration step, followed by the Coolify deploy and the smoke test.

- [ ] **Step 2: Confirm all staging backend containers run the new image together.** On the Coolify host, check that `dtc-staging-migrator`, the staging server and `dtc-staging-worker` report the same image tag.
Expected: one tag across all three, and no BullMQ errors in the worker logs.

- [ ] **Step 3: Retail regression on staging** (`staging.guiruimatcha.com`, behind basic auth). Use Stripe test mode. Record each result in the runbook.
  - Checkout of a single tin with test card `4242 4242 4242 4242`, with a shipping method selected. The order appears in the admin.
  - Checkout of an inventory-kit bundle ("Ritual Starter").
  - Subscription signup from a product page through the `subscribe` flow.
  - Search returns products for "mist".
  - The fr-CA locale page renders French product copy.
  - Start a return from an order link.
  - A review submission appears in the admin Reviews page.
  - Klaviyo shows "Placed Order" for the test order. Check the Klaviyo test profile.
  - A draft order can be created in the admin.

- [ ] **Step 4: Renewal check on staging.** In the subscriptions admin, set the test subscription's next renewal to the current time, or use the plugin's "run now" action if it has one. Wait for the scheduler (up to 5 minutes).
Expected: exactly **one** new renewal order and **one** Stripe test charge. Wait one more scheduler interval and confirm no second order or charge appears.

- [ ] **Step 5: Production rollout** (owner go-ahead required, ideally at a low-traffic time).
  - Open a PR from this branch to `main` and merge it after CI passes.
  - Confirm the production migrator, server and worker run the same new tag.
  - Run the smoke test.
  - Repeat the single-tin checkout from step 3 with a real low-value order, or confirm with the owner that a test-mode check is enough.
  - Record the results in the runbook.

Rollback note: because of BullMQ 6, rolling back means restoring the pre-deploy database and Redis state, not just reverting images. Take a Postgres backup (`docs/operations.md`) and a Redis `BGSAVE` copy immediately before the production deploy.

- [ ] **Step 6: Commit the runbook updates**

```bash
git add docs/runbooks/medusa-2-23-upgrade-checks.md
git commit -m "docs: record Medusa 2.23 staging and production rollout results"
```
