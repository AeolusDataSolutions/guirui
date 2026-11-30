"use client"

import { usePagination } from "react-instantsearch"

import { clx } from "@modules/common/components/ui"

const SearchPagination = () => {
  const { pages, currentRefinement, nbPages, refine } = usePagination({
    padding: 2,
  })

  if (nbPages <= 1) {
    return null
  }

  const renderPage = (page: number) => (
    <button
      key={page}
      type="button"
      className={clx(
        "min-h-11 min-w-8 px-2 text-storefront-small tabular-nums motion-safe:transition-colors xsmall:min-w-11",
        page === currentRefinement
          ? "bg-paper-deep text-ink"
          : "text-ink-muted hover:bg-paper-deep hover:text-ink"
      )}
      disabled={page === currentRefinement}
      aria-current={page === currentRefinement ? "page" : undefined}
      onClick={() => refine(page)}
    >
      {page + 1}
    </button>
  )

  const renderEllipsis = (key: string) => (
    <span
      key={key}
      aria-hidden="true"
      className="label-eyebrow select-none px-1"
    >
      …
    </span>
  )

  const lastPage = nbPages - 1

  return (
    <nav aria-label="Pagination" className="mt-12 flex w-full justify-center">
      <div className="flex flex-wrap items-center justify-center gap-1" data-testid="product-pagination">
        {!pages.includes(0) && renderPage(0)}
        {!pages.includes(0) && !pages.includes(1) && renderEllipsis("start")}
        {pages.map(renderPage)}
        {!pages.includes(lastPage) &&
          !pages.includes(lastPage - 1) &&
          renderEllipsis("end")}
        {!pages.includes(lastPage) && renderPage(lastPage)}
      </div>
    </nav>
  )
}

export default SearchPagination
