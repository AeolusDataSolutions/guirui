import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'

import {
  APP_NAME,
  CI_POLICY_NAME,
  PEOPLE_POLICY_NAME,
  SERVICE_TOKEN_NAME,
  STAGING_DESTINATIONS,
  buildAppBody,
  buildOrgUpdate,
  diffApp,
  diffPolicy,
  parseEmails,
  renderEnvFile,
  run,
} from '../../infra/cloudflare/staging-access.mjs'

const SECRET = 'SECRET_VALUE_do_not_leak_0123456789'
const API_TOKEN = 'API_TOKEN_do_not_leak_abcdef'
const EMAILS = 'Alice@Example.com, bob@example.com'

// ---------------------------------------------------------------- fake API

function envelope(result, extra = {}) {
  return { success: true, errors: [], messages: [], result, result_info: { page: 1, total_pages: 1 }, ...extra }
}

function jsonResponse(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

function makeFakeCf({ forbidZone = false, org = { name: 'guirui', auth_domain: 'guirui.cloudflareaccess.com', session_duration: '24h', login_design: {} }, state = {} } = {}) {
  const db = {
    org,
    idps: state.idps ?? [],
    tokens: state.tokens ?? [],
    policies: state.policies ?? [],
    apps: state.apps ?? [],
  }
  const requests = []
  let counter = 0
  const nextId = (p) => `${p}-${++counter}`

  async function fetchImpl(url, init = {}) {
    const method = init.method ?? 'GET'
    const u = new URL(url)
    const p = u.pathname.replace('/client/v4', '')
    const body = init.body ? JSON.parse(init.body) : undefined
    requests.push({ method, path: p, body, headers: init.headers })

    if (p === '/zones/zone1') {
      if (forbidZone) return jsonResponse(403, { success: false, errors: [{ code: 9109, message: 'Unauthorized' }], result: null })
      return jsonResponse(200, envelope({ id: 'zone1', account: { id: 'acc1' } }))
    }
    const m = p.match(/^\/accounts\/acc1\/access\/([a-z_]+)(?:\/([^/]+))?$/)
    if (!m) return jsonResponse(404, { success: false, errors: [{ code: 7003, message: 'no route' }], result: null })
    const [, kind, id] = m

    if (kind === 'organizations') {
      if (method === 'GET') {
        if (!db.org) return jsonResponse(404, { success: false, errors: [{ code: 12000, message: 'access.api.error.not_enabled' }], result: null })
        return jsonResponse(200, envelope(db.org))
      }
      if (method === 'PUT') {
        db.org = { ...db.org, ...body }
        return jsonResponse(200, envelope(db.org))
      }
    }

    const collections = { identity_providers: db.idps, service_tokens: db.tokens, policies: db.policies, apps: db.apps }
    const list = collections[kind]
    if (!list) return jsonResponse(404, { success: false, errors: [], result: null })

    if (method === 'GET' && !id) return jsonResponse(200, envelope(list))
    if (method === 'POST' && !id) {
      let item
      if (kind === 'service_tokens') {
        item = { id: nextId('tok'), name: body.name, duration: body.duration, client_id: `cid-${counter}.access`, client_secret: SECRET }
      } else if (kind === 'apps') {
        item = { id: nextId('app'), aud: `aud-tag-${counter}`, ...body }
      } else {
        item = { id: nextId(kind.slice(0, 3)), ...body }
      }
      const stored = { ...item }
      if (kind === 'service_tokens') delete stored.client_secret
      list.push(stored)
      return jsonResponse(200, envelope(item))
    }
    if (method === 'PUT' && id) {
      const i = list.findIndex((x) => x.id === id)
      if (i < 0) return jsonResponse(404, { success: false, errors: [], result: null })
      list[i] = { ...list[i], ...body, id }
      return jsonResponse(200, envelope(list[i]))
    }
    return jsonResponse(405, { success: false, errors: [], result: null })
  }

  return { fetch: fetchImpl, db, requests, writes: () => requests.filter((r) => r.method !== 'GET') }
}

function capture() {
  const chunks = []
  return { write: (s) => { chunks.push(String(s)); return true }, text: () => chunks.join('') }
}

async function runCli(args, { cf = makeFakeCf(), env = {}, tmp } = {}) {
  const dir = tmp ?? fs.mkdtempSync(path.join(os.tmpdir(), 'staging-access-'))
  const home = path.join(dir, 'home')
  fs.mkdirSync(home, { recursive: true })
  const paths = {
    envFile: path.join(dir, 'out', 'staging-access.env'),
    backupDir: path.join(dir, 'backups'),
    tokenFile: path.join(home, '.guirui-staging-access-token'),
  }
  fs.mkdirSync(path.dirname(paths.envFile), { recursive: true })
  const stdout = capture()
  const stderr = capture()
  const code = await run({
    argv: ['--zone', 'zone1', ...args],
    env: { CF_API_TOKEN: API_TOKEN, HOME: home, ...env },
    fetch: cf.fetch,
    stdout,
    stderr,
    paths,
  })
  return { code, stdout: stdout.text(), stderr: stderr.text(), paths, cf, dir }
}

const mode = (file) => fs.statSync(file).mode & 0o777

// ------------------------------------------------------------- pure parts

test('parseEmails lowercases, trims and de-duplicates', () => {
  assert.deepEqual(parseEmails(' A@x.com,b@y.org , a@X.com '), ['a@x.com', 'b@y.org'])
})

test('parseEmails rejects empty and invalid input without echoing addresses', () => {
  assert.throws(() => parseEmails(''), /at least one/i)
  assert.throws(() => parseEmails(undefined), /at least one/i)
  assert.throws(() => parseEmails('ok@x.com,not-an-email'), (e) => /invalid/i.test(e.message) && !e.message.includes('not-an-email'))
})

test('buildAppBody has five destinations, 720h session and ordered policies', () => {
  const body = buildAppBody({ otpIdpId: 'otp1', peoplePolicyId: 'p1', ciPolicyId: 'p2' })
  assert.equal(body.name, APP_NAME)
  assert.equal(body.type, 'self_hosted')
  assert.equal(body.session_duration, '720h')
  assert.equal(body.destinations.length, 5)
  assert.deepEqual(
    body.destinations.map((d) => d.uri),
    [
      'staging.guiruimatcha.com',
      'staging-wholesale.guiruimatcha.com',
      'staging-api.guiruimatcha.com/app',
      'staging-api.guiruimatcha.com/admin',
      'staging-api.guiruimatcha.com/auth/user',
    ],
  )
  assert.ok(body.destinations.every((d) => d.type === 'public'))
  assert.deepEqual(body.allowed_idps, ['otp1'])
  assert.equal(body.auto_redirect_to_identity, true)
  assert.equal(body.app_launcher_visible, false)
  assert.equal(body.service_auth_401_redirect, true)
  assert.equal(body.http_only_cookie_attribute, true)
  assert.equal(body.same_site_cookie_attribute, 'lax')
  assert.deepEqual(body.policies, [{ id: 'p1', precedence: 1 }, { id: 'p2', precedence: 2 }])
  assert.equal(STAGING_DESTINATIONS.length, 5)
})

test('diffApp: unchanged for identical app (with server extras and normalized duration)', () => {
  const desired = buildAppBody({ otpIdpId: 'otp1', peoplePolicyId: 'p1', ciPolicyId: 'p2' })
  const current = {
    ...desired,
    id: 'app1',
    aud: 'abc',
    session_duration: '720h0m0s',
    policies: [{ id: 'p2', precedence: 2, name: 'x' }, { id: 'p1', precedence: 1, name: 'y' }],
    destinations: [...desired.destinations].reverse().map((d) => ({ ...d, extra: true })),
    created_at: 'now',
  }
  assert.deepEqual(diffApp(current, desired), { changed: false, reasons: [] })
})

test('diffApp: update when destination missing or session differs', () => {
  const desired = buildAppBody({ otpIdpId: 'otp1', peoplePolicyId: 'p1', ciPolicyId: 'p2' })
  const missing = { ...desired, destinations: desired.destinations.slice(1) }
  const r1 = diffApp(missing, desired)
  assert.equal(r1.changed, true)
  assert.ok(r1.reasons.some((x) => /destination/i.test(x)))
  const session = { ...desired, session_duration: '24h' }
  const r2 = diffApp(session, desired)
  assert.equal(r2.changed, true)
  assert.ok(r2.reasons.some((x) => /session/i.test(x)))
})

test('diffApp: ignores policy ids that are not yet known', () => {
  const desired = buildAppBody({ otpIdpId: null, peoplePolicyId: null, ciPolicyId: null })
  const current = buildAppBody({ otpIdpId: 'otp1', peoplePolicyId: 'p1', ciPolicyId: 'p2' })
  assert.equal(diffApp(current, desired).changed, false)
})

test('diffPolicy compares decision and include rules', () => {
  const desired = { name: PEOPLE_POLICY_NAME, decision: 'allow', include: [{ email: { email: 'a@x.com' } }, { email: { email: 'b@x.com' } }], exclude: [], require: [] }
  const same = { ...desired, include: [...desired.include].reverse(), id: 'p1' }
  assert.equal(diffPolicy(same, desired).changed, false)
  const drift = { ...desired, include: [{ email: { email: 'a@x.com' } }] }
  assert.equal(diffPolicy(drift, desired).changed, true)
  const wrongDecision = { ...desired, decision: 'bypass' }
  assert.equal(diffPolicy(wrongDecision, desired).changed, true)
})

test('renderEnvFile renders header and the two variables', () => {
  const text = renderEnvFile({ authDomain: 'guirui.cloudflareaccess.com', aud: ['a1', 'a2'] })
  const lines = text.trimEnd().split('\n')
  assert.ok(lines[0].startsWith('#'))
  assert.ok(lines.includes('CF_ACCESS_TEAM_DOMAIN=guirui.cloudflareaccess.com'))
  assert.ok(lines.includes('CF_ACCESS_AUD=a1,a2'))
  const empty = renderEnvFile({})
  assert.ok(empty.includes('CF_ACCESS_TEAM_DOMAIN=\n'))
  assert.ok(empty.includes('CF_ACCESS_AUD=\n'))
})

// ----------------------------------------------------------------- CLI runs

test('--help prints usage and exits 0 without network', async () => {
  const cf = makeFakeCf()
  const r = await runCli(['--help'], { cf, env: { CF_API_TOKEN: '' } })
  assert.equal(r.code, 0)
  assert.match(r.stdout, /Usage/)
  assert.equal(cf.requests.length, 0)
})

test('fails closed without CF_API_TOKEN', async () => {
  const cf = makeFakeCf()
  const r = await runCli([], { cf, env: { CF_API_TOKEN: '' } })
  assert.equal(r.code, 1)
  assert.match(r.stderr, /CF_API_TOKEN/)
  assert.equal(cf.requests.length, 0)
})

test('--apply without STAGING_ACCESS_EMAILS fails before any request', async () => {
  const cf = makeFakeCf()
  const r = await runCli(['--apply'], { cf })
  assert.equal(r.code, 1)
  assert.match(r.stderr, /STAGING_ACCESS_EMAILS/)
  assert.equal(cf.requests.length, 0)
})

test('dry run makes only GET requests and writes nothing', async () => {
  const cf = makeFakeCf()
  const r = await runCli([], { cf, env: { STAGING_ACCESS_EMAILS: EMAILS } })
  assert.equal(r.code, 0, r.stderr)
  assert.equal(cf.writes().length, 0)
  assert.ok(cf.requests.length > 0)
  assert.match(r.stdout, /create/i)
  assert.match(r.stdout, /Dry run/i)
  assert.match(r.stdout, /2 allowed email/i)
  assert.ok(!r.stdout.includes('alice@example.com'))
  assert.ok(!fs.existsSync(r.paths.tokenFile))
  assert.ok(!fs.existsSync(r.paths.envFile.replace('staging-access.env', 'zzz')))
  assert.ok(!fs.existsSync(r.paths.backupDir) || fs.readdirSync(r.paths.backupDir).length === 0)
})

test('dry run without emails reports they are required for apply', async () => {
  const r = await runCli([])
  assert.equal(r.code, 0, r.stderr)
  assert.match(r.stdout, /STAGING_ACCESS_EMAILS/)
  assert.match(r.stdout, /required for --apply/)
})

test('dry run lists other Access apps and the org session duration', async () => {
  const cf = makeFakeCf({ state: { apps: [{ id: 'x1', name: 'Other app', domain: 'other.example.com', type: 'self_hosted' }] } })
  const r = await runCli([], { cf })
  assert.match(r.stdout, /Other app/)
  assert.match(r.stdout, /other\.example\.com/)
  assert.match(r.stdout, /24h/)
})

test('apply creates idp, token, policies, app in order and writes files safely', async () => {
  const cf = makeFakeCf()
  const r = await runCli(['--apply'], { cf, env: { STAGING_ACCESS_EMAILS: EMAILS } })
  assert.equal(r.code, 0, r.stderr + r.stdout)

  const posts = cf.writes().map((w) => `${w.method} ${w.path.replace('/accounts/acc1/access/', '')}`)
  assert.deepEqual(posts, [
    'POST identity_providers',
    'POST service_tokens',
    'POST policies',
    'POST policies',
    'POST apps',
  ])

  const idpBody = cf.writes()[0].body
  assert.equal(idpBody.type, 'onetimepin')
  const tokenBody = cf.writes()[1].body
  assert.equal(tokenBody.name, SERVICE_TOKEN_NAME)
  assert.equal(tokenBody.duration, '8760h')
  const [people, ci] = [cf.writes()[2].body, cf.writes()[3].body]
  assert.equal(people.name, PEOPLE_POLICY_NAME)
  assert.equal(people.decision, 'allow')
  assert.deepEqual(people.include.map((i) => i.email.email), ['alice@example.com', 'bob@example.com'])
  assert.equal(ci.name, CI_POLICY_NAME)
  assert.equal(ci.decision, 'non_identity')
  assert.equal(ci.include[0].service_token.token_id, cf.db.tokens[0].id)
  const app = cf.writes()[4].body
  assert.deepEqual(app.allowed_idps, [cf.db.idps[0].id])
  assert.deepEqual(app.policies, [{ id: cf.db.policies[0].id, precedence: 1 }, { id: cf.db.policies[1].id, precedence: 2 }])

  // every request carried the bearer token
  assert.ok(cf.requests.every((q) => JSON.stringify(q.headers).includes(API_TOKEN)))

  // token file
  assert.equal(mode(r.paths.tokenFile), 0o600)
  const tokenText = fs.readFileSync(r.paths.tokenFile, 'utf8')
  assert.match(tokenText, /^CF_ACCESS_CLIENT_ID='cid-\d+\.access'$/m)
  assert.ok(tokenText.includes(`CF_ACCESS_CLIENT_SECRET='${SECRET}'`))

  // env file
  const envText = fs.readFileSync(r.paths.envFile, 'utf8')
  assert.ok(envText.includes('CF_ACCESS_TEAM_DOMAIN=guirui.cloudflareaccess.com\n'))
  assert.ok(envText.includes(`CF_ACCESS_AUD=${cf.db.apps[0].aud}\n`))
  assert.ok(!envText.includes(SECRET))

  // backup: exists, mode 600, no secret, no api token
  const backups = fs.readdirSync(r.paths.backupDir)
  assert.equal(backups.length, 1)
  assert.match(backups[0], /^guirui-access-\d{8}T\d{6}Z\.json$/)
  const backupFile = path.join(r.paths.backupDir, backups[0])
  assert.equal(mode(backupFile), 0o600)
  const backupText = fs.readFileSync(backupFile, 'utf8')
  assert.ok(!backupText.includes(SECRET))
  assert.ok(!backupText.includes(API_TOKEN))
  JSON.parse(backupText)

  // nothing sensitive in output
  for (const out of [r.stdout, r.stderr]) {
    assert.ok(!out.includes(SECRET))
    assert.ok(!out.includes(API_TOKEN))
  }
  assert.ok(r.stdout.includes(r.paths.tokenFile))
})

test('second apply is idempotent: no writes, token file untouched', async () => {
  const cf = makeFakeCf()
  const first = await runCli(['--apply'], { cf, env: { STAGING_ACCESS_EMAILS: EMAILS } })
  assert.equal(first.code, 0)
  const before = fs.readFileSync(first.paths.tokenFile, 'utf8')
  cf.requests.length = 0
  const second = await runCli(['--apply'], { cf, env: { STAGING_ACCESS_EMAILS: EMAILS }, tmp: first.dir })
  assert.equal(second.code, 0, second.stderr + second.stdout)
  assert.equal(cf.writes().length, 0)
  assert.equal(fs.readFileSync(first.paths.tokenFile, 'utf8'), before)
  assert.match(second.stdout, /unchanged/i)
})

test('apply updates drifted people policy and app (PUT)', async () => {
  const cf = makeFakeCf()
  const first = await runCli(['--apply'], { cf, env: { STAGING_ACCESS_EMAILS: EMAILS } })
  assert.equal(first.code, 0)
  cf.db.apps[0].session_duration = '24h'
  cf.requests.length = 0
  const r = await runCli(['--apply'], { cf, env: { STAGING_ACCESS_EMAILS: `${EMAILS},carol@example.com` }, tmp: first.dir })
  assert.equal(r.code, 0, r.stderr)
  const methods = cf.writes().map((w) => `${w.method} ${w.path.split('/').slice(4, 5)}`)
  assert.deepEqual(methods, ['PUT policies', 'PUT apps'])
  assert.equal(cf.db.apps[0].session_duration, '720h')
})

test('creating a token refuses to overwrite an existing token file, before any write', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'staging-access-pre-'))
  fs.mkdirSync(path.join(tmp, 'home'), { recursive: true })
  fs.writeFileSync(path.join(tmp, 'home', '.guirui-staging-access-token'), 'precious\n', { mode: 0o600 })
  const cf = makeFakeCf()
  const r = await runCli(['--apply'], { cf, env: { STAGING_ACCESS_EMAILS: EMAILS }, tmp })
  assert.equal(r.code, 1)
  assert.match(r.stderr, /already exists/i)
  assert.equal(cf.writes().length, 0)
  assert.equal(fs.readFileSync(r.paths.tokenFile, 'utf8'), 'precious\n')
})

