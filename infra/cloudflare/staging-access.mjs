#!/usr/bin/env node
//
// Put the Guirui staging hostnames behind Cloudflare Access (Zero Trust).
//
// Ensures, in the Cloudflare account that owns the guiruimatcha.com zone:
//   - the built-in One-time PIN identity provider
//   - a service token "guirui-staging-smoke-test" (8760h) for CI smoke tests
//   - two reusable policies: "Guirui staging - people" (allow, listed emails)
//     and "Guirui staging - CI" (non_identity, the service token)
//   - one self-hosted application "Guirui staging" covering staging,
//     staging-wholesale and the staging-api /app, /admin and /auth/user paths
// After --apply it writes infra/traefik/staging-access.env (non-secret team
// domain and AUD tag) for the Traefik origin verifier.
//
// Default is a dry run: it only reads, prints a create/update/unchanged plan
// and exits. Pass --apply to write. Before any write the current state is
// saved to infra/cloudflare/backups/ (git-ignored, mode 600).
//
// Environment (values are never printed):
//   CF_API_TOKEN           API token (Authorization: Bearer). Required.
//   STAGING_ACCESS_EMAILS  Comma-separated allowed emails. Required for --apply.
//                          Never written to the repo.
//   CF_ZONE_ID             Zone id override (default is the guiruimatcha.com zone).
//
// Required token permissions:
//   Account > Access: Apps and Policies > Edit
//   Account > Access: Service Tokens > Edit
//   Account > Access: Organizations, Identity Providers, and Groups > Edit
//   Zone > Zone > Read   (guiruimatcha.com)
//
// Usage:
//   staging-access.mjs                          # dry run
//   staging-access.mjs --apply                  # apply and verify
//   staging-access.mjs --zone <id>              # override the zone id
//   staging-access.mjs --org-session-duration 720h
//                                               # also set the org-wide session
//                                               # duration (affects every Access
//                                               # app in the account)
//   staging-access.mjs --rotate-service-token   # create a new token even if one
//                                               # exists; the old one is kept and
//                                               # its id printed so you can revoke it
//   staging-access.mjs --help
//
// Exit codes: 0 ok, 1 failure, 2 applied but verification incomplete.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const DEFAULT_ZONE_ID = '28443bd9f7f30893136817ba3214bf30'
export const API_BASE = 'https://api.cloudflare.com/client/v4'
export const APP_NAME = 'Guirui staging'
export const PEOPLE_POLICY_NAME = 'Guirui staging - people'
export const CI_POLICY_NAME = 'Guirui staging - CI'
export const SERVICE_TOKEN_NAME = 'guirui-staging-smoke-test'
export const SERVICE_TOKEN_DURATION = '8760h'
export const IDP_NAME = 'One-time PIN'
export const APP_SESSION_DURATION = '720h'
export const STAGING_DESTINATIONS = Object.freeze([
  'staging.guiruimatcha.com',
  'staging-wholesale.guiruimatcha.com',
  'staging-api.guiruimatcha.com/app',
  'staging-api.guiruimatcha.com/admin',
  'staging-api.guiruimatcha.com/auth/user',
])

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
const DEFAULT_PATHS = Object.freeze({
  envFile: path.resolve(SCRIPT_DIR, '../traefik/staging-access.env'),
  backupDir: path.join(SCRIPT_DIR, 'backups'),
})
const TOKEN_FILE_NAME = '.guirui-staging-access-token'

const EMAIL_RE = /^[^\s@,;<>()"']+@[^\s@,;<>()"']+\.[^\s@,;<>()"']+$/

const PERMISSIONS_HELP = `
Cloudflare returned 403 (permission denied).

This script does not try to bypass permissions. It needs an API token with:
  Account > Access: Apps and Policies > Edit
  Account > Access: Service Tokens > Edit
  Account > Access: Organizations, Identity Providers, and Groups > Edit
  Zone > Zone > Zone Read, for guiruimatcha.com
Create a scoped token with those permissions and export it as CF_API_TOKEN.`

const ORG_MISSING_HELP = `
This Cloudflare account has no Zero Trust (Access) organization yet, so nothing was created.

The account owner must open Zero Trust once in the Cloudflare dashboard
(https://one.dash.cloudflare.com/) and pick a team name, then choose the Free plan
if asked. After that, re-run this script.`

// ---------------------------------------------------------------- utilities

