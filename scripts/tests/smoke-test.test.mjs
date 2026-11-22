// Run with: node --test scripts/tests/smoke-test.test.mjs
// Checks that the smoke test rides out a storefront that is still warming up
// after a deploy (503s) but still fails when the storefront never recovers.
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import http from "node:http"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

const SCRIPT = fileURLToPath(new URL("../smoke-test.mjs", import.meta.url))

const listen = (handler) =>
  new Promise((resolve) => {
    const server = http.createServer(handler)
    server.listen(0, "127.0.0.1", () => resolve(server))
  })

const json = (res, body) => {
  res.writeHead(200, { "content-type": "application/json" })
  res.end(JSON.stringify(body))
}

const backend = () =>
  listen((req, res) => {
    if (req.url === "/health") return json(res, {})
    if (req.url.startsWith("/store/regions")) {
      return json(res, {
        regions: [{ id: "reg_us", countries: [{ iso_2: "us" }, { iso_2: "ca" }] }],
      })
    }
    return json(res, { products: [{ handle: "x", variants: [] }] })
  })

// Storefront that answers 503 for the first `warmupRequests` requests.
const storefront = (warmupRequests) => {
  let seen = 0
  return listen((req, res) => {
    seen++
    if (seen <= warmupRequests) {
      res.writeHead(503)
      return res.end("warming up")
    }
    res.writeHead(200, { "content-type": "text/html" })
    res.end("<html>GUIRUI</html>")
  })
}

const runSmoke = (backendServer, storefrontServer, env = {}) =>
  new Promise((resolve) => {
    const url = (s) => `http://127.0.0.1:${s.address().port}`
    const child = spawn(process.execPath, [SCRIPT], {
      env: {
        ...process.env,
        BACKEND_URL: url(backendServer),
        STOREFRONT_URL: url(storefrontServer),
        PUBLISHABLE_KEY: "pk_test",
        SMOKE_MODE: "readonly",
        STOREFRONT_RETRY_MS: "50",
        ...env,
      },
    })
    let output = ""
    child.stdout.on("data", (d) => (output += d))
    child.stderr.on("data", (d) => (output += d))
    child.on("close", (code) => resolve({ code, output }))
  })

test("passes once a warming-up storefront starts answering", async () => {
  const [b, s] = [await backend(), await storefront(3)]
  try {
    const { code, output } = await runSmoke(b, s)
    assert.equal(code, 0, output)
    assert.match(output, /\/us renders \(200\)/)
  } finally {
    b.close()
    s.close()
  }
})

test("fails when the storefront never recovers", async () => {
  const [b, s] = [await backend(), await storefront(Infinity)]
  try {
    const { code, output } = await runSmoke(b, s, { WAIT_SECONDS: "1" })
    assert.equal(code, 1, output)
    assert.match(output, /FAIL .*\/us renders \(503\)/)
  } finally {
    b.close()
    s.close()
  }
})
