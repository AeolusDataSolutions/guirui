import { sendSmtpEmail } from "./smtp"

export type SubscriptionSignInEmail = {
  to: string
  code: string
}

/**
 * Focused delivery for the passwordless subscription sign-in code. The code is
 * only in the message body; the message id and the subject contain no code.
 */
export async function sendSubscriptionSignInEmail({
  to,
  code,
}: SubscriptionSignInEmail): Promise<void> {
  await sendSmtpEmail({
    to,
    subject: "Your Guirui sign-in code",
    text: [
      `Your Guirui sign-in code is ${code}.`,
      "",
      "It expires in 10 minutes. If you did not ask for this email, you can ignore it.",
    ].join("\n"),
    html: [
      `<p>Your Guirui sign-in code is <strong>${code}</strong>.</p>`,
      "<p>It expires in 10 minutes. If you did not ask for this email, you can ignore it.</p>",
    ].join(""),
  })
}
