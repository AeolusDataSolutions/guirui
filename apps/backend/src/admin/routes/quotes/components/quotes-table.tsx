import {
  DataTable,
  Text,
  DataTablePaginationState,
  useDataTable,
} from "@medusajs/ui"
import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { useQuotes } from "../../../hooks/api/quotes"
import { useQuotesTableColumns } from "./table/columns"

const PAGE_SIZE = 50

export const QuotesTable = () => {
  const navigate = useNavigate()
  const [pagination, setPagination] = useState<DataTablePaginationState>({
    pageIndex: 0,
    pageSize: PAGE_SIZE,
  })
  const {
    quotes = [],
    count = 0,
    isPending,
    error,
  } = useQuotes({
    limit: pagination.pageSize,
    offset: pagination.pageIndex * pagination.pageSize,
    fields:
      "id,status,created_at,draft_order.display_id,draft_order.currency_code,draft_order.total,customer.email,customer.employee.company.name",
    order: "-created_at",
  })

  const columns = useQuotesTableColumns()

  const table = useDataTable({
    data: quotes,
    columns,
    rowCount: count,
    getRowId: (row) => row.id,
    isLoading: isPending,
    pagination: { state: pagination, onPaginationChange: setPagination },
    onRowClick: (_event, row) => navigate(`/quotes/${row.id}`),
  })

  if (error) {
    return (
      <Text className="px-6 py-4" role="alert">
        {error.message}
      </Text>
    )
  }

  return (
    <DataTable instance={table}>
      <DataTable.Table
        emptyState={{
          empty: {
            heading: "No quotes found",
          },
        }}
      />
      <DataTable.Pagination />
    </DataTable>
  )
}
