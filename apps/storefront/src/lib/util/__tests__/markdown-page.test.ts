import assert from "node:assert/strict"
import { createServer, type IncomingHttpHeaders, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { test } from "node:test"
import { renderMarkdownPage, requestedPagePath } from "../markdown-page.ts"

type Seen = { url: string; headers: IncomingHttpHeaders }
type Reply = {
  status?: number
  headers?: Record<string, string>
  body?: string
}

const PAGE =
  "<html><body><main><h1>Matcha</h1><p>Stone-milled</p></main></body></html>"

let port = ""
let otherPort = ""
let seen: Seen[] = []
let seenElsewhere: Seen[] = []
let replies: Record<string, Reply> = {}

const listen = (server: Server) =>
  new Promise<string>((resolve) => {
    server.listen(0, "127.0.0.1", () =>
      resolve(String((server.address() as AddressInfo).port)),
    )
  })

const createSite = () =>
  createServer((req, res) => {
    seen.push({ url: req.url ?? "", headers: req.headers })
    const reply = replies[req.url ?? ""] ?? {}
    res.writeHead(reply.status ?? 200, {
      "content-type": "text/html; charset=utf-8",
      ...reply.headers,
    })
    res.end(reply.body ?? PAGE)
  })

const createElsewhere = () =>
  createServer((req, res) => {
    seenElsewhere.push({ url: req.url ?? "", headers: req.headers })
    res.writeHead(200, { "content-type": "text/html" })
    res.end(PAGE)
  })

/** A test with a fresh site and a second listener standing in for another host. */
const siteTest = (name: string, run: () => Promise<void>) =>
  test(name, async () => {
    const site: Server = createSite()
    const elsewhere: Server = createElsewhere()
    seen = []
    seenElsewhere = []
    replies = {}
    port = await listen(site)
    otherPort = await listen(elsewhere)

    try {
      await run()
    } finally {
      site.close()
      elsewhere.close()
    }
  })

const get = (path: string) =>
  renderMarkdownPage({ path, host: "shop.example", port })

async function assertFixedText(response: Response, status: number) {
  assert.equal(response.status, status)
  assert.equal(
    response.headers.get("content-type"),
    "text/plain; charset=utf-8",
  )
  assert.equal(response.headers.get("cache-control"), "no-store")
  assert.equal(response.headers.get("x-content-type-options"), "nosniff")
  assert.doesNotMatch(await response.text(), /upstream-detail/)
}

siteTest("converts a page to Markdown with the expected headers", async () => {
  replies["/us?q=a%20b"] = { headers: { "cache-control": "s-maxage=60" } }
  const response = await get("/us?q=a%20b")
  const body = await response.text()

  assert.equal(response.status, 200)
  assert.equal(body, "# Matcha\n\nStone-milled")
  assert.equal(
    response.headers.get("content-type"),
    "text/markdown; charset=utf-8",
  )
  assert.equal(response.headers.get("vary"), "Accept")
  assert.equal(
    response.headers.get("x-markdown-tokens"),
    String(Math.ceil(body.length / 4)),
  )
  assert.equal(response.headers.get("cache-control"), "s-maxage=60")
  assert.equal(response.headers.get("x-content-type-options"), "nosniff")
  assert.equal(seen[0]?.url, "/us?q=a%20b")
})

siteTest("sends only the page request headers upstream", async () => {
  const input = {
    path: "/us",
    host: "shop.example",
    port,
    cookie: "session=example",
    authorization: "Bearer example",
  }
  await renderMarkdownPage(input)

  const headers = seen[0]?.headers ?? {}
  assert.equal(headers.cookie, undefined)
  assert.equal(headers.authorization, undefined)
  assert.equal(headers.accept, "text/html,application/xhtml+xml")
  assert.equal(headers["x-markdown-bypass"], "1")
})

siteTest("returns 404 for paths that are not local pages", async () => {
  const away = `127.0.0.1:${otherPort}`
  const paths = [
    "",
    "us",
    `//${away}/us`,
    `/\\${away}/us`,
    `\\\\${away}/us`,
    "/us\\..\\api",
    `/\t/${away}/us`,
    `/\n/${away}/us`,
    "/us\x00",
    "/us\x7f",
    `http://${away}/us`,
    `%2F%2F${away}/us`,
  ]

  for (const path of paths) {
    await assertFixedText(await get(path), 404)
  }
  assert.equal(seen.length, 0)
  assert.equal(seenElsewhere.length, 0)
})

siteTest("keeps encoded and unusual local paths on this site", async () => {
  const away = `127.0.0.1:${otherPort}`
  for (const path of [
    `/%2F%2F${away}/us`,
    `/%5C${away}/us`,
    `/@${away}/us`,
    `/us/..//${away}/us`,
  ]) {
    await get(path)
  }
  assert.equal(seenElsewhere.length, 0)
})

siteTest("checks page eligibility on the normalised path", async () => {
  for (const path of [
    "/api/markdown",
    "/us/../api/x",
    "/us/%2e%2e/api/x",
    "/us/./../_next/data",
    "/us/../ingest/e",
    "/robots.txt",
  ]) {
    await assertFixedText(await get(path), 404)
  }
  assert.equal(seen.length, 0)
})

siteTest("uses the port only as a port number", async () => {
  await renderMarkdownPage({
    path: "/us",
    host: null,
    port: `${port}@127.0.0.1:${otherPort}`,
  })

  assert.equal(seenElsewhere.length, 0)
})

siteTest(
  "answers a local redirect with a local Location and does not follow it",
  async () => {
    const locations = [
      "/us/account?next=%2Fus",
      `http://127.0.0.1:${port}/us/account?next=%2Fus`,
      `http://localhost:${port}/us/account?next=%2Fus`,
      "https://shop.example/us/account?next=%2Fus#top",
    ]

    for (const location of locations) {
      seen = []
      replies["/us/store"] = { status: 307, headers: { location } }
      const response = await get("/us/store")

      assert.equal(response.status, 307, location)
      assert.equal(response.headers.get("location"), "/us/account?next=%2Fus")
      assert.equal(response.headers.get("x-content-type-options"), "nosniff")
      assert.deepEqual(
        seen.map((request) => request.url),
        ["/us/store"],
      )
    }
  },
)

siteTest(
  "returns 502 for a redirect that does not stay on this site",
  async () => {
    const away = `127.0.0.1:${otherPort}`
    const locations = [
      `http://${away}/us`,
      `//${away}/us`,
      "https://other.example/us",
      "https://shop.example//other.example/us",
      "ftp://shop.example/us",
    ]

    for (const location of locations) {
      replies["/us"] = { status: 302, headers: { location } }
      const response = await get("/us")

      assert.equal(response.headers.get("location"), null, location)
      await assertFixedText(response, 502)
    }
    assert.equal(seenElsewhere.length, 0)
  },
)

siteTest(
  "replaces upstream error pages and other content with a short message",
  async () => {
    const cases: [Reply, number][] = [
      [{ status: 404, body: "<h1>upstream-detail</h1>" }, 404],
      [{ status: 500, body: "<h1>upstream-detail</h1>" }, 500],
      [
        {
          status: 403,
          headers: { "content-type": "application/json" },
          body: '{"message":"upstream-detail"}',
        },
        403,
      ],
      [
        {
          headers: { "content-type": "application/json" },
          body: '{"message":"upstream-detail"}',
        },
        404,
      ],
    ]

    for (const [reply, status] of cases) {
      replies["/us"] = reply
      await assertFixedText(await get("/us"), status)
    }
  },
)

siteTest("returns 502 when the page cannot be fetched", async () => {
  const closed = createServer()
  const closedPort = await listen(closed)
  await new Promise((resolve) => closed.close(resolve))

  await assertFixedText(
    await renderMarkdownPage({ path: "/us", host: null, port: closedPort }),
    502,
  )
})

siteTest(
  "answers when another reader holds a copy of the upstream body",
  async () => {
    const originalFetch = globalThis.fetch
    const copies: Response[] = []
    globalThis.fetch = async (...args) => {
      const response = await originalFetch(...args)
      copies.push(response.clone())
      return response
    }

    try {
      replies["/us/missing"] = { status: 404 }
      replies["/us/old"] = { status: 307, headers: { location: "/us" } }
      for (const [path, status] of [
        ["/us/missing", 404],
        ["/us/old", 307],
      ] as const) {
        const answer = await Promise.race([
          get(path),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 1000)),
        ])
        assert.equal(answer?.status, status, path)
      }
    } finally {
      globalThis.fetch = originalFetch
      await Promise.all(copies.map((copy) => copy.text()))
    }
  },
)

test("reads the page from the query, or from a rewritten request's own URL", () => {
  const cases = [
    [
      "https://shop.example/api/markdown?path=%2Fus%2Fjournal%3Fpage%3D2",
      "/us/journal?page=2",
    ],
    ["https://shop.example/api/markdown", "/"],
    ["https://shop.example/us/journal?page=2", "/us/journal?page=2"],
    ["https://shop.example/us?path=/ca", "/us?path=/ca"],
  ]

  for (const [url, path] of cases) {
    assert.equal(requestedPagePath(new URL(url)), path)
  }
})
