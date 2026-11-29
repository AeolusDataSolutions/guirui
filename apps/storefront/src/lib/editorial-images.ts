import { getImagesForVariant } from "@lib/util/variant-images"
import type { HttpTypes } from "@medusajs/types"

const editorialProductImages: Readonly<Record<string, string>> = {
  "01-mist-matcha": "/images/editorial/mist.webp",
  "02-dew-matcha": "/images/editorial/dew.webp",
  "03-grove-matcha": "/images/editorial/grove.webp",
  "04-ridge-matcha": "/images/editorial/ridge.webp",
  "05-summit-matcha": "/images/editorial/summit.webp",
  "06-ember-hojicha": "/images/editorial/ember.webp",
  "fanjingshan-flight": "/images/editorial/flight.webp",
  "ritual-starter": "/images/editorial/ritual.webp",
}

export function getEditorialProductImage(handle?: string | null) {
  return handle && Object.hasOwn(editorialProductImages, handle)
    ? editorialProductImages[handle]
    : undefined
}

/** The catalog seed stores absolute URLs for these bundled storefront assets. */
export function resolveProductImage(image?: string | null) {
  return image?.replace(
    /^https:\/\/(?:(?:www|store|staging)\.)?guiruimatcha\.com(?=\/images\/products\/)/,
    ""
  )
}

function variantLabel(variant: HttpTypes.StoreProductVariant) {
  return [variant.title, ...(variant.options?.map((option) => option.value) ?? [])]
    .join(" ")
    .toLowerCase()
}

/** Adds the studio photo to the gallery for its corresponding package. */
export function getEditorialGalleryImages(
  product: Pick<HttpTypes.StoreProduct, "handle" | "images" | "variants">,
  selectedVariantId?: string | null
) {
  const variants = product.variants ?? []
  const variant = variants.find((item) => item.id === selectedVariantId) ?? variants[0]
  const images = getImagesForVariant(product, variant?.id).flatMap(({ id, url }) => {
    const src = resolveProductImage(url)
    return src ? [{ id, url: src }] : []
  })
  const photo = getEditorialProductImage(product.handle)

  // The six grade packshots show the 30g tin. Keep the catalog images when a
  // pouch is selected so the product photograph matches the format on sale.
  const hasPouch = variants.some((item) => variantLabel(item).includes("pouch"))
  if (!photo || (hasPouch && (!variant || !variantLabel(variant).includes("tin")))) {
    return images
  }

  return [
    { id: `editorial-${product.handle}`, url: photo },
    ...images.filter(({ url }) => url !== photo),
  ]
}
