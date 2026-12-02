import { searchIds, SEARCH_CAP } from "../query-config"

const ids = (count: number) => Array.from({ length: count }, (_, index) => ({ id: `id_${index}` }))

const containerWith = (companies: number, customers: number) =>
  ({
    resolve: (name: string) =>
      name === "company"
        ? { listCompanies: jest.fn().mockResolvedValue(ids(companies)) }
        : { listCustomers: jest.fn().mockResolvedValue(ids(customers)) },
  }) as never

describe("searchIds", () => {
  it("returns every match up to the cap", async () => {
    const found = await searchIds(containerWith(SEARCH_CAP, 2), "cafe")
    expect(found.companyIds).toHaveLength(SEARCH_CAP)
    expect(found.customerIds).toHaveLength(2)
  })

  it.each([
    ["companies", SEARCH_CAP + 1, 0],
    ["customers", 0, SEARCH_CAP + 1],
  ])("refuses a search that names more %s than it can follow", async (_name, companies, customers) => {
    await expect(searchIds(containerWith(companies, customers), "a")).rejects.toThrow(/too many|narrow/i)
  })
})
