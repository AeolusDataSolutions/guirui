import { render } from "@testing-library/react"
import type { HttpTypes } from "@medusajs/types"
import { expect, it } from "vitest"
import ImageGallery from "./index"

it("selects lightweight mobile sources and preserves desktop fallbacks", () => {
  const product = {
    handle: "ceremonial-matcha",
    metadata: { packshot_background: "/images/guirui/white-camellia.webp" },
    images: [{
      id: "img_1",
      url: "/images/products/guirui-tin-and-refill-cutout.webp",
    }],
  } as unknown as HttpTypes.StoreProduct
  const { container } = render(<ImageGallery product={product} />)
  const sources = container.querySelectorAll('source[media="(max-width: 767px)"]')
  expect(sources[0]).toHaveAttribute("srcset", "/images/guirui/white-camellia-mobile.avif")
  expect(sources[1]).toHaveAttribute("srcset", "/images/products/guirui-tin-and-refill-gallery.webp")
  expect(container.querySelectorAll('picture img')).toHaveLength(2)
})
