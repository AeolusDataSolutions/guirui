import type { CSSProperties } from "react"

// Mirrors the storefront's paper, ink, mist, and matcha palette.
export const paper = "#F8F1EC"
export const deepPaper = "#EBE3DE"
export const ink = "#34352A"
export const mutedInk = "#5B5C53"
export const mist = "#CCC4BF"
export const matcha = "#3F5A17"
export const footer = "#2E2C29"
export const sans = "Montserrat, 'Montserrat Variable', Arial, sans-serif"
export const serif = "Baskervville, Georgia, Cambria, 'Times New Roman', serif"

export const paragraph: CSSProperties = {
  margin: "0 0 18px",
  color: ink,
  fontSize: 15,
  lineHeight: "24px",
  overflowWrap: "anywhere",
}

export const smallLabel: CSSProperties = {
  color: mutedInk,
  fontSize: 11,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  lineHeight: "16px",
}
