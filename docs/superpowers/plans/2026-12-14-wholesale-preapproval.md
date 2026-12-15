# Wholesale Pre-approval Invitations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:test-driven-development for each task.

**Goal:** An invited business sends the wholesale application form and is approved at once.

**Architecture:** An encrypted, expiring link carries the invited email. The backend verifies it on submit and runs the existing approval workflow inside the application workflow. The wholesale site prefills and locks the email.

**Tech Stack:** Medusa 2.23.1 backend, Next.js wholesale app (`apps/wholesale`), Jest (backend), `node --test` (wholesale).

**Spec:** `docs/superpowers/specs/2026-12-14-wholesale-preapproval-design.md`

## Global Constraints

- The repository is public. No real business names, people or email addresses anywhere. Use `@example.com` in tests.
- Token: AES-256-GCM, key HKDF-SHA256 of `projectConfig.http.jwtSecret`, salt `guirui-wholesale-invite`, info `v1`, base64url, TTL 30 days. No new environment secret, no database table, no migration.
- The email must not be readable in the URL.
- A bad, expired or mismatched invitation never errors the application: it becomes a normal pending application.
- Only a newly created company is auto-approved. An existing company is returned unchanged.
- The public form (no invitation) behaves exactly as before.
- On an invitation, business name, phone, street address, city, state and ZIP/postal code are required. Tax numbers and resale certificate stay optional.
- UI copy in `messages/en-US.json`, `en-CA.json` and `fr-CA.json`.
- Code style per `AGENTS.md`: no semicolons, double quotes, no emojis, business logic in workflows.

## Review Focus

- Email case and surrounding spaces differ between invitation and account: still approved.
- Signed-in customer whose email differs from the invitation: not approved; page says the link is for another email.
- Resubmit after approval: same company, no second approval email.
- Approval step fails: the whole application rolls back; the applicant is not left in a half state.
- Phone given only in the contact field: counts as the business phone.

## Task 1: Invitation token and script

**Files:** Create `apps/backend/src/utils/wholesale-invite-links.ts`, `apps/backend/src/scripts/wholesale-invite.ts`, unit spec under `apps/backend/src/utils/__tests__/`.

**Produces:** `signWholesaleInvite(email: string, opts: { secret: string; now?: Date; ttlDays?: number }): string` and `verifyWholesaleInvite(token: string, opts: { secret: string; now?: Date }): { status: "valid"; email: string } | { status: "expired" } | { status: "invalid" }`. Email is stored trimmed and lowercased.

Tests: round trip; expired; altered byte; other secret; token text does not contain the email or its base64.

Script: `medusa exec ./src/scripts/wholesale-invite.ts <email> <us|ca>` prints `<wholesale storefront origin>/<country>/apply?invite=<token>`. Use the same env variable the wholesale password-reset link uses for the origin. Writes nothing.

## Task 2: Backend accepts the invitation

**Files:** Create `apps/backend/src/api/store/wholesale/invites/[token]/route.ts`; modify `applications/validators.ts` (optional `invite`), `applications/route.ts`, `workflows/wholesale/submit-wholesale-application.ts`, `subscribers/wholesale-application-submitted.ts`; integration spec beside the existing wholesale specs.

**Produces:** `GET /store/wholesale/invites/:token` returns 200 `{ email }`, 410 `{ type: "expired" }` or 400 `{ type: "invalid_data" }`. `POST /store/wholesale/applications` accepts `invite?: string`. Workflow input gains `invited_email?: string`; approval uses `approveCompanyWorkflow` with `approved_by: "invite"`. `ApplicationSubmitted` data gains `invited?: true`, which drops the applicant receipt and keeps the staff notice (preserve it through the email delivery re-publish).

Tests: invited new applicant is approved, in the wholesale customer group, and can read prices; wrong email, expired token, garbage token give `pending`; existing company unchanged; invited application missing a required field gets 400 and creates nothing; no invite behaves as before; subscriber sends only the staff notice when invited.

## Task 3: Wholesale site

**Files:** Modify `apps/wholesale/src/app/[countryCode]/(main)/apply/page.tsx`, `modules/apply/components/application-form/index.tsx`, `lib/data/wholesale.ts`, `lib/util/application-input.ts`, the three message files; tests in `lib/util/__tests__/`.

**Consumes:** the two endpoints above.

Behaviour: valid invitation fills and locks the email, shows a "you're pre-approved" notice, marks the required fields, and submits `invite`. Expired or invalid shows a short notice and the normal form. Signed in under another email shows that the link is for a different address. "Sign in first" result on an invitation tells them to sign in and open the link again. Keep the public form unchanged.

Tests: `validateApplication` with the invitation flag requires the listed fields, accepts contact phone as business phone, and without the flag is unchanged.
