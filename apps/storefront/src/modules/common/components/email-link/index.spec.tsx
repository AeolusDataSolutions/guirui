import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"

import { EmailLink, EmailOffText } from "./index"

describe("EmailLink", () => {
  it("wraps the mailto anchor in Cloudflare email_off comments", () => {
    const html = renderToStaticMarkup(
      <EmailLink
        email="hello@guiruimatcha.com"
        className="underline underline-offset-4"
      />
    )

    expect(html).toContain("<!--email_off-->")
    expect(html).toContain(
      '<a href="mailto:hello@guiruimatcha.com" class="underline underline-offset-4">hello@guiruimatcha.com</a>'
    )
    expect(html).toContain("<!--/email_off-->")
  })

  it("escapes HTML characters in label, className, and subject", () => {
    const html = renderToStaticMarkup(
      <EmailLink
        email="hello@guiruimatcha.com"
        label={'Support <team> & "care"'}
        className='link"test'
        subject="Order #123 & help"
      />
    )

    expect(html).toContain("mailto:hello@guiruimatcha.com?subject=Order%20%23123%20%26%20help")
    expect(html).toContain('class="link&quot;test"')
    expect(html).toContain("Support &lt;team&gt; &amp; &quot;care&quot;")
  })
})

describe("EmailOffText", () => {
  it("wraps strings containing an email address in email_off comments", () => {
    const html = renderToStaticMarkup(
      <EmailOffText text="Email hello@guiruimatcha.com with your order number." />
    )

    expect(html).toContain(
      "<!--email_off-->Email hello@guiruimatcha.com with your order number.<!--/email_off-->"
    )
  })

  it("leaves strings without @ as plain text", () => {
    const html = renderToStaticMarkup(
      <EmailOffText text="Standard shipping is free over $60 USD." />
    )

    expect(html).toBe("Standard shipping is free over $60 USD.")
  })
})