export class UsageError extends Error {}

export class ApiError extends Error {
  constructor(method, apiPath, status, errors) {
    const detail = (errors ?? []).map((e) => `${e.code ?? '?'}: ${e.message ?? ''}`).join('; ')
    super(`${method} ${apiPath} failed with HTTP ${status}${detail ? ` (${detail})` : ''}`)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors ?? []
  }
}

/** Parse a comma-separated list of emails. Returns lowercased, de-duplicated emails. */
export function parseEmails(raw) {
  const parts = String(raw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (parts.length === 0) {
    throw new Error('STAGING_ACCESS_EMAILS must contain at least one email address')
  }
  const invalid = parts.map((p, i) => ({ p, i })).filter(({ p }) => !EMAIL_RE.test(p))
  if (invalid.length > 0) {
    const where = invalid.map(({ i }) => `#${i + 1}`).join(', ')
    throw new Error(`STAGING_ACCESS_EMAILS has ${invalid.length} invalid email(s) at position ${where}`)
  }
  return [...new Set(parts.map((p) => p.toLowerCase()))]
}

/** Go-style duration ("720h", "2h45m", "720h0m0s") to seconds. NaN when invalid. */
export function durationToSeconds(value) {
  if (typeof value !== 'string' || value === '') return Number.NaN
  const units = { ns: 1e-9, us: 1e-6, 'µs': 1e-6, ms: 1e-3, s: 1, m: 60, h: 3600 }
  const re = /(\d+(?:\.\d+)?)(ns|us|µs|ms|s|m|h)/gy
  let total = 0
  let consumed = 0
  let match
  while ((match = re.exec(value)) !== null) {
    total += Number(match[1]) * units[match[2]]
    consumed = re.lastIndex
  }
  return consumed === value.length ? total : Number.NaN
}

export function isValidDuration(value) {
  const s = durationToSeconds(value)
  return Number.isFinite(s) && s > 0
}

const sameDuration = (a, b) => Math.abs(durationToSeconds(a) - durationToSeconds(b)) < 1e-6

function shellQuote(value) {
  return `'${String(value).replace(/'/g, `'\\''`)}'`
}

/** Remove secret-looking values from API objects before they are saved. */
function redactSecrets(value) {
  if (Array.isArray(value)) return value.map(redactSecrets)
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, /secret|password|private_key|api_token/i.test(k) ? '[redacted]' : redactSecrets(v)]),
    )
  }
  return value
}

// ------------------------------------------------------- desired state

export function buildPeoplePolicy(emails) {
  return {
    name: PEOPLE_POLICY_NAME,
    decision: 'allow',
    include: emails ? emails.map((email) => ({ email: { email } })) : null,
    exclude: [],
    require: [],
  }
}

export function buildCiPolicy(tokenId) {
  return {
    name: CI_POLICY_NAME,
    decision: 'non_identity',
    include: tokenId ? [{ service_token: { token_id: tokenId } }] : null,
    exclude: [],
    require: [],
  }
}

/** Ids may be null while planning; they are skipped when diffing. */
export function buildAppBody({ otpIdpId, peoplePolicyId, ciPolicyId }) {
  return {
    name: APP_NAME,
    type: 'self_hosted',
    // Older API versions require domain; it must match the first destination.
    domain: STAGING_DESTINATIONS[0],
    destinations: STAGING_DESTINATIONS.map((uri) => ({ type: 'public', uri })),
    session_duration: APP_SESSION_DURATION,
    allowed_idps: otpIdpId ? [otpIdpId] : null,
    auto_redirect_to_identity: true,
    app_launcher_visible: false,
    service_auth_401_redirect: true,
    http_only_cookie_attribute: true,
    same_site_cookie_attribute: 'lax',
    policies: [
      { id: peoplePolicyId ?? null, precedence: 1 },
      { id: ciPolicyId ?? null, precedence: 2 },
    ],
  }
}

// --------------------------------------------------------------- diffing

function ruleKeys(rules) {
  return (rules ?? [])
    .map((rule) => {
      if (rule?.email?.email) return `email:${String(rule.email.email).toLowerCase()}`
      if (rule?.service_token?.token_id) return `service_token:${rule.service_token.token_id}`
      return `other:${JSON.stringify(rule)}`
    })
    .sort()
}

function setDiff(current, desired) {
  const cur = new Set(current)
  const des = new Set(desired)
  return {
    missing: [...des].filter((x) => !cur.has(x)),
    extra: [...cur].filter((x) => !des.has(x)),
  }
}

/** Compare an existing reusable policy to the desired one. */
export function diffPolicy(current, desired) {
  const reasons = []
  if (current.decision !== desired.decision) reasons.push(`decision is ${current.decision}, want ${desired.decision}`)
  if (desired.include) {
    const { missing, extra } = setDiff(ruleKeys(current.include), ruleKeys(desired.include))
    if (missing.length || extra.length) reasons.push(`include rules differ (+${missing.length}/-${extra.length})`)
  }
  if ((current.exclude ?? []).length) reasons.push('has exclude rules')
  if ((current.require ?? []).length) reasons.push('has require rules')
  return { changed: reasons.length > 0, reasons }
}

function destinationKeys(app) {
  const list = Array.isArray(app.destinations) && app.destinations.length
    ? app.destinations
    : app.domain
      ? [{ type: 'public', uri: app.domain }]
      : []
  return list.map((d) => `${d.type ?? 'public'}:${d.uri ?? ''}`)
}

function policyRefs(app) {
  return (app.policies ?? []).map((p) => (typeof p === 'string' ? { id: p } : p))
}

/** Compare an existing Access application to the desired body. */
export function diffApp(current, desired) {
  const reasons = []
  for (const field of [
    'type',
    'auto_redirect_to_identity',
    'app_launcher_visible',
    'service_auth_401_redirect',
    'http_only_cookie_attribute',
    'same_site_cookie_attribute',
  ]) {
    if (current[field] !== desired[field]) reasons.push(`${field} is ${current[field]}, want ${desired[field]}`)
  }
  if (!sameDuration(current.session_duration, desired.session_duration)) {
    reasons.push(`session_duration is ${current.session_duration}, want ${desired.session_duration}`)
  }
  const { missing, extra } = setDiff(destinationKeys(current), destinationKeys({ destinations: desired.destinations }))
  for (const m of missing) reasons.push(`destination missing: ${m.replace(/^public:/, '')}`)
  for (const e of extra) reasons.push(`unexpected destination: ${e.replace(/^public:/, '')}`)
  if (desired.allowed_idps) {
    const cur = [...(current.allowed_idps ?? [])].sort()
    const des = [...desired.allowed_idps].sort()
    if (cur.join() !== des.join()) reasons.push('allowed_idps differ')
  }
  const refs = policyRefs(current)
  for (const want of desired.policies) {
    if (!want.id) continue
    const have = refs.find((r) => r.id === want.id)
    if (!have) reasons.push(`policy ${want.id} not attached`)
    else if (have.precedence !== undefined && have.precedence !== want.precedence) {
      reasons.push(`policy ${want.id} precedence is ${have.precedence}, want ${want.precedence}`)
    }
  }
  const wanted = new Set(desired.policies.map((p) => p.id).filter(Boolean))
  if (desired.policies.every((p) => p.id) && refs.some((r) => !wanted.has(r.id))) {
    reasons.push('unexpected policies attached')
  }
  return { changed: reasons.length > 0, reasons }
}

// -------------------------------------------------------------- rendering

// The organization GET returns read-only and null-valued fields (for example
// has_migrated_private_apps, service_token_inactivity) that the PUT rejects with
// 12062 invalid_org_config. Send back only settings the PUT accepts.
const WRITABLE_ORG_FIELDS = [
  'name',
  'auth_domain',
  'login_design',
  'is_ui_read_only',
  'ui_read_only_toggle_reason',
  'user_seat_expiration_inactive_time',
  'auto_redirect_to_identity',
  'allow_authenticate_via_warp',
  'warp_auth_session_duration',
  'custom_pages',
  'deny_unmatched_requests',
  'deny_unmatched_requests_exempted_zone_names',
]

export function buildOrgUpdate(org, sessionDuration) {
  const kept = Object.fromEntries(
    WRITABLE_ORG_FIELDS.filter((key) => org?.[key] !== undefined && org[key] !== null).map((key) => [key, org[key]]),
  )
  return { ...kept, session_duration: sessionDuration }
}

export function renderEnvFile({ authDomain = '', aud = '' } = {}) {
  const audValue = Array.isArray(aud) ? aud.join(',') : aud
  return [
    '# Generated by infra/cloudflare/staging-access.mjs --apply. Do not edit by hand.',
    '# Non-secret: Cloudflare Access team domain and application AUD tag(s) for the',
    '# staging origin verifier. Empty values mean the script has not been applied yet.',
    `CF_ACCESS_TEAM_DOMAIN=${authDomain}`,
    `CF_ACCESS_AUD=${audValue}`,
    '',
  ].join('\n')
}

export function formatPlan(items) {
  const width = Math.max(...items.map((i) => i.kind.length))
  const lines = []
  for (const item of items) {
    const head = `  ${item.action.padEnd(9)} ${item.kind.padEnd(width)}  ${item.name}`
    lines.push(item.note ? `${head} (${item.note})` : head)
    for (const reason of item.reasons ?? []) lines.push(`${' '.repeat(13 + width)}- ${reason}`)
  }
  return lines.join('\n')
}

export const USAGE = (() => {
  const lines = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').slice(1)
  const end = lines.findIndex((l) => !l.startsWith('//'))
  return lines
    .slice(0, end)
    .map((l) => l.replace(/^\/\/ ?/, ''))
    .join('\n')
    .trim()
})()

// ------------------------------------------------------------ API client

function createClient(fetchImpl, token) {
  async function request(method, apiPath, body) {
    const res = await fetchImpl(`${API_BASE}${apiPath}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    })
    let payload = null
    try {
      payload = JSON.parse(await res.text())
    } catch {
      payload = null
    }
    if (res.status < 200 || res.status >= 300 || payload?.success === false) {
      throw new ApiError(method, apiPath, res.status, payload?.errors)
    }
    return payload
  }

  async function list(apiPath) {
    const out = []
    for (let page = 1; page <= 50; page += 1) {
      const payload = await request('GET', `${apiPath}?per_page=100&page=${page}`)
      const items = Array.isArray(payload.result) ? payload.result : []
      out.push(...items)
      const totalPages = payload.result_info?.total_pages
      if (!totalPages || page >= totalPages || items.length === 0) break
    }
    return out
  }

  return { request, list }
}

