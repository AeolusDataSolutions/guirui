import assert from "node:assert/strict"
import { test } from "node:test"
import {
  canSeeCatalog,
  catalogRedirect,
  inCountry,
  isCatalogPath,
  isProductPath,
  safeReturnPath,
  signInPath,
} from "../catalog-access.ts"

test("recognises catalog pages only", () => {
  for (const path of [
    "/us/store",
    "/ca/products/mist-matcha-1kg",
    "/us/categories/matcha",
    "/us/collections/the-ladder",
    "/us/STORE",
  ])
    assert.ok(isCatalogPath(path), path)

  for (const path of ["/us", "/us/apply", "/us/account", "/us/storefront", "/store"])
    assert.ok(!isCatalogPath(path), path)
})

test("recognises single product pages only", () => {
  for (const path of [
    "/us/products/mist-matcha-1kg",
    "/ca/products/ember-hojicha-1kg/",
    "/US/products/dew-matcha-1kg",
  ])
    assert.ok(isProductPath(path), path)

  for (const path of [
    "/us/products",
    "/us/products/",
    "/us/products/a/b",
    "/us/store",
    "/us/categories/matcha",
    "/us/collections/the-ladder",
    "/products/mist-matcha-1kg",
  ])
    assert.ok(!isProductPath(path), path)
})

test("only pending and approved accounts see the catalog", () => {
  assert.ok(canSeeCatalog("approved"))
  assert.ok(canSeeCatalog("pending"))
  for (const access of ["anonymous", "no_company", "rejected", "suspended"] as const)
    assert.ok(!canSeeCatalog(access), access)
})

test("sends each kind of visitor to the right page", () => {
  const go = (access: Parameters<typeof catalogRedirect>[0]) =>
    catalogRedirect(access, "us", "/us/store")

  assert.equal(go("approved"), null)
  assert.equal(go("pending"), null)
  assert.equal(go("anonymous"), "/us/account?next=%2Fus%2Fstore")
  assert.equal(go("no_company"), "/us/apply")
  assert.equal(go("rejected"), "/us/account")
  assert.equal(go("suspended"), "/us/account")
})

test("accepts catalog paths to return to", () => {
  for (const path of [
    "/us/store",
    "/ca/products/mist-matcha-1kg",
    "/us/categories/tea/matcha",
    "/us/store?sortBy=price_asc&page=2",
  ])
    assert.equal(safeReturnPath(path), path)
})

test("refuses anything that isn't a catalog page on this site", () => {
  for (const value of [
    "https://evil.example/us/store",
    "//evil.example/us/store",
    "/\\evil.example",
    "/us/store/../../account",
    "/us/store//evil.example",
    "/us/checkout",
    "/us/store#x",
    "/us/store?next=https://evil.example",
    "/us/store\n",
    "",
    undefined,
    ["/us/store"],
  ])
    assert.equal(safeReturnPath(value), null, String(value))
})

test("signs in without a return page when the path isn't safe", () => {
  assert.equal(signInPath("us", "//evil.example"), "/us/account")
})

test("moves a return page to the buyer's country", () => {
  assert.equal(inCountry("/us/products/x?page=2", "ca"), "/ca/products/x?page=2")
})
