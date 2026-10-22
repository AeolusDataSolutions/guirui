"use client"

import Back from "@modules/common/icons/back"
import FastDelivery from "@modules/common/icons/fast-delivery"
import Refresh from "@modules/common/icons/refresh"

import Accordion from "./accordion"
import { HttpTypes } from "@medusajs/types"

type ProductTabsProps = {
  product: HttpTypes.StoreProduct
}

const ProductTabs = ({ product }: ProductTabsProps) => {
  const metadata = (product.metadata || {}) as Record<string, string>
  const isTea =
    Boolean(metadata.tasting_notes) ||
    product.handle?.includes("matcha") ||
    product.handle?.includes("hojicha")

  const tabs: { label: string; component: React.ReactNode }[] = []

  if (Object.keys(metadata).length > 0) {
    tabs.push({
      label: "Terroir & Craft Specifications",
      component: <TeaSpecsTab metadata={metadata} _product={product} />,
    })
  }

  if (isTea) {
    tabs.push({
      label: "Ritual & Preparation Guide",
      component: <RitualGuideTab isHojicha={product.handle?.includes("hojicha")} />,
    })
  }

  tabs.push(
    {
      label: "Product Details",
      component: <ProductInfoTab product={product} />,
    },
    {
      label: "Fresh Shipping & Quality",
      component: <ShippingInfoTab />,
    }
  )

  return (
    <div className="w-full">
      <Accordion type="multiple">
        {tabs.map((tab, i) => (
          <Accordion.Item
            key={i}
            title={tab.label}
            headingSize="medium"
            value={tab.label}
          >
            {tab.component}
          </Accordion.Item>
        ))}
      </Accordion>
    </div>
  )
}