test('--rotate-service-token creates a new token, keeps the old one, repoints the CI policy', async () => {
  const cf = makeFakeCf()
  const first = await runCli(['--apply'], { cf, env: { STAGING_ACCESS_EMAILS: EMAILS } })
  assert.equal(first.code, 0)
  const oldId = cf.db.tokens[0].id
  cf.requests.length = 0
  const r = await runCli(['--apply', '--rotate-service-token'], { cf, env: { STAGING_ACCESS_EMAILS: EMAILS }, tmp: first.dir })
  assert.equal(r.code, 0, r.stderr)
  assert.equal(cf.db.tokens.length, 2)
  assert.ok(r.stdout.includes(oldId))
  assert.match(r.stdout, /revoke/i)
  assert.ok(!cf.writes().some((w) => w.method === 'DELETE'))
  const ci = cf.db.policies.find((p) => p.name === CI_POLICY_NAME)
  assert.equal(ci.include[0].service_token.token_id, cf.db.tokens[1].id)
  assert.equal(mode(r.paths.tokenFile), 0o600)
  assert.ok(fs.readFileSync(r.paths.tokenFile, 'utf8').includes(`'${SECRET}'`))
  for (const out of [r.stdout, r.stderr]) assert.ok(!out.includes(SECRET))
})

