// Millimetres in the laser layout → pixels in the original 800 × 1888 render.
// The camera is orthographic, tilted 15° over a tin with a 37.5 mm radius.
const pitch = Math.PI / 12

export function readContours(source: string) {
  const svg = new DOMParser().parseFromString(source, "image/svg+xml")
  return Array.from(svg.querySelectorAll("path")).map((path) => {
    const flat = Array.from(
      (path.getAttribute("d") ?? "").matchAll(/[ML]([\d.]+),([\d.]+)/g),
      ([, x, y]) => [Number(x), Number(y)]
    )
    const engraved = path.getAttribute("data-tin")?.split(" ")
    if (engraved && engraved.length !== flat.length) {
      throw new Error("Contour registration does not match the landscape")
    }
    // Contours absent from the engraving grow from a point as the map opens.
    const origin = flat[Math.floor(flat.length / 2)]
    return flat.map(([x, y], index) => {
      const [u, v] = engraved ? engraved[index].split(",").map(Number) : origin
      const theta = u / 37.5 - Math.PI
      return {
        x, y,
        tinX: 299.93947 * Math.sin(theta),
        tinY: 1824 - 1660 - 300 * Math.sin(pitch) * (1 - Math.cos(theta))
          - 8 * Math.cos(pitch) * (43 - v),
      }
    })
  })
}

export function unwrap(
  paths: ReturnType<typeof readContours>,
  tinWidth: number,
  progress: number
) {
  const scale = (tinWidth / 800) * (1 - progress)
  let d = ""
  for (const path of paths) {
    let previous = ""
    for (const point of path) {
      const x = 116 + point.tinX * scale + (point.x - 116) * progress
      const y = 24 + point.tinY * scale + (point.y - 24) * progress
      const position = x.toFixed(3) + "," + y.toFixed(3)
      // Repeated anchors unfold into extra map detail. Avoid drawing dots
      // from zero-length strokes where the engraving leaves blank space.
      if (previous !== position) d += (previous ? "L" : "M") + position
      previous = position
    }
  }
  return d
}