// ------------------------------------------------------------ CLI parsing

export function parseArgs(argv, env) {
  const opts = {
    apply: false,
    help: false,
    zone: env.CF_ZONE_ID || DEFAULT_ZONE_ID,
    orgSessionDuration: null,
    rotate: false,
  }
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]
    switch (arg) {
      case '--apply':
        opts.apply = true
        break
      case '--rotate-service-token':
        opts.rotate = true
        break
      case '-h':
      case '--help':
        opts.help = true
        break
      case '--zone':
      case '--org-session-duration': {
        const value = argv[i + 1]
        if (!value || value.startsWith('--')) throw new UsageError(`${arg} requires a value`)
        i += 1
        if (arg === '--zone') opts.zone = value
        else opts.orgSessionDuration = value
        break
      }
      default:
        throw new UsageError(`unknown argument: ${arg} (use --help)`)
    }
  }
  if (opts.orgSessionDuration !== null && !isValidDuration(opts.orgSessionDuration)) {
    throw new UsageError(`--org-session-duration must look like 720h or 2h45m, got "${opts.orgSessionDuration}"`)
  }
  return opts
}

// --------------------------------------------------------- state & plan

function pickByName(items, name, label) {
  const matches = items.filter((i) => i.name === name)
  if (matches.length > 1) throw new Error(`more than one ${label} named "${name}" exists; remove the duplicates and retry`)
  return matches[0] ?? null
}

