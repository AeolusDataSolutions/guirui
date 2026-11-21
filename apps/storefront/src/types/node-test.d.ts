// Minimal typings for the node:test runner. The installed @types/node (17)
// predates it. Only the surface used by the unit tests is declared.
declare module "node:test" {
  type TestFn = () => void | Promise<void>

  export function describe(name: string, fn: () => void): void
  export function it(name: string, fn: TestFn): void
  export function test(name: string, fn: TestFn): void
}
