import { readdirSync, readFileSync } from "fs"
import path from "path"

const SRC_DIR = path.resolve(__dirname, "../../..")
const HOOK_CALL = /\b(\w+)\.hooks\.(\w+)\(/g

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      return entry.name === "__tests__" ? [] : sourceFiles(full)
    }
    return entry.name.endsWith(".ts") ? [full] : []
  })
}

// Workflows throw "Cannot define multiple hook handlers" when a hook is
// registered twice, so every workflow.hook pair may appear in one file only.
function collectHookRegistrations() {
  const seen = new Map<string, string>()
  const duplicates: string[] = []
  for (const file of sourceFiles(SRC_DIR)) {
    for (const [, workflow, hook] of readFileSync(file, "utf8").matchAll(HOOK_CALL)) {
      const key = `${workflow}.${hook}`
      const relative = path.relative(SRC_DIR, file)
      if (seen.has(key)) {
        duplicates.push(`${key}: ${seen.get(key)} and ${relative}`)
      }
      seen.set(key, relative)
    }
  }
  return { seen, duplicates }
}

describe("workflow hook registry", () => {
  it("registers each workflow hook at most once", () => {
    expect(collectHookRegistrations().duplicates).toEqual([])
  })

  it("registers the cart validate hooks the wholesale rules extend", () => {
    expect([...collectHookRegistrations().seen.keys()]).toEqual(
      expect.arrayContaining([
        "addToCartWorkflow.validate",
        "updateCartWorkflow.validate",
        "completeCartWorkflow.validate",
        "updateLineItemInCartWorkflow.validate",
      ])
    )
  })
})