const TeaSpecsTab = ({
  metadata,
  _product,
}: {
  metadata: Record<string, string>
  _product: HttpTypes.StoreProduct
}) => {
  const fields = [
    { label: "Grade", value: metadata.grade },
    { label: "Origin & Terroir", value: metadata.origin },
    { label: "Elevation", value: metadata.elevation },
    { label: "Harvest Period", value: metadata.harvest },
    { label: "Cultivar", value: metadata.cultivar },
    { label: "Roast Profile", value: metadata.roast_profile },
    { label: "Caffeine", value: metadata.caffeine },
    { label: "Material", value: metadata.material },
    { label: "Prongs", value: metadata.prongs },
    { label: "Care Instructions", value: metadata.care },
    { label: "Box Contents", value: metadata.box_contents },
  ].filter((f) => Boolean(f.value))

  return (
    <div className="text-small-regular py-6">
      {metadata.tasting_notes && (
        <div className="mb-6 p-4 rounded-md bg-emerald-50/70 border border-emerald-200/60">
          <span className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
            Tasting Notes
          </span>
          <p className="text-emerald-950 font-medium text-sm mt-1">
            {metadata.tasting_notes}
          </p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-x-6 gap-y-4">
        {fields.map((f, i) => (
          <div key={i}>
            <span className="font-semibold text-ui-fg-base text-xs uppercase tracking-wider">
              {f.label}
            </span>
            <p className="text-ui-fg-subtle text-sm mt-0.5">{f.value}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

const RitualGuideTab = ({ isHojicha }: { isHojicha?: boolean }) => {
  if (isHojicha) {
    return (
      <div className="text-small-regular py-6 flex flex-col gap-y-4">
        <div>
          <span className="font-semibold text-ui-fg-base text-xs uppercase tracking-wider">
            1. Measure & Sift
          </span>
          <p className="text-ui-fg-subtle text-sm mt-0.5">
            Sift 2.5g–3g roasted hojicha powder into your cup or bowl to eliminate any micro-clumps.
          </p>
        </div>
        <div>
          <span className="font-semibold text-ui-fg-base text-xs uppercase tracking-wider">
            2. Water Temperature (80°C / 175°F)
          </span>
          <p className="text-ui-fg-subtle text-sm mt-0.5">
            Pour 30ml warm water (80°C) and whisk until a smooth concentrated paste forms.
          </p>
        </div>
        <div>
          <span className="font-semibold text-ui-fg-base text-xs uppercase tracking-wider">
            3. Latte or Pure Bowl
          </span>
          <p className="text-ui-fg-subtle text-sm mt-0.5">
            Top with 150ml warm steamed oat milk for an earthy, toasted hazelnut latte, or add 120ml hot water for a soothing roasted straight brew.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="text-small-regular py-6 flex flex-col gap-y-4">
      <div>
        <span className="font-semibold text-ui-fg-base text-xs uppercase tracking-wider">
          1. Sift & Measure
        </span>
        <p className="text-ui-fg-subtle text-sm mt-0.5">
          Sift 2g (approx. 2 carved bamboo Chashaku scoops) into your ceramic Chawan bowl to aerate the stone-milled powder.
        </p>
      </div>
      <div>
        <span className="font-semibold text-ui-fg-base text-xs uppercase tracking-wider">
          2. Temperature (75°C–80°C / 167°F–175°F)
        </span>
        <p className="text-ui-fg-subtle text-sm mt-0.5">
          Add 60ml to 70ml of filtered water heated to 80°C. Never pour boiling water, which burns delicate L-theanine amino acids and causes astringency.
        </p>
      </div>
      <div>
        <span className="font-semibold text-ui-fg-base text-xs uppercase tracking-wider">
          3. Rapid &apos;W&apos; Whisking
        </span>
        <p className="text-ui-fg-subtle text-sm mt-0.5">
          Using a 100-prong bamboo Chasen, whisk briskly from the wrist in a rapid &apos;W&apos; motion for 20–30 seconds until dense jade microfoam covers the surface.
        </p>
      </div>
    </div>
  )
}

const ProductInfoTab = ({ product }: ProductTabsProps) => {
  const metadata = (product.metadata || {}) as Record<string, string>
  return (
    <div className="text-small-regular py-6">
      <div className="grid grid-cols-2 gap-x-8 gap-y-4">
        <div>
          <span className="font-semibold text-ui-fg-base text-xs uppercase tracking-wider">Origin</span>
          <p className="text-ui-fg-subtle text-sm mt-0.5">
            {metadata.origin || product.origin_country || "Tongren, Guizhou, China"}
          </p>
        </div>
        <div>
          <span className="font-semibold text-ui-fg-base text-xs uppercase tracking-wider">Net Weight</span>
          <p className="text-ui-fg-subtle text-sm mt-0.5">
            {metadata.net_wt || (product.weight ? `${product.weight}g` : "-")}
          </p>
        </div>
        <div>
          <span className="font-semibold text-ui-fg-base text-xs uppercase tracking-wider">Packaging</span>
          <p className="text-ui-fg-subtle text-sm mt-0.5">
            {metadata.packaging || "Multi-layer nitrogen barrier pouch with tear notch"}
          </p>
        </div>
        <div>
          <span className="font-semibold text-ui-fg-base text-xs uppercase tracking-wider">Storage</span>
          <p className="text-ui-fg-subtle text-sm mt-0.5">
            Store sealed in a cool, dark place or refrigerator away from odors.
          </p>
        </div>
      </div>
    </div>
  )
}

const ShippingInfoTab = () => {
  return (
    <div className="text-small-regular py-6">
      <div className="grid grid-cols-1 gap-y-6">
        <div className="flex items-start gap-x-3">
          <FastDelivery />
          <div>
            <span className="font-semibold text-ui-fg-base text-sm">Fresh Cold-Chain Preserved</span>
            <p className="max-w-sm text-ui-fg-subtle text-xs mt-1 leading-relaxed">
              Dispatched with temperature-conscious packaging to safeguard delicate chlorophyll and volatile aromatics against heat degradation.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-x-3">
          <Refresh />
          <div>
            <span className="font-semibold text-ui-fg-base text-sm">Purity & Freshness Guarantee</span>
            <p className="max-w-sm text-ui-fg-subtle text-xs mt-1 leading-relaxed">
              Every batch is certified heavy metal tested, radiation-screened, and single-estate verified.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-x-3">
          <Back />
          <div>
            <span className="font-semibold text-ui-fg-base text-sm">Seamless Support</span>
            <p className="max-w-sm text-ui-fg-subtle text-xs mt-1 leading-relaxed">
              Need assistance with brewing ratios or finding your ideal harvest flight? Our tea sommelier team is here to assist.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ProductTabs
