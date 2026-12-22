import { allowedFields } from "../allowed-fields"

describe("allowedFields", () => {
  it("lists every default as a plain path", () => {
    expect(
      allowedFields(["name", "*employees", "cart.items.*", "cart.company.id"]),
    ).toEqual(["id", "name", "employees", "cart.items", "cart.company.id"])
  })

  it("adds the extra paths and lists each path once", () => {
    expect(
      allowedFields(["id", "*customer"], ["customer", "created_at"]),
    ).toEqual(["id", "customer", "created_at"])
  })

  it("does not add the parents of a nested path", () => {
    expect(allowedFields(["*customer.employee"])).toEqual([
      "id",
      "customer.employee",
    ])
  })

  it("leaves the given lists unchanged", () => {
    const defaults = ["*items"]
    const extras = ["created_at"]

    allowedFields(defaults, extras)

    expect(defaults).toEqual(["*items"])
    expect(extras).toEqual(["created_at"])
  })
})
