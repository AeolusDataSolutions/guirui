import { lockingNamespace } from "../locking-namespace"

describe("lockingNamespace", () => {
  it("prefixes locks with the database name", () => {
    expect(
      lockingNamespace({
        DATABASE_URL:
          "postgres://postgres:pw@dtc-postgres:5432/dtc_store_prod?sslmode=disable",
      })
    ).toBe("medusa_lock:dtc_store_prod:")
  })

  it("gives staging and production different prefixes", () => {
    const prod = lockingNamespace({
      DATABASE_URL: "postgres://u:p@dtc-postgres:5432/dtc_store_prod",
    })
    const staging = lockingNamespace({
      DATABASE_URL: "postgres://u:p@dtc-staging-postgres:5432/dtc_store_staging",
    })
    expect(prod).not.toBe(staging)
  })

  it("uses LOCKING_REDIS_NAMESPACE when set", () => {
    expect(
      lockingNamespace({
        LOCKING_REDIS_NAMESPACE: "guirui_staging_lock:",
        DATABASE_URL: "postgres://u:p@h:5432/dtc_store_prod",
      })
    ).toBe("guirui_staging_lock:")
  })

  it("adds a trailing colon to an override that lacks one", () => {
    expect(lockingNamespace({ LOCKING_REDIS_NAMESPACE: "guirui_prod" })).toBe(
      "guirui_prod:"
    )
  })

  it("falls back to the Medusa default without a database name", () => {
    expect(lockingNamespace({})).toBe("medusa_lock:")
    expect(lockingNamespace({ DATABASE_URL: "not a url" })).toBe(
      "medusa_lock:"
    )
    expect(
      lockingNamespace({ DATABASE_URL: "postgres://u:p@h:5432/" })
    ).toBe("medusa_lock:")
  })
})
