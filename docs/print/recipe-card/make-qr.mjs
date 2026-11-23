// Writes qr-brew.svg. qrcode is only a transitive dependency of the repo,
// so it is loaded from the pnpm store by path rather than added to a package.json.
import { createRequire } from "node:module"
import { writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(here, "../../..")
const require = createRequire(import.meta.url)
const QRCode = require(
  resolve(repoRoot, "node_modules/.pnpm/qrcode@1.5.4/node_modules/qrcode")
)

const URL_TO_ENCODE = "https://guiruimatcha.com/us/brew"
const INK = "#111111"

const svg = await QRCode.toString(URL_TO_ENCODE, {
  type: "svg",
  errorCorrectionLevel: "M",
  margin: 1,
  color: { dark: INK, light: "#0000" },
})

writeFileSync(resolve(here, "qr-brew.svg"), svg)
console.log("wrote qr-brew.svg for", URL_TO_ENCODE)