/** Pick the service token to use: the one the CI policy points at, else the newest. */
function pickServiceToken(tokens, ciPolicy) {
  const named = tokens.filter((t) => t.name === SERVICE_TOKEN_NAME)
  if (named.length === 0) return null
  const referenced = new Set(ruleKeys(ciPolicy?.include))
  return named.find((t) => referenced.has(`service_token:${t.id}`)) ?? named[named.length - 1]
}

function readState(raw) {
  const ciPolicy = pickByName(raw.policies, CI_POLICY_NAME, 'policy')
  return {
    org: raw.org,
    otp: raw.idps.find((i) => i.type === 'onetimepin') ?? null,
    token: pickServiceToken(raw.tokens, ciPolicy),
    people: pickByName(raw.policies, PEOPLE_POLICY_NAME, 'policy'),
    ci: ciPolicy,
    app: pickByName(raw.apps, APP_NAME, 'application'),
  }
}

function emailDelta(current, emails) {
  if (!current || !emails) return null
  const { missing, extra } = setDiff(ruleKeys(current.include).filter((k) => k.startsWith('email:')), emails.map((e) => `email:${e}`))
  return { added: missing.length, removed: extra.length }
}

export function computePlan({ state, emails, rotate, orgSessionDuration }) {
  const items = []
  if (orgSessionDuration) {
    const same = sameDuration(state.org.session_duration, orgSessionDuration)
    items.push({
      kind: 'org',
      name: `session duration ${state.org.session_duration} -> ${orgSessionDuration}`,
      action: same ? 'unchanged' : 'update',
      note: same ? undefined : 'affects every Access app in the account',
    })
  }
  items.push({ kind: 'idp', name: IDP_NAME, action: state.otp ? 'unchanged' : 'create' })

  const createToken = !state.token || rotate
  items.push({
    kind: 'token',
    name: SERVICE_TOKEN_NAME,
    action: createToken ? 'create' : 'unchanged',
    note: createToken
      ? state.token
        ? `rotate; old token ${state.token.id} is kept, revoke it manually`
        : 'secret goes to the token file only'
      : 'secret cannot be read back; use --rotate-service-token if the file is lost',
  })

  const peopleDesired = buildPeoplePolicy(emails)
  if (!state.people) {
    items.push({ kind: 'policy', name: PEOPLE_POLICY_NAME, action: 'create' })
  } else {
    const diff = diffPolicy(state.people, peopleDesired)
    const delta = emailDelta(state.people, emails)
    const reasons = [...diff.reasons]
    if (delta && (delta.added || delta.removed)) reasons.push(`emails: +${delta.added} added, -${delta.removed} removed`)
    items.push({
      kind: 'policy',
      name: PEOPLE_POLICY_NAME,
      action: diff.changed ? 'update' : 'unchanged',
      note: emails ? undefined : 'email list not compared',
      reasons: diff.changed ? reasons : [],
    })
  }

  const tokenIdKnown = state.token && !createToken ? state.token.id : null
  if (!state.ci) {
    items.push({ kind: 'policy', name: CI_POLICY_NAME, action: 'create' })
  } else if (createToken) {
    items.push({ kind: 'policy', name: CI_POLICY_NAME, action: 'update', reasons: ['points at the new service token'] })
  } else {
    const diff = diffPolicy(state.ci, buildCiPolicy(tokenIdKnown))
    items.push({ kind: 'policy', name: CI_POLICY_NAME, action: diff.changed ? 'update' : 'unchanged', reasons: diff.reasons })
  }

  if (!state.app) {
    items.push({ kind: 'app', name: APP_NAME, action: 'create', note: `${STAGING_DESTINATIONS.length} destinations` })
  } else {
    const desired = buildAppBody({
      otpIdpId: state.otp?.id,
      peoplePolicyId: state.people?.id,
      ciPolicyId: state.ci?.id,
    })
    const diff = diffApp(state.app, desired)
    const reasons = [...diff.reasons]
    if (!state.otp || !state.people || !state.ci) reasons.push('depends on objects that will be created')
    items.push({
      kind: 'app',
      name: APP_NAME,
      action: reasons.length ? 'update' : 'unchanged',
      reasons,
    })
  }
  return items
}

