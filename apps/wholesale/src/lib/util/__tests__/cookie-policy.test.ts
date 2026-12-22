import assert from "node:assert/strict"
import { test } from "node:test"
import { NextResponse } from "next/server.js"
import { serverCookieOptions, setCacheCookie } from "../cookie-policy.ts"
import { WHOLESALE_CACHE_ID_COOKIE } from "../cookie-names.ts"

test("pages, rewrites and redirects set a protected cache cookie in production", () => {
  const env = { ...process.env }
  try {
    Object.assign(process.env, { NODE_ENV: "production" })
    for (const response of [
      NextResponse.next(),
      NextResponse.rewrite("https://example.com/us"),
      NextResponse.redirect("https://example.com/us/account", 307),
    ]) {
      setCacheCookie(response, "abc")
      assert.equal(response.cookies.get(WHOLESALE_CACHE_ID_COOKIE)?.value, "abc")
      const header = response.headers.get("set-cookie") ?? ""
      for (const flag of ["HttpOnly", "Secure", "SameSite=lax", "Path=/", "Max-Age=86400"]) {
        assert.ok(header.includes(flag), flag)
      }
    }
    for (const lifetime of ["session", "account", "cartLink", "clear"] as const) {
      const options = serverCookieOptions(lifetime)
      assert.equal(options.secure, true)
      assert.equal(options.httpOnly, true)
      assert.equal(options.sameSite, "lax")
    }
    assert.equal(serverCookieOptions("clear").maxAge, 0)
    assert.equal(serverCookieOptions("account").maxAge, 604800)
    Object.assign(process.env, { NODE_ENV: "development" })
    assert.equal(serverCookieOptions("cache").secure, false)
  } finally {
    process.env = env
  }
})
