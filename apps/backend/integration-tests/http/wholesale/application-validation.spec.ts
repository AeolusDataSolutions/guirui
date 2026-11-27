import { existsSync, readdirSync } from "fs"
import { join } from "path"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { adminHeaders, createAdminUser } from "../../utils/admin"
import {
  applyForWholesale,
  buildWholesaleWorld,
  pdfCertificate,
  registerBuyer,
  registerIdentity,
  type WholesaleWorld,
} from "../../utils/wholesale-world"

jest.setTimeout(120 * 1000)

// Shares the 20 request auth-tier budget per spec file with application.spec.ts
// by splitting the cases across the two files.
const PRIVATE_DIR = join(process.cwd(), "private-uploads")
const STATIC_DIR = join(process.cwd(), "static")

const privateFiles = () =>
  existsSync(PRIVATE_DIR) ? readdirSync(PRIVATE_DIR).sort() : []

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let w: WholesaleWorld

    const query = () => getContainer().resolve(ContainerRegistrationKeys.QUERY)

    const rowCounts = async () => ({
      companies: (
        await query().graph({ entity: "companies", fields: ["id"] })
      ).data.length,
      files: privateFiles(),
    })

    const expectBadRequest = (promise: Promise<unknown>) =>
      expect(promise).rejects.toMatchObject({ response: { status: 400 } })

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      w = await buildWholesaleWorld({ api, adminHeaders, container })
    })

    it("rejects an unknown country or business type with 400", async () => {
      const email = "invalid@example.com"
      const token = await registerIdentity({ api, email })
      const apply = (company: object) =>
        applyForWholesale({
          api,
          headers: w.wholesale.headers,
          token,
          email,
          overrides: { company },
        })

      await expectBadRequest(apply({ country: "fr" }))
      await expectBadRequest(apply({ business_type: "restaurant" }))
      expect(await rowCounts()).toMatchObject({ companies: 0 })
    })

    it("rejects a resale certificate over 4 MB, with a bad type, or not base64, and stores nothing", async () => {
      const email = "certificate-bad@example.com"
      const token = await registerIdentity({ api, email })
      const before = await rowCounts()
      const apply = (resale_certificate: object) =>
        applyForWholesale({
          api,
          headers: w.wholesale.headers,
          token,
          email,
          overrides: { resale_certificate },
        })

      const oversized = Buffer.alloc(4 * 1024 * 1024 + 1, 1).toString("base64")
      await expectBadRequest(
        apply({ ...pdfCertificate(), content_base64: oversized }),
      )
      await expectBadRequest(apply({ ...pdfCertificate(), mime_type: "image/gif" }))
      await expectBadRequest(
        apply({ ...pdfCertificate(), content_base64: "not base64 at all!" }),
      )
      await expectBadRequest(
        apply({
          ...pdfCertificate(),
          content_base64: `data:application/pdf;base64,${pdfCertificate().content_base64}`,
        }),
      )

      expect(await rowCounts()).toEqual(before)
      const customers = (
        await query().graph({
          entity: "customer",
          fields: ["id"],
          filters: { email },
        })
      ).data
      expect(customers).toHaveLength(0)
    })

    it("stores the resale certificate privately and streams it to admins only", async () => {
      const email = "certificate-ok@example.com"
      const token = await registerIdentity({ api, email })
      const certificate = pdfCertificate(256)

      const res = await applyForWholesale({
        api,
        headers: w.wholesale.headers,
        token,
        email,
        overrides: { resale_certificate: certificate },
      })
      const companyId = res.data.company.id
      expect(res.data.company).not.toHaveProperty("resale_certificate_file_id")

      const path = `/admin/companies/${companyId}/resale-certificate`
      const streamed = await api.get(path, {
        ...adminHeaders,
        responseType: "arraybuffer",
      })
      expect(streamed.status).toBe(200)
      expect(streamed.headers["content-type"]).toBe("application/pdf")
      expect(streamed.headers["cache-control"]).toBe("private, no-store")
      expect(Buffer.from(streamed.data).toString("base64")).toBe(
        certificate.content_base64,
      )

      await expect(api.get(path)).rejects.toMatchObject({
        response: { status: 401 },
      })

      const admin = (await api.get(`/admin/companies/${companyId}`, adminHeaders))
        .data.company
      const fileId = admin.resale_certificate_file_id
      expect(fileId).toBeTruthy()
      // The local provider names the file by its id. It sits in the private
      // directory, not in the public static one, and the static URL is a 404.
      const file = await getContainer()
        .resolve(Modules.FILE)
        .retrieveFile(fileId)
      expect(existsSync(join(PRIVATE_DIR, file.id))).toBe(true)
      expect(existsSync(join(STATIC_DIR, file.id))).toBe(false)
      await expect(
        api.get(`/static/${encodeURIComponent(file.id)}`),
      ).rejects.toMatchObject({ response: { status: 404 } })
    })

    it("answers 404 for the certificate of a company that has none", async () => {
      const email = "no-certificate@example.com"
      const token = await registerIdentity({ api, email })
      const res = await applyForWholesale({
        api,
        headers: w.wholesale.headers,
        token,
        email,
      })
      await expect(
        api.get(
          `/admin/companies/${res.data.company.id}/resale-certificate`,
          adminHeaders,
        ),
      ).rejects.toMatchObject({ response: { status: 404 } })
    })

    it("requires a new applicant's email to match their emailpass account", async () => {
      const email = "new-applicant@example.com"
      const token = await registerIdentity({ api, email })
      const apply = (submittedEmail: string) =>
        applyForWholesale({
          api,
          headers: w.wholesale.headers,
          token,
          email: submittedEmail,
        })

      await expect(apply("other-applicant@example.com")).rejects.toMatchObject({
        response: {
          status: 400,
          data: {
            type: "invalid_data",
            message: "The email must match the account you signed up with.",
          },
        },
      })
      expect(await rowCounts()).toMatchObject({ companies: 0 })
      const customers = () =>
        query().graph({ entity: "customer", fields: ["email"] })
      expect((await customers()).data).toHaveLength(0)

      const res = await apply(`  ${email.toUpperCase()}  `)
      expect(res.status).toBe(201)
      expect(res.data.company.email).toBe(email)
      expect((await customers()).data).toEqual([{ email }])
    })

    it("never accepts a body email for an already signed-in customer", async () => {
      const email = "signed-in@example.com"
      const { customerId, token } = await registerBuyer({
        api,
        headers: w.retail.headers,
        email,
      })

      const res = await applyForWholesale({
        api,
        headers: w.wholesale.headers,
        token,
        email,
        overrides: {
          customer: { email: "someone-else@example.com", first_name: "Eve" },
        },
      })
      expect(res.status).toBe(201)
      expect(res.data.company.email).toBe(email)

      const customers = (
        await query().graph({
          entity: "customer",
          fields: ["id", "email", "first_name"],
        })
      ).data
      expect(customers).toHaveLength(1)
      expect(customers[0]).toMatchObject({ id: customerId, email })
      expect(customers[0].first_name).not.toBe("Eve")
    })
  },
})
