import assert from "node:assert/strict"
import { readFileSync, readdirSync } from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"
import { it } from "node:test"
import ts from "typescript"

it("offers only the two Stripe card providers", () => {
  const source = readFileSync(new URL("../../constants.tsx", import.meta.url), "utf8")
  // Node's test runner strips TypeScript types but does not transform JSX.
  const { outputText } = ts.transpileModule(source, {
    fileName: "constants.tsx",
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS },
  })
  const exports: { paymentInfoMap?: Record<string, unknown> } = {}
  new Function("require", "exports", outputText)(createRequire(import.meta.url), exports)

  assert.ok(exports.paymentInfoMap, "constants must export paymentInfoMap")
  assert.deepEqual(Object.keys(exports.paymentInfoMap), ["pp_stripe_stripe", "pp_stripe_stripe-ca"])
})

it("leaves no references to the removed providers in the app source", () => {
  const src = new URL("../../../", import.meta.url)
  // Escape the first character of each term so the scan can include this test.
  const removed = /\x61dyen|\x70aypal|\x69deal|\x62ancontact|\x43ardElement|\x63onfirmCardPayment|\x70p_system_default/i
  for (const file of readdirSync(src, { recursive: true, withFileTypes: true })) {
    if (file.isFile()) {
      const path = join(file.parentPath, file.name)
      const match = readFileSync(path, "utf8").match(removed)
      assert.equal(match?.[0], undefined, path)
    }
  }
})
