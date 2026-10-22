import { Button, Heading, Text } from "@modules/common/components/ui"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const Hero = () => {
  return (
    <div className="relative w-full border-b border-ui-border-base bg-gradient-to-b from-[#0b1a13] via-[#11241c] to-[#0c1c14] text-white overflow-hidden py-24 small:py-32">
      {/* Decorative background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="content-container relative z-10 flex flex-col items-center text-center max-w-4xl mx-auto gap-y-6">
        <span className="inline-flex items-center gap-x-2 px-3.5 py-1 rounded-full text-xs font-medium tracking-wider uppercase bg-emerald-950/80 border border-emerald-500/30 text-emerald-300">
          Mount Fanjingshan UNESCO Biosphere · 1,000–1,200m Terroir
        </span>

        <Heading
          level="h1"
          className="text-4xl small:text-6xl font-light tracking-tight text-white leading-tight"
        >
          Single-Origin Ceremonial Matcha & Rare Teas
        </Heading>

        <Text className="text-base small:text-lg text-emerald-100/80 max-w-2xl font-light leading-relaxed">
          Shade-grown in the misty mountain biosphere of Mount Fanjingshan, Guizhou.
          Plucked during the spring first harvest and micro stone-milled to 1,500+ mesh
          for velvety emerald microfoam, natural sweetness, and lingering umami.
        </Text>

        <div className="flex flex-col sm:flex-row items-center gap-4 pt-4">
          <LocalizedClientLink href="/collections/samples">
            <Button className="bg-emerald-600 hover:bg-emerald-500 text-white border-0 px-6 py-3 rounded-md text-sm font-medium tracking-wide shadow-lg shadow-emerald-950/40">
              Explore 01–05 Discovery Series
            </Button>
          </LocalizedClientLink>
          <LocalizedClientLink href="/products/qiancha-1-ceremonial-matcha">
            <Button
              variant="secondary"
              className="bg-transparent hover:bg-white/10 text-white border border-white/20 px-6 py-3 rounded-md text-sm font-medium tracking-wide"
            >
              Qiancha No. 1 Ceremonial Tin
            </Button>
          </LocalizedClientLink>
        </div>

        {/* Terroir specification pills */}
        <div className="grid grid-cols-2 small:grid-cols-4 gap-4 sm:gap-8 pt-10 border-t border-emerald-900/40 w-full text-xs text-emerald-200/70 tracking-wide">
          <div>
            <div className="font-semibold text-white text-sm">25-Day Shaded</div>
            <div>Traditional Dual Reed Mats</div>
          </div>
          <div>
            <div className="font-semibold text-white text-sm">1,500+ Mesh</div>
            <div>Slow Granite Stone-Milled</div>
          </div>
          <div>
            <div className="font-semibold text-white text-sm">Single-Cultivar</div>
            <div>Qiancha No. 1 Heritage</div>
          </div>
          <div>
            <div className="font-semibold text-white text-sm">Clean Guarantee</div>
            <div>Zero Radiation & Heavy Metal Free</div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Hero