test('403 on the zone read fails closed with the permissions message', async () => {
  const cf = makeFakeCf({ forbidZone: true })
  const r = await runCli(['--apply'], { cf, env: { STAGING_ACCESS_EMAILS: EMAILS } })
  assert.equal(r.code, 1)
  assert.match(r.stderr, /403/)
  assert.match(r.stderr, /Access: Apps and Policies/)
  assert.match(r.stderr, /Access: Service Tokens/)
  assert.match(r.stderr, /Organizations, Identity Providers, and Groups/)
  assert.match(r.stderr, /Zone Read/)
  assert.equal(cf.writes().length, 0)
})

test('missing Access organization fails with dashboard instructions and creates nothing', async () => {
  const cf = makeFakeCf({ org: null })
  const r = await runCli(['--apply'], { cf, env: { STAGING_ACCESS_EMAILS: EMAILS } })
  assert.equal(r.code, 1)
  assert.match(r.stderr, /Zero Trust/)
  assert.match(r.stderr, /team name/i)
  assert.equal(cf.writes().length, 0)
})

test('--org-session-duration PUTs the organization preserving other fields', async () => {
  const cf = makeFakeCf()
  const r = await runCli(['--apply', '--org-session-duration', '720h'], { cf, env: { STAGING_ACCESS_EMAILS: EMAILS } })
  assert.equal(r.code, 0, r.stderr)
  const put = cf.writes().find((w) => w.method === 'PUT' && w.path.endsWith('/organizations'))
  assert.ok(put)
  assert.equal(put.body.session_duration, '720h')
  assert.equal(put.body.auth_domain, 'guirui.cloudflareaccess.com')
  assert.equal(put.body.name, 'guirui')
  assert.deepEqual(put.body.login_design, {})
})

