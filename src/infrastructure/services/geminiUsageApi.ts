import HttpClient from '@/infrastructure/http/HttpClient'

export interface GeminiUsageCall {
  operation: string
  duration_ms: number
  prompt_tokens: number
  candidates_tokens: number
  total_tokens: number
}

export interface GeminiUsageItem {
  cv_file_id: string
  cv_id: string
  file_name: string
  processing_status: string
  model: string
  recorded_at: string
  calls: GeminiUsageCall[]
  totals: {
    duration_ms: number
    total_tokens: number
    estimated_cost_usd: number | null
  }
  timing: {
    parse_ms: number
    persist_ms: number
  }
}

export interface GeminiUsageOperationTotals {
  duration_ms: number
  prompt_tokens: number
  candidates_tokens: number
  total_tokens: number
  estimated_cost_usd: number | null
}

export interface GeminiUsageSummary {
  model: string
  cv_files_with_usage: number
  total_prompt_tokens: number
  total_candidates_tokens: number
  total_tokens: number
  total_duration_ms: number
  estimated_cost_usd: number | null
  by_operation?: Partial<
    Record<'cv_profile' | 'cv_depth', GeminiUsageOperationTotals>
  >
  items: GeminiUsageItem[]
  pagination: {
    total: number
    page: number
    page_size: number
    skip: number
  }
}

export interface GeminiUsageSummaryParams {
  page?: number
  page_size?: number
}

export async function getGeminiUsageSummary(
  params: GeminiUsageSummaryParams = {},
  signal?: AbortSignal,
): Promise<GeminiUsageSummary> {
  const result = await HttpClient.getAxiosInstance().get<{
    data: GeminiUsageSummary
  }>('api/v1/ai/gemini-usage/summary', {
    params,
    signal,
  })
  return result.data.data
}

const MAX_PAGES = 50

/** Lấy tổng hợp toàn hệ thống + toàn bộ items (phân trang) để vẽ biểu đồ theo loại xử lý. */
export async function getGeminiUsageSummaryWithAllItems(
  signal?: AbortSignal,
): Promise<GeminiUsageSummary> {
  const pageSize = 100
  let page = 1
  const allItems: GeminiUsageItem[] = []
  let summary: GeminiUsageSummary | null = null

  while (page <= MAX_PAGES) {
    const chunk = await getGeminiUsageSummary(
      { page, page_size: pageSize },
      signal,
    )
    if (!summary) {
      summary = { ...chunk, items: [] }
    }
    allItems.push(...chunk.items)
    const total = chunk.pagination.total
    if (allItems.length >= total || chunk.items.length === 0) {
      break
    }
    page += 1
  }

  if (!summary) {
    throw new Error('Không nhận được dữ liệu thống kê Gemini')
  }

  return { ...summary, items: allItems }
}