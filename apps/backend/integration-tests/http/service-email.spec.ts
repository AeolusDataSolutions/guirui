import { setTimeout as delay } from "node:timers/promises"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules } from "@medusajs/framework/utils"
import { dispatchServiceEmail } from "../../src/email/dispatch"
import { adminHeaders, createAdminUser } from "../utils/admin"
import { createApplicant, seedCompanyMember } from "../utils/wholesale-approval"
import { buildWholesaleWorld, registerBuyer, type WholesaleWorld } from "../utils/wholesale-world"

const sendMail = jest.fn(async (msg: { from: string; to: string[]; messageId: string; subject: string; text: string; replyTo?: string }) => ({
  accepted: msg.to,
  rejected: [],
  messageId: msg.messageId,
}))

jest.mock("nodemailer", () => ({
  createTransport: jest.fn(() => ({ sendMail })),
}))

jest.setTimeout(120_000)

const environment = {
  SMTP_ENABLED: "true",
  SMTP_HOST: "capture.example.test",
  SMTP_USER: "smtp-test",
  SMTP_PASSWORD: "fixture",
  SMTP_FROM: "orders@example.test",
  SMTP_WHOLESALE_FROM: "wholesale@example.test",
  SMTP_ALLOWED_RECIPIENTS: "wholesale-buyer@example.test,cafes@example.test,partners@example.test,ambassadors@example.test,retail-reset@example.test,wholesale-reset@example.test",
  WHOLESALE_NOTIFY_EMAIL: "cafes@example.test",
  PARTNERSHIP_NOTIFY_EMAIL: "partners@example.test",
  AMBASSADOR_NOTIFY_EMAIL: "ambassadors@example.test",
  STOREFRONT_URL: "https://store.example.test",
  WHOLESALE_URL: "https://wholesale.example.test",
}
const saved = new Map<string, string | undefined>()
beforeAll(() => {
  // The test runner reads medusa-config before applying its options.env.
  for (const [key, value] of Object.entries(environment)) {
    saved.set(key, process.env[key])
    process.env[key] = value
  }
})
afterAll(() => {
  for (const [key, value] of saved) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
})

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    let world: WholesaleWorld

    beforeAll(async () => {
      const container = getContainer()
      await createAdminUser(adminHeaders, container)
      world = await buildWholesaleWorld({ api, adminHeaders, container })
    })

    async function received(subject: string, recipient?: string) {
      const deadline = Date.now() + 10_000
      do {
        const sent = sendMail.mock.calls.find(([message]) =>
          message.subject === subject && (!recipient || message.to.includes(recipient)),
        )?.[0]
        if (sent) return sent
        await delay(50)
      } while (Date.now() < deadline)
      throw new Error(`Expected capture has not arrived: ${subject}`)
    }

    it("sends wholesale application receipts and an approval through the configured provider", async () => {
      const buyer = await createApplicant({ api, world, email: "wholesale-buyer@example.test" })
      const receipt = await received("We received your wholesale application")
      const staff = await received("New wholesale application")
      expect(receipt.to).toEqual(["wholesale-buyer@example.test"])
      expect(staff.to).toEqual(["cafes@example.test"])
      expect(staff.text).toContain(`/app/companies/${buyer.companyId}`)
      expect(receipt.messageId).not.toBe(staff.messageId)
      expect([receipt.from, staff.from]).toEqual(["wholesale@example.test", "wholesale@example.test"])

      await api.post(`/admin/companies/${buyer.companyId}/approve`, {}, adminHeaders)
      const approval = await received("Your wholesale account is ready")
      expect(approval.text).toContain("https://wholesale.example.test/us/account")

      await api.post(`/admin/companies/${buyer.companyId}/reject`, { reason: "Outside our service area" }, adminHeaders)
      const rejection = await received("An update on your wholesale application")
      expect(rejection.text).toContain("Outside our service area")
    })

    it("sends staff notices for partnership inquiries and ambassador applications", async () => {
      const partnership = await api.post("/store/partnership-inquiry", {
        name: "Mei Lin", email: "mei-partner@example.test", organization: "Corner Run Club",
        partnership_types: ["sampling"], country: "CA", message: "Hello partners",
      }, world.retail.headers)
      expect(partnership.status).toBe(201)
      const partnerNotice = await received("New Guirui partnership inquiry", "partners@example.test")
      expect(partnerNotice.text).toContain("Organization: Corner Run Club")
      expect(partnerNotice.text).toContain("/app/partnerships")
      expect(partnerNotice.replyTo).toBe("mei-partner@example.test")
      expect(partnerNotice.from).toBe("orders@example.test")

      const ambassador = await api.post("/store/ambassador-application", {
        name: "Mei Qi", email: "mei-amb@example.test", country: "US", where_you_share: "@meiqi",
      }, world.retail.headers)
      expect(ambassador.status).toBe(201)
      const ambassadorNotice = await received("New Guirui ambassador application", "ambassadors@example.test")
      expect(ambassadorNotice.text).toContain("Where they share: @meiqi")
      expect(ambassadorNotice.text).toContain("/app/ambassadors")
      expect(ambassadorNotice.replyTo).toBe("mei-amb@example.test")
    })

    it("sends password resets to the correct storefront and keeps them out of notifications", async () => {
      const container = getContainer()
      const retailEmail = "retail-reset@example.test"
      const wholesaleEmail = "wholesale-reset@example.test"
      await registerBuyer({ api, headers: world.retail.headers, email: retailEmail })
      const member = await registerBuyer({ api, headers: world.wholesale.headers, email: wholesaleEmail })
      await seedCompanyMember(container, member.customerId)

      await api.post("/auth/customer/emailpass/reset-password", {
        identifier: retailEmail,
        metadata: { country_code: "ca" },
      })
      await api.post("/auth/customer/emailpass/reset-password", {
        identifier: wholesaleEmail,
        metadata: { country_code: "us" },
      })
      const retail = await received("Reset your Guirui password", retailEmail)
      const wholesale = await received("Reset your Guirui password", wholesaleEmail)
      expect(retail.text).toContain("https://store.example.test/ca/reset-password?token=")
      expect(wholesale.text).toContain("https://wholesale.example.test/us/reset-password?token=")
      expect(retail.messageId).not.toBe(wholesale.messageId)
      expect(retail.from).toBe("orders@example.test")
      expect(wholesale.from).toBe("wholesale@example.test")
      const notifications = container.resolve(Modules.NOTIFICATION)
      expect(await notifications.listNotifications({ to: retailEmail })).toEqual([])
      expect(await notifications.listNotifications({ to: wholesaleEmail })).toEqual([])
    })

    it("records an ambiguous delivery as terminal and keeps rendered copy out of storage", async () => {
      sendMail.mockRejectedValueOnce(Object.assign(new Error("smtp connection lost"), {
        code: "ECONNRESET",
        command: "DATA",
      }))
      const container = getContainer()
      const payload = {
        metricName: "Wholesale Application Internal Notice",
        profile: { email: "cafes@example.test" },
        properties: { ApplicantName: "Private Name" },
        uniqueId: "ambiguous-fixture",
      }
      const before = sendMail.mock.calls.length
      expect(await dispatchServiceEmail(payload, container)).toBe(false)
      expect(await dispatchServiceEmail(payload, container)).toBe(false)
      expect(sendMail.mock.calls.length - before).toBe(1)
      const [stored] = await container.resolve(Modules.NOTIFICATION).listNotifications({
        resource_id: "guirui-email:ambiguous-fixture",
      })
      expect(stored).toMatchObject({ status: "failure", provider_data: { email_terminal: "ambiguous" } })
      expect(JSON.stringify(stored)).not.toContain("Private Name")
    })
  },
})
