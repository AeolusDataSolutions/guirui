import { sendSubscriptionSignInEmail } from "../subscription-sign-in"
import { companyAddress } from "../service-email-layout"
import { sendSmtpEmail } from "../smtp"

jest.mock("../smtp", () => ({ sendSmtpEmail: jest.fn() }))

it("sends the code in the shared layout with the company address", async () => {
  await sendSubscriptionSignInEmail({ to: "buyer@example.com", code: "482913" })

  const [message] = jest.mocked(sendSmtpEmail).mock.calls[0]
  expect(message.to).toBe("buyer@example.com")
  expect(message.subject).toBe("Your Guirui sign-in code")
  expect(message.text).toContain("Your Guirui sign-in code is 482913.")
  expect(message.text).toContain("It expires in 10 minutes.")
  expect(message.text.endsWith(companyAddress)).toBe(true)
  expect(message.html).toContain("482913")
  expect(message.html).toContain(companyAddress)
})
