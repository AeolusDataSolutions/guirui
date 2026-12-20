import localFont from "next/font/local"

export const montserrat = localFont({
  src: [
    {
      path: "./fonts/montserrat-latin-wght-normal.woff2",
      weight: "100 900",
      style: "normal",
    },
    {
      path: "./fonts/montserrat-latin-wght-italic.woff2",
      weight: "100 900",
      style: "italic",
    },
  ],
  variable: "--font-montserrat",
  display: "swap",
  preload: false,
  adjustFontFallback: "Arial",
  fallback: ["system-ui", "sans-serif"],
})

export const baskervville = localFont({
  src: [
    {
      path: "./fonts/baskervville-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/baskervville-latin-400-italic.woff2",
      weight: "400",
      style: "italic",
    },
    {
      path: "./fonts/baskervville-latin-500-normal.woff2",
      weight: "500",
      style: "normal",
    },
  ],
  variable: "--font-baskervville",
  display: "swap",
  preload: false,
  adjustFontFallback: "Times New Roman",
  fallback: ["Georgia", "Cambria", "Times New Roman", "Times", "serif"],
})
