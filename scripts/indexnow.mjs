import { readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { pathToFileURL } from "node:url"

// Public ownership proofs served by the corresponding Next.js public directories.
export const sites = {
  "guiruimatcha.com": "b4071ef22d714e61a764d45ab9935c79",
  "wholesale.guiruimatcha.com": "e1d7ab678cb445aba9c2adcb8324114b",
}

// Both Next.js sitemaps use <url> records with one canonical <loc> and
// optional editorial/product <lastmod>. Ignore alternate-language links.
export function parseSitemap(host, xml) {
  const pages = new Map()
  if (!xml.trimEnd().endsWith("</urlset>")) throw new Error("Incomplete sitemap")
  for (const [, row] of xml.matchAll(/<url>([\s\S]*?)<\/url>/g)) {
    const location = row.match(/<loc>([^<]+)<\/loc>/)?.[1]
    const url = new URL(location)
    if (
      url.origin !== `https://${host}` || url.href !== location ||
      url.username || url.password || url.search || url.hash ||
      !/^\/[a-z]{2}(?:\/|$)/.test(url.pathname) || pages.has(location)
    ) throw new Error("Unexpected sitemap URL")
    const modified = row.match(/<lastmod>([^<]+)<\/lastmod>/)?.[1]
    const revision = modified ? Date.parse(modified) : null
    if (Number.isNaN(revision)) throw new Error("Invalid sitemap revision")
    pages.set(location, revision)
  }
  if (!pages.size || pages.size !== xml.split("<url>").length - 1) {
    throw new Error("Missing sitemap records")
  }
  return pages
}

async function request(fetcher, url, options) {
  const response = await fetcher(url, {
    ...options, redirect: "error", signal: AbortSignal.timeout(15000),
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.text()
}

export async function notifyChanges(host, before, after, fetcher) {
  const key = sites[host]
  if (!Object.hasOwn(sites, host)) throw new Error("Unexpected host")
  const previous = parseSitemap(host, before)
  const urlList = []
  for (const [url, revision] of parseSitemap(host, after)) {
    if (!previous.has(url) || (revision !== null && revision !== previous.get(url))) {
      urlList.push(url)
    }
  }
  if (!urlList.length) return 0
  const proof = await request(fetcher, `https://${host}/${key}.txt`)
  if (proof.trim() !== key) throw new Error("Ownership verification failed")
  await request(fetcher, "https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host, key, urlList }),
  })
  return urlList.length
}

async function run(mode, env) {
  if (
    env.INDEXNOW_ENABLED !== "true" || env.GITHUB_REF !== "refs/heads/main" ||
    env.GITHUB_EVENT_NAME !== "push" || !env.RUNNER_TEMP
  ) return
  for (const host of Object.keys(sites)) {
    try {
      const path = join(env.RUNNER_TEMP, `indexnow-${host}-${env.GITHUB_RUN_ID}-${env.GITHUB_RUN_ATTEMPT}.xml`)
      const xml = await request(fetch, `https://${host}/sitemap.xml`, { cache: "no-store" })
      if (mode === "snapshot") {
        parseSitemap(host, xml)
        await writeFile(path, xml, { flag: "wx" })
      } else if (mode === "submit") {
        const count = await notifyChanges(host, await readFile(path, "utf8"), xml, fetch)
        console.log(`${host}: ${count} changed URLs submitted`)
      }
    } catch (error) {
      // A missing baseline must never turn into a blanket submission.
      console.warn(`::warning::IndexNow skipped for ${host} (${error.message})`)
    }
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  await run(process.argv[2], process.env)
}
