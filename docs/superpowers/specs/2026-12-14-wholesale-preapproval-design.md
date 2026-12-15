# Wholesale pre-approval invitations

Status: awaiting owner approval. LEON-462.

## Intent

A business that replied to our outreach should get an account under the same
email, approved the moment it sends the wholesale application form. Prices,
shipping and ordering open right away, with no review wait.

## Approaches considered

1. Approve first, collect details afterwards. Fastest access, but details are
   easy to skip.
2. Fill in the form first, approve automatically. **Chosen by the owner.**
3. No code change, details on the Company page. Collects little.

## Design

- **Invitation link.** `https://wholesale.guiruimatcha.com/<us|ca>/apply?invite=<token>`.
  The token is encrypted and authenticated (AES-256-GCM) with a key derived
  from `jwtSecret` for this purpose only. It carries the email and an expiry of
  30 days. The email is not readable in the URL. No new secret or database table.
- **Why a link.** Sign-up does not verify email addresses. Only the invited
  mailbox receives the link, so holding it shows ownership of that email.
- **Form.** Opens with the invited email filled in and locked, and says the
  business is pre-approved.
- **On submit.** The backend checks the token and that its email equals the
  account's email. It then creates the company and approves it through the
  existing approval workflow. Any failed check falls back to a normal pending
  application.
- **Emails.** The applicant gets the approval email, not the "application
  received" one. Staff still get the new-application notice.
- **Creating an invitation.** A backend script takes an email and a country and
  prints the link. It writes nothing.
- **Already applied.** An account that already has a company is left unchanged.
- **Expired or altered link.** The form says so and works as a normal application.

## Builder's calls (owner can overrule)

- On an invitation, business name, phone and street address are required. Tax
  numbers and the resale certificate stay optional. The public form is unchanged.
- No admin screen for invitations yet.

## Not included

- Inviting from the admin dashboard.
- Verifying email addresses on public sign-up.

## Rollout

1. Pull request to staging, test there with our own addresses, then production.
2. Remove accounts that were created by hand for invitees and never used, so
   their emails can register. Confirm with the owner before deleting.
3. Create the invitation links and put them in the reply drafts. The owner
   approves the replies before they are sent.