test('buildOrgUpdate keeps writable settings and drops read-only and null fields', () => {
  const org = {
    auth_domain: 'team.cloudflareaccess.com',
    name: 'team',
    created_at: '2025-11-23T21:32:24Z',
    updated_at: '2026-11-28T09:09:04Z',
    login_design: {},
    is_ui_read_only: false,
    has_migrated_private_apps: true,
    allow_authenticate_via_warp: false,
    strict_service_token_auth: true,
    service_token_inactivity: { enabled: false, inactivity_threshold_days: null, action: null },
    trusted_accounts: [],
    deny_unmatched_requests: false,
    deny_unmatched_requests_exempted_zone_names: [],
    ui_read_only_toggle_reason: null,
  }
  assert.deepEqual(buildOrgUpdate(org, '720h'), {
    name: 'team',
    auth_domain: 'team.cloudflareaccess.com',
    login_design: {},
    is_ui_read_only: false,
    allow_authenticate_via_warp: false,
    deny_unmatched_requests: false,
    deny_unmatched_requests_exempted_zone_names: [],
    session_duration: '720h',
  })
})

test('a rejected org update still creates everything else and exits 2', async () => {
  const cf = makeFakeCf()
  const realFetch = cf.fetch
  cf.fetch = async (url, init = {}) => {
    if ((init.method ?? 'GET') === 'PUT' && String(url).endsWith('/organizations')) {
      return new Response(JSON.stringify({ success: false, errors: [{ code: 12062, message: 'access.api.error.invalid_org_config' }], result: null }), { status: 400, headers: { 'content-type': 'application/json' } })
    }
    return realFetch(url, init)
  }
  const r = await runCli(['--apply', '--org-session-duration', '720h'], { cf, env: { STAGING_ACCESS_EMAILS: EMAILS } })
  assert.equal(r.code, 2, r.stderr)
  assert.match(r.stderr, /org session duration not changed/)
  assert.match(r.stderr, /Global session timeout/)
  assert.ok(cf.db.apps.some((a) => a.name === APP_NAME))
  assert.ok(fs.existsSync(r.paths.tokenFile))
  assert.match(fs.readFileSync(r.paths.envFile, 'utf8'), /CF_ACCESS_AUD=aud-tag-/)
})

test('org session duration is not touched without the flag', async () => {
  const cf = makeFakeCf()
  await runCli(['--apply'], { cf, env: { STAGING_ACCESS_EMAILS: EMAILS } })
  assert.ok(!cf.writes().some((w) => w.path.endsWith('/organizations')))
})

test('invalid --org-session-duration is rejected before any request', async () => {
  const cf = makeFakeCf()
  const r = await runCli(['--org-session-duration', 'soon'], { cf })
  assert.equal(r.code, 1)
  assert.equal(cf.requests.length, 0)
})

test('unknown flag exits 1', async () => {
  const r = await runCli(['--nope'])
  assert.equal(r.code, 1)
  assert.match(r.stderr, /unknown argument/i)
})
