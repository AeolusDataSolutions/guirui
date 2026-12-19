"use client"

import { MagnifyingGlass } from "@medusajs/icons"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { sdk } from "@lib/config"
import useToggleState from "@lib/hooks/use-toggle-state"
import { productsInOrder, retailHandles } from "@lib/retail-catalog"
import {
  formatSearchPrice,
  matchRetailSearchProducts,
  type RetailSearchProduct,
} from "@lib/retail-search"
import { Text } from "@modules/common/components/ui"
import SearchDrawer from "./drawer"
import SearchHit from "./hit"

const SEARCH_PRODUCT_FIELDS =
  "*variants.calculated_price,id,title,subtitle,description,handle,thumbnail,tags.value,categories.name"

const SUGGESTIONS = ["matcha", "hojicha", "roasted", "whisk"]

type SearchProps = {
  regionId?: string
  currencyCode?: string
}

const Search = ({ regionId, currencyCode }: SearchProps) => {
  const { state: isOpen, open, close } = useToggleState()
  const [inputValue, setInputValue] = useState("")
  const [products, setProducts] = useState<RetailSearchProduct[]>([])
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">(
    "idle"
  )
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const loadedRegionRef = useRef<string | undefined>(undefined)

  const loadProducts = useCallback(async () => {
    setStatus("loading")
    setErrorMessage(null)

    try {
      const response = await sdk.store.product.list({
        limit: 50,
        ...(regionId ? { region_id: regionId } : {}),
        fields: SEARCH_PRODUCT_FIELDS,
      })

      const retail = productsInOrder(
        (response.products ?? []).filter((product) =>
          Boolean(product.handle && retailHandles.includes(product.handle))
        ),
        retailHandles
      )

      setProducts(retail)
      loadedRegionRef.current = regionId ?? "__default__"
      setStatus("ready")
    } catch (error) {
      setErrorMessage(
        error instanceof Error && error.message ? error.message : null
      )
      setStatus("error")
    }
  }, [regionId])

  useEffect(() => {
    if (!isOpen) {
      return
    }
    const targetKey = regionId ?? "__default__"
    if (loadedRegionRef.current !== targetKey && status !== "loading") {
      void loadProducts()
    }
  }, [isOpen, regionId, status, loadProducts])

  const trimmedQuery = inputValue.trim()
  const matches = useMemo(
    () => matchRetailSearchProducts(products, trimmedQuery),
    [products, trimmedQuery]
  )

  return (
    <>
      <button
        type="button"
        onClick={open}
        aria-label="Search products"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className="nav-icon"
        data-testid="nav-search-button"
      >
        <MagnifyingGlass className="h-5 w-5" aria-hidden="true" />
      </button>

      <SearchDrawer isOpen={isOpen} close={close}>
        <div className="relative mx-5 my-3">
          <MagnifyingGlass
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
          />
          <input
            type="search"
            value={inputValue}
            onChange={(event) => setInputValue(event.target.value)}
            placeholder="Search matcha, hojicha, teaware"
            aria-label="Search products"
            autoFocus
            className="storefront-field w-full pl-9 pr-3 text-base"
            data-testid="search-input"
          />
        </div>

        <div className="flex-1 overflow-y-auto">
          {status === "error" ? (
            <div
              className="flex flex-col items-center gap-3 px-5 py-8 text-center"
              data-testid="search-error"
            >
              <Text className="text-ui-fg-error">
                Couldn&apos;t search products
                {errorMessage ? `: ${errorMessage}` : "."}
              </Text>
              <button
                type="button"
                onClick={() => void loadProducts()}
                className="text-storefront-small underline underline-offset-4 text-ink hover:text-matcha"
              >
                Try again
              </button>
            </div>
          ) : !trimmedQuery ? (
            <div className="flex flex-col" data-testid="search-empty">
              <Text className="px-5 pt-4 pb-2 text-xs uppercase tracking-[0.12em] text-ink-muted">
                {status === "loading" ? "Loading products…" : "Popular searches"}
              </Text>
              <div className="flex flex-wrap gap-2 px-5 pb-4">
                {SUGGESTIONS.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setInputValue(term)}
                    className="rounded-full border border-mist px-3 py-1 text-xs text-ink-soft hover:border-ink hover:text-ink transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
              {products.length > 0 ? (
                <>
                  <Text className="px-5 pt-2 pb-1 text-xs uppercase tracking-[0.12em] text-ink-muted">
                    Our collection
                  </Text>
                  <ul className="py-1" data-testid="search-suggestions">
                    {products.map((product) => (
                      <SearchHit
                        key={product.id}
                        hit={{
                          id: product.id,
                          title: product.title,
                          handle: product.handle,
                          thumbnail: product.thumbnail,
                          priceLabel: formatSearchPrice(product, currencyCode),
                        }}
                        onNavigate={close}
                      />
                    ))}
                  </ul>
                </>
              ) : null}
            </div>
          ) : status === "loading" || status === "idle" ? (
            <Text
              className="px-5 py-6 text-center text-ui-fg-muted"
              data-testid="search-loading"
            >
              Searching&hellip;
            </Text>
          ) : matches.length > 0 ? (
            <ul className="py-2" data-testid="search-results">
              {matches.map((product) => (
                <SearchHit
                  key={product.id}
                  hit={{
                    id: product.id,
                    title: product.title,
                    handle: product.handle,
                    thumbnail: product.thumbnail,
                    priceLabel: formatSearchPrice(product, currencyCode),
                  }}
                  onNavigate={close}
                />
              ))}
            </ul>
          ) : (
            <div
              className="flex flex-col gap-4 px-5 py-6"
              data-testid="search-no-results"
            >
              <div className="text-center">
                <Text className="text-ink">
                  No products found for &quot;{trimmedQuery}&quot;.
                </Text>
                <Text className="mt-1 text-storefront-small text-ink-muted">
                  Try searching for matcha, hojicha, roasted, or whisk.
                </Text>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setInputValue(term)}
                    className="rounded-full border border-mist px-3 py-1 text-xs text-ink-soft hover:border-ink hover:text-ink transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
              {products.length > 0 ? (
                <div className="border-t border-mist pt-4">
                  <Text className="pb-1 text-xs uppercase tracking-[0.12em] text-ink-muted">
                    Browse all
                  </Text>
                  <ul className="-mx-5 py-1">
                    {products.map((product) => (
                      <SearchHit
                        key={product.id}
                        hit={{
                          id: product.id,
                          title: product.title,
                          handle: product.handle,
                          thumbnail: product.thumbnail,
                          priceLabel: formatSearchPrice(product, currencyCode),
                        }}
                        onNavigate={close}
                      />
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </SearchDrawer>
    </>
  )
}

export default Search