function describeOtherApps(apps) {
  return apps
    .filter((a) => a.name !== APP_NAME)
    .map((a) => {
      const hosts = destinationKeys(a).map((k) => k.replace(/^[a-z_]+:/, ''))
      const domain = a.domain || hosts.join(', ') || '(no domain)'
      const overlaps = [a.domain, ...hosts].some((h) => /guiruimatcha\.com/i.test(h ?? ''))
      return `  - ${a.name}: ${domain}${overlaps ? '  [overlaps guiruimatcha.com, check for conflicts]' : ''}`
    })
}

// -------------------------------------------------------------- file output

function writeTokenFile(file, clientId, clientSecret, overwrite) {
  const content = `CF_ACCESS_CLIENT_ID=${shellQuote(clientId)}\nCF_ACCESS_CLIENT_SECRET=${shellQuote(clientSecret)}\n`
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const fd = fs.openSync(file, overwrite ? 'w' : 'wx', 0o600)
  try {
    fs.fchmodSync(fd, 0o600)
    fs.writeSync(fd, content)
  } finally {
    fs.closeSync(fd)
  }
}

function writeBackup(dir, snapshot, now) {
  fs.mkdirSync(dir, { recursive: true })
  const ts = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')
  const file = path.join(dir, `guirui-access-${ts}.json`)
  const fd = fs.openSync(file, 'w', 0o600)
  try {
    fs.fchmodSync(fd, 0o600)
    fs.writeSync(fd, `${JSON.stringify(redactSecrets(snapshot), null, 2)}\n`)
  } finally {
    fs.closeSync(fd)
  }
  return file
}

