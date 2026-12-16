import { sendSmtpEmail } from "./smtp"
import { renderEmail } from "./templates"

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
  const email = await renderEmail({
    subject: "Your Guirui sign-in code",
    blocks: [
      `Your Guirui sign-in code is ${code}.`,
      "It expires in 10 minutes. If you did not ask for this email, you can ignore it.",
    ],
  })
  await sendSmtpEmail({ to, ...email })
}
