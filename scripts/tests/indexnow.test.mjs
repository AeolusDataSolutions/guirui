import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import test from "node:test"
import { notifyChanges, sites } from "../indexnow.mjs"

function sitemap(host, rows) {
  return `<urlset>${rows.map(([path, date]) => `
    <url>
      <loc>https://${host}${path}</loc>
      <xhtml:link rel="alternate" href="https://example.com" />
      ${date ? `<lastmod>${date}</lastmod>` : ""}
    </url>`).join("")}
  </urlset>`
}

for (const [host, key] of Object.entries(sites)) {
  const before = sitemap(host, [
    ["/us"], ["/ca", "2026-11-01"], ["/us/old"], ["/us/faq", "2026-12-01"],
  ])
  const after = sitemap(host, [
    ["/us"], ["/ca", "2026-12-20"], ["/us/new"], ["/us/faq", "2026-12-01T00:00:00Z"],
  ])
  test(`${host} verifies ownership and batches only new or revised URLs`, async () => {
    const app = host.startsWith("wholesale.") ? "wholesale" : "storefront"
    const proof = await readFile(`apps/${app}/public/${key}.txt`, "utf8")
    const calls = []
    const count = await notifyChanges(host, before, after, async (url, options) => {
      calls.push({ url, options })
      assert.equal(options.redirect, "error")
      return new Response(calls.length === 1 ? proof : "", { status: 200 })
    })
    assert.equal(count, 2)
    assert.deepEqual(calls.map(({ url }) => url), [
      `https://${host}/${key}.txt`, "https://api.indexnow.org/indexnow",
    ])
    assert.equal(calls[1].options.method, "POST")
    assert.deepEqual(JSON.parse(calls[1].options.body), {
      host, key, urlList: [`https://${host}/ca`, `https://${host}/us/new`],
    })
  })

  test(`${host} skips unchanged pages and rejects untrusted or missing data`, async () => {
    const never = () => assert.fail("Unexpected request")
    assert.equal(await notifyChanges(host, after, after, never), 0)
    await assert.rejects(notifyChanges(host, "", after, never), /Incomplete sitemap/)
    await assert.rejects(notifyChanges(host, "<urlset></urlset>", after, never), /Missing sitemap/)
    await assert.rejects(notifyChanges(host, before, sitemap("example.com", [["/us"]]), never), /Unexpected sitemap URL/)
    await assert.rejects(notifyChanges(host, before, after, async (_, options) => {
      assert.equal(options.method, undefined)
      return new Response("incorrect proof")
    }), /Ownership verification failed/)
  })
}

test("notifications are opt-in and run only after production smoke tests", async () => {
  const workflow = await readFile(".github/workflows/ci.yml", "utf8")
  const [earlierJobs, production] = workflow.split("  deploy-production:")
  assert.doesNotMatch(earlierJobs, /node scripts\/indexnow\.mjs/)
  assert.match(production, /github.ref == 'refs\/heads\/main'/)
  assert.match(production, /vars.INDEXNOW_ENABLED == 'true'[\s\S]*indexnow\.mjs snapshot[\s\S]*coolify-deploy\.sh[\s\S]*smoke-test\.mjs[\s\S]*if: success\(\) && vars.INDEXNOW_ENABLED == 'true'[\s\S]*indexnow\.mjs submit/)
})