// -------------------------------------------------------------------- run

async function readAll(api, accountId) {
  const base = `/accounts/${accountId}/access`
  const org = await readOrg(api, accountId)
  const [idps, tokens, policies, apps] = await Promise.all([
    api.list(`${base}/identity_providers`),
    api.list(`${base}/service_tokens`),
    api.list(`${base}/policies`),
    api.list(`${base}/apps`),
  ])
  return { org, idps, tokens, policies, apps }
}

class OrgMissingError extends Error {}

async function readOrg(api, accountId) {
  try {
    const payload = await api.request('GET', `/accounts/${accountId}/access/organizations`)
    if (!payload.result?.auth_domain) throw new OrgMissingError('organization has no auth_domain')
    return payload.result
  } catch (err) {
    if (err instanceof ApiError && (err.status === 400 || err.status === 404)) {
      throw new OrgMissingError(err.message)
    }
    throw err
  }
}

/**
 * Run the CLI. Everything environmental is injectable so tests can fake the
 * API and the output locations. Returns the process exit code.
 */
export async function run({
  argv = process.argv.slice(2),
  env = process.env,
  fetch: fetchImpl = globalThis.fetch,
  stdout = process.stdout,
  stderr = process.stderr,
  paths = {},
  now = () => new Date(),
} = {}) {
  const out = (line = '') => stdout.write(`${line}\n`)
  const err = (line = '') => stderr.write(`${line}\n`)
  const outPaths = {
    ...DEFAULT_PATHS,
    tokenFile: path.join(env.HOME || os.homedir(), TOKEN_FILE_NAME),
    ...paths,
  }
  let backupFile = null
  let wrote = false

  let opts
  try {
    opts = parseArgs(argv, env)
  } catch (e) {
    err(`ERROR: ${e.message}`)
    return 1
  }
  if (opts.help) {
    out(USAGE)
    return 0
  }

  const apiToken = env.CF_API_TOKEN
  if (!apiToken) {
    err('ERROR: CF_API_TOKEN is not set.')
    err('Export a Cloudflare API token with the permissions listed in --help. Do not paste it into this script or commit it.')
    return 1
  }

  let emails = null
  const rawEmails = env.STAGING_ACCESS_EMAILS
  if (opts.apply || (rawEmails && rawEmails.trim())) {
    try {
      emails = parseEmails(rawEmails)
    } catch (e) {
      err(`ERROR: ${e.message}`)
      return 1
    }
  }

  const api = createClient(fetchImpl, apiToken)

  try {
    out(`Zone: ${opts.zone}`)
    out(`Mode: ${opts.apply ? 'apply' : 'dry run'}`)
    out(
      emails
        ? `Allowed emails: ${emails.length} allowed email(s) from STAGING_ACCESS_EMAILS`
        : 'Allowed emails: STAGING_ACCESS_EMAILS not set (required for --apply)',
    )
    out()

    const zone = await api.request('GET', `/zones/${opts.zone}`)
    const accountId = zone.result?.account?.id
    if (!accountId) throw new Error('zone response did not include an account id')
    out(`Account: ${accountId}`)

    const raw = await readAll(api, accountId)
    let state = readState(raw)
    out(`Access organization: ${state.org.name ?? '(unnamed)'} (${state.org.auth_domain}), session duration ${state.org.session_duration ?? 'unknown'}`)
    const others = describeOtherApps(raw.apps)
    out(others.length ? `Other Access apps in this account (${others.length}):` : 'Other Access apps in this account: none')
    for (const line of others) out(line)
    out()

    const plan = computePlan({ state, emails, rotate: opts.rotate, orgSessionDuration: opts.orgSessionDuration })
    out('Plan:')
    out(formatPlan(plan))
    out()

    if (!opts.apply) {
      out('Dry run complete. Nothing was changed.')
      out('Re-run with --apply (and STAGING_ACCESS_EMAILS set) to make these changes.')
      return 0
    }

    // Pre-flight, before any write.
    const createToken = !state.token || opts.rotate
    if (createToken && !opts.rotate && fs.existsSync(outPaths.tokenFile)) {
      err(`ERROR: ${outPaths.tokenFile} already exists, so a new service token's secret has nowhere safe to go.`)
      err('Move the file away, or pass --rotate-service-token to replace it. Nothing was changed.')
      return 1
    }

    backupFile = writeBackup(
      outPaths.backupDir,
      {
        zone_id: opts.zone,
        account_id: accountId,
        fetched_at: now().toISOString(),
        organization: raw.org,
        identity_providers: raw.idps,
        policies: raw.policies,
        apps: raw.apps,
        service_tokens: raw.tokens.map((t) => ({
          id: t.id,
          name: t.name,
          client_id: t.client_id,
          duration: t.duration,
          expires_at: t.expires_at,
          created_at: t.created_at,
          updated_at: t.updated_at,
        })),
      },
      now(),
    )
    out(`Backup of current state: ${backupFile}`)
    out()

    const base = `/accounts/${accountId}/access`
    const result = { oldTokenId: null, newToken: false }


    // Identity provider.
    let otpId = state.otp?.id
    if (!otpId) {
      wrote = true
      const created = await api.request('POST', `${base}/identity_providers`, { name: IDP_NAME, type: 'onetimepin', config: {} })
      otpId = created.result.id
      out('created   idp One-time PIN')
    }

    // Service token.
    let tokenId = state.token?.id
    if (createToken) {
      result.oldTokenId = state.token?.id ?? null
      wrote = true
      const created = await api.request('POST', `${base}/service_tokens`, { name: SERVICE_TOKEN_NAME, duration: SERVICE_TOKEN_DURATION })
      tokenId = created.result.id
      result.newToken = true
      try {
        writeTokenFile(outPaths.tokenFile, created.result.client_id, created.result.client_secret, opts.rotate)
      } catch (e) {
        err(`ERROR: service token ${tokenId} was created but its credentials could not be saved (${e.code ?? e.message}).`)
        err('The secret cannot be retrieved again. Revoke that token in the Cloudflare dashboard and re-run with --rotate-service-token.')
        return 1
      }
      out(`created   token ${SERVICE_TOKEN_NAME}; credentials written to ${outPaths.tokenFile} (mode 600)`)
    }

    // Policies.
    const upsertPolicy = async (existing, desired, force = false) => {
      if (!existing) {
        wrote = true
        const created = await api.request('POST', `${base}/policies`, desired)
        out(`created   policy ${desired.name}`)
        return created.result.id
      }
      if (force || diffPolicy(existing, desired).changed) {
        wrote = true
        await api.request('PUT', `${base}/policies/${existing.id}`, desired)
        out(`updated   policy ${desired.name}`)
      } else {
        out(`unchanged policy ${desired.name}`)
      }
      return existing.id
    }
    const peopleDesired = buildPeoplePolicy(emails)
    const ciDesired = buildCiPolicy(tokenId)
    const peopleId = await upsertPolicy(state.people, peopleDesired)
    const ciId = await upsertPolicy(state.ci, ciDesired, result.newToken)

    // Application.
    const appDesired = buildAppBody({ otpIdpId: otpId, peoplePolicyId: peopleId, ciPolicyId: ciId })
    if (!state.app) {
      wrote = true
      await api.request('POST', `${base}/apps`, appDesired)
      out(`created   app ${APP_NAME}`)
    } else if (diffApp(state.app, appDesired).changed) {
      wrote = true
      await api.request('PUT', `${base}/apps/${state.app.id}`, appDesired)
      out(`updated   app ${APP_NAME}`)
    } else {
      out(`unchanged app ${APP_NAME}`)
    }

    // Organization (opt-in). Last and non-fatal: the staging app works without it,
    // and the account-wide session can also be set in the dashboard.
    let orgWarning = null
    if (opts.orgSessionDuration && !sameDuration(state.org.session_duration, opts.orgSessionDuration)) {
      try {
        wrote = true
        await api.request('PUT', `${base}/organizations`, buildOrgUpdate(state.org, opts.orgSessionDuration))
        out(`updated   org session duration -> ${opts.orgSessionDuration}`)
      } catch (e) {
        if (e instanceof ApiError && e.status === 403) throw e
        orgWarning = `org session duration not changed (${e.message}). Set it in Zero Trust > Settings > Authentication > Global session timeout.`
        err(`WARNING: ${orgWarning}`)
      }
    }
    out()

    if (result.oldTokenId) {
      out(`Previous service token ${result.oldTokenId} was NOT deleted. Revoke it in the Zero Trust dashboard`)
      out('(Access > Service Auth) once CI uses the new credentials.')
      out()
    } else if (state.token && !result.newToken && !fs.existsSync(outPaths.tokenFile)) {
      out(`Note: service token ${state.token.id} exists but ${outPaths.tokenFile} does not; its secret cannot be read back.`)
      out('Re-run with --rotate-service-token to issue new credentials.')
      out()
    }

    // Read back and verify.
    let after
    try {
      after = await readAll(api, accountId)
    } catch (e) {
      if (e instanceof ApiError && e.status === 403) throw e
      err(`ERROR: changes were applied but the read-back failed (${e.message}).`)
      err(`Backup of previous state: ${backupFile}`)
      return 2
    }
    const verified = readState(after)
    const checks = [
      ['idp One-time PIN present', Boolean(verified.otp)],
      ['service token present', Boolean(verified.token) && verified.token.id === tokenId],
    ]
    const peopleCheck = verified.people ? diffPolicy(verified.people, peopleDesired) : { changed: true, reasons: ['missing'] }
    const ciCheck = verified.ci ? diffPolicy(verified.ci, ciDesired) : { changed: true, reasons: ['missing'] }
    const appCheck = verified.app ? diffApp(verified.app, buildAppBody({ otpIdpId: verified.otp?.id, peoplePolicyId: verified.people?.id, ciPolicyId: verified.ci?.id })) : { changed: true, reasons: ['missing'] }
    checks.push(['people policy matches', !peopleCheck.changed], ['CI policy matches', !ciCheck.changed], ['application matches', !appCheck.changed])
    if (opts.orgSessionDuration && !orgWarning && !sameDuration(verified.org.session_duration, opts.orgSessionDuration)) {
      orgWarning = `org session duration reads back as ${verified.org.session_duration ?? 'unset'}, not ${opts.orgSessionDuration}.`
      err(`WARNING: ${orgWarning}`)
    }
    let failures = 0
    for (const [label, ok] of checks) {
      if (!ok) failures += 1
      ;(ok ? out : err)(`${ok ? 'PASS' : 'FAIL'}  ${label}`)
    }
    for (const reason of [...peopleCheck.reasons, ...ciCheck.reasons, ...appCheck.reasons]) err(`      ${reason}`)
    if (failures > 0) {
      err(`ERROR: ${failures} check(s) failed. Backup of previous state: ${backupFile}`)
      return 1
    }

    const aud = verified.app.aud
    const authDomain = verified.org.auth_domain
    if (!aud || !authDomain) {
      err('ERROR: applied, but the application AUD tag or team domain was not returned, so the env file was not written.')
      err(`Backup of previous state: ${backupFile}`)
      return 2
    }
    fs.mkdirSync(path.dirname(outPaths.envFile), { recursive: true })
    fs.writeFileSync(outPaths.envFile, renderEnvFile({ authDomain, aud }))
    out(`Wrote ${outPaths.envFile} (non-secret; commit it).`)
    out()
    out(`Backup of previous state: ${backupFile}`)
    if (orgWarning) {
      err(`Cloudflare Access for staging applied and verified, except: ${orgWarning}`)
      return 2
    }
    out('Cloudflare Access for staging applied and verified.')
    return 0
  } catch (e) {
    if (e instanceof OrgMissingError) {
      err(`ERROR: ${e.message}`)
      err(ORG_MISSING_HELP)
      return 1
    }
    if (e instanceof ApiError && e.status === 403) {
      err(`ERROR: ${e.message}`)
      err(PERMISSIONS_HELP)
    } else {
      err(`ERROR: ${e.message}`)
    }
    if (wrote) err('NOTE: earlier steps in this run may already be applied. Re-running is safe (it is idempotent).')
    if (backupFile) err(`Backup of previous state: ${backupFile}`)
    return 1
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  run().then((code) => {
    process.exitCode = code
  })
}
