import assert from "node:assert/strict"
import { test } from "node:test"
import { preparePagePolicy } from "../../../../page-policy.js"

test("page policy replaces incoming values and uses a fresh script nonce", () => {
  process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL = "https://api.example.com/path"
  const headers = new Headers({ "Content-Security-Policy": "default-src *" })
  const first = preparePagePolicy(headers)
  assert.equal(headers.get("Content-Security-Policy"), first)
  const script = first.split("; ").find((part) => part.startsWith("script-src "))
  assert.ok(script)
  assert.match(script, /'nonce-[A-Za-z0-9+/=]+'/)
  assert.doesNotMatch(script, /unsafe-inline|unsafe-eval/)
  assert.match(script, /https:\/\/js\.stripe\.com/)
  assert.match(first, /connect-src 'self' https:\/\/api\.example\.com /)
  assert.match(first, /frame-ancestors 'none'/)
  assert.notEqual(preparePagePolicy(headers), first)
})
