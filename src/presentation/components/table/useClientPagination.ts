// Hook quản lý phân trang phía client (page, pageSize, cắt mảng dữ liệu).
import { useCallback, useState } from 'react'

export function useClientPagination(totalItems: number, initialPageSize = 8) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSizeState] = useState(initialPageSize)

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const safePage = Math.min(page, totalPages)

  const setPageSize = useCallback((nextSize: number) => {
    setPageSizeState(nextSize)
    setPage(1)
  }, [])

  const resetPage = useCallback(() => {
    setPage(1)
  }, [])

  const slice = useCallback(
    <T,>(items: T[]): T[] => {
      const start = (safePage - 1) * pageSize
      return items.slice(start, start + pageSize)
    },
    [safePage, pageSize],
  )

  return {
    page,
    setPage,
    pageSize,
    setPageSize,
    resetPage,
    totalPages,
    safePage,
    slice,
  }
}
