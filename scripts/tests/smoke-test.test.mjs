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

const backend = (onProducts) =>
  listen((req, res) => {
    if (req.url === "/health") return json(res, {})
    if (req.url.startsWith("/store/regions")) {
      return json(res, {
        regions: [{ id: "reg_us", countries: [{ iso_2: "us" }, { iso_2: "ca" }] }],
      })
    }
    if (onProducts) return onProducts(req, res)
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
    res.end("<html>Guirui Matcha /images/brand/guirui-wordmark.svg</html>")
  })
}

const wholesale = ({ expectedAuth } = {}) =>
  listen((req, res) => {
    if (expectedAuth && req.headers.authorization !== expectedAuth) {
      res.writeHead(401, { "www-authenticate": 'Basic realm="staging"' })
      return res.end("unauthorized")
    }
    res.writeHead(200, { "content-type": "text/html" })
    if (req.url === "/us/apply") {
      return res.end("<html>Apply for a wholesale account</html>")
    }
    return res.end("<html>Guirui Matcha Wholesale</html>")
  })

const runSmoke = (backendServer, storefrontServer, env = {}) =>
  new Promise((resolve) => {
    const url = (s) => `http://127.0.0.1:${s.address().port}`
    const child = spawn(process.execPath, [SCRIPT], {
      env: {
        ...process.env,
        BACKEND_URL: url(backendServer),
        STOREFRONT_URL: url(storefrontServer),
        PUBLISHABLE_KEY: "pk_test",
        WHOLESALE_URL: "",
        WHOLESALE_PUBLISHABLE_KEY: "",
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

test("passes the wholesale checks when no anonymous variant carries a price list price", async () => {
  const seenKeys = []
  let sawBackendAuth = false
  const expectedAuth = `Basic ${Buffer.from("user:pass").toString("base64")}`
  const b = await backend((req, res) => {
    seenKeys.push(req.headers["x-publishable-api-key"])
    if (req.headers.authorization) sawBackendAuth = true
    if (req.headers["x-publishable-api-key"] === "pk_wholesale") {
      return json(res, {
        products: [
          {
            handle: "x",
            variants: [{ id: "var_1", calculated_price: { calculated_amount: 100 } }],
          },
        ],
      })
    }
    return json(res, { products: [{ handle: "x", variants: [] }] })
  })
  const s = await storefront(0)
  const w = await wholesale({ expectedAuth })
  try {
    const { code, output } = await runSmoke(b, s, {
      WHOLESALE_URL: `http://127.0.0.1:${w.address().port}`,
      WHOLESALE_PUBLISHABLE_KEY: "pk_wholesale",
      BASIC_AUTH_USER: "user",
      BASIC_AUTH_PASSWORD: "pass",
    })
    assert.equal(code, 0, output)
    assert.equal(sawBackendAuth, false)
    assert.ok(seenKeys.includes("pk_wholesale"))
    assert.match(output, /ok .*price list/)
    assert.match(output, /\/us renders \(200\)/)
    assert.match(output, /\/us\/apply renders \(200\)/)
  } finally {
    b.close()
    s.close()
    w.close()
  }
})

test("fails when an anonymous wholesale product read exposes a price list price", async () => {
  const b = await backend((req, res) => {
    if (req.headers["x-publishable-api-key"] === "pk_wholesale") {
      return json(res, {
        products: [
          {
            handle: "x",
            variants: [
              {
                id: "var_1",
                calculated_price: { price_list_id: "plist_1", calculated_amount: 73 },
              },
            ],
          },
        ],
      })
    }
    return json(res, { products: [{ handle: "x", variants: [] }] })
  })
  const s = await storefront(0)
  const w = await wholesale()
  try {
    const { code, output } = await runSmoke(b, s, {
      WHOLESALE_URL: `http://127.0.0.1:${w.address().port}`,
      WHOLESALE_PUBLISHABLE_KEY: "pk_wholesale",
    })
    assert.equal(code, 1, output)
    assert.match(output, /FAIL .*price list/)
  } finally {
    b.close()
    s.close()
    w.close()
  }
})

test("skips the wholesale section when WHOLESALE_URL is unset", async () => {
  const [b, s] = [await backend(), await storefront(0)]
  try {
    const { code, output } = await runSmoke(b, s, {
      WHOLESALE_PUBLISHABLE_KEY: "pk_wholesale",
    })
    assert.equal(code, 0, output)
    assert.doesNotMatch(output, /price list/)
    assert.doesNotMatch(output, /\/us\/apply/)
  } finally {
    b.close()
    s.close()
  }
})
