// Hàm tổng hợp số liệu usage, chi phí và độ trễ của Gemini AI.
import type {
  GeminiUsageItem,
  GeminiUsageOperationTotals,
  GeminiUsageSummary,
} from '@/infrastructure/services/geminiUsageApi'

const OPERATION_LABELS: Record<string, string> = {
  cv_profile: 'Trích xuất profile CV',
  cv_depth: 'Phân tích chuyên sâu',
}

export function operationLabel(operation: string): string {
  return OPERATION_LABELS[operation] ?? operation
}

export interface ProfileDepthComparisonMetric {
  id: string
  label: string
  profileValue: number | null
  depthValue: number | null
  kind: 'tokens' | 'duration' | 'usd'
}

export function resolveProfileDepthByOperation(
  byOperation: GeminiUsageSummary['by_operation'] | undefined,
): {
  profile: GeminiUsageOperationTotals | null
  depth: GeminiUsageOperationTotals | null
} {
  return {
    profile: byOperation?.cv_profile ?? null,
    depth: byOperation?.cv_depth ?? null,
  }
}

export function buildProfileDepthComparisonMetrics(
  profile: GeminiUsageOperationTotals | null,
  depth: GeminiUsageOperationTotals | null,
): ProfileDepthComparisonMetric[] {
  if (!profile && !depth) return []

  return [
    {
      id: 'duration_ms',
      label: 'Thời gian LLM',
      profileValue: profile?.duration_ms ?? null,
      depthValue: depth?.duration_ms ?? null,
      kind: 'duration',
    },
    {
      id: 'prompt_tokens',
      label: 'Prompt tokens',
      profileValue: profile?.prompt_tokens ?? null,
      depthValue: depth?.prompt_tokens ?? null,
      kind: 'tokens',
    },
    {
      id: 'candidates_tokens',
      label: 'Output tokens',
      profileValue: profile?.candidates_tokens ?? null,
      depthValue: depth?.candidates_tokens ?? null,
      kind: 'tokens',
    },
    {
      id: 'total_tokens',
      label: 'Tổng token',
      profileValue: profile?.total_tokens ?? null,
      depthValue: depth?.total_tokens ?? null,
      kind: 'tokens',
    },
    {
      id: 'estimated_cost_usd',
      label: 'Chi phí ước tính',
      profileValue: profile?.estimated_cost_usd ?? null,
      depthValue: depth?.estimated_cost_usd ?? null,
      kind: 'usd',
    },
  ]
}

export function formatComparisonMetricValue(
  kind: ProfileDepthComparisonMetric['kind'],
  value: number,
): string {
  if (kind === 'duration') return formatDurationMs(value)
  if (kind === 'usd') return formatUsd(value)
  return formatTokens(value)
}

/** Phần trăm profile trong tổng profile + depth (0–100). */
export function profileSharePct(profile: number, depth: number): number {
  const sum = profile + depth
  if (sum <= 0) return 50
  return (profile / sum) * 100
}

export interface OperationAggregate {
  operation: string
  label: string
  calls: number
  prompt_tokens: number
  candidates_tokens: number
  total_tokens: number
  duration_ms: number
  avg_duration_ms: number
}

export function aggregateOperationsByType(
  items: GeminiUsageItem[],
): OperationAggregate[] {
  const map = new Map<
    string,
    Omit<OperationAggregate, 'avg_duration_ms' | 'label'>
  >()

  for (const item of items) {
    for (const call of item.calls) {
      const prev = map.get(call.operation) ?? {
        operation: call.operation,
        calls: 0,
        prompt_tokens: 0,
        candidates_tokens: 0,
        total_tokens: 0,
        duration_ms: 0,
      }
      prev.calls += 1
      prev.prompt_tokens += call.prompt_tokens
      prev.candidates_tokens += call.candidates_tokens
      prev.total_tokens += call.total_tokens
      prev.duration_ms += call.duration_ms
      map.set(call.operation, prev)
    }
  }

  return Array.from(map.values())
    .map((row) => ({
      ...row,
      label: operationLabel(row.operation),
      avg_duration_ms: row.calls > 0 ? row.duration_ms / row.calls : 0,
    }))
    .sort((a, b) => b.total_tokens - a.total_tokens)
}

export interface PipelineTimingAggregate {
  label: string
  total_ms: number
  avg_ms: number
  files: number
}

export function aggregatePipelineTiming(
  items: GeminiUsageItem[],
): PipelineTimingAggregate[] {
  if (items.length === 0) return []

  let parseSum = 0
  let persistSum = 0
  let llmSum = 0

  for (const item of items) {
    parseSum += item.timing.parse_ms
    persistSum += item.timing.persist_ms
    llmSum += item.totals.duration_ms
  }

  const n = items.length
  return [
    {
      label: 'Parse tài liệu',
      total_ms: parseSum,
      avg_ms: parseSum / n,
      files: n,
    },
    {
      label: 'Gọi Gemini (LLM)',
      total_ms: llmSum,
      avg_ms: llmSum / n,
      files: n,
    },
    {
      label: 'Lưu dữ liệu',
      total_ms: persistSum,
      avg_ms: persistSum / n,
      files: n,
    },
  ]
}

export function formatTokens(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`
  return String(Math.round(value))
}

export function formatUsd(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—'
  if (value < 0.01) return `$${value.toFixed(4)}`
  return `$${value.toFixed(3)}`
}

export function formatDurationMs(ms: number): string {
  if (ms >= 60_000) return `${(ms / 60_000).toFixed(1)} phút`
  if (ms >= 1_000) return `${(ms / 1_000).toFixed(1)} s`
  return `${Math.round(ms)} ms`
}

/** Tổng thời gian pipeline xử lý một file CV (parse + LLM + persist). */
export function itemTotalProcessingMs(item: GeminiUsageItem): number {
  return (
    item.timing.parse_ms + item.totals.duration_ms + item.timing.persist_ms
  )
}

export function itemProcessingTimingTitle(item: GeminiUsageItem): string {
  return [
    `Parse: ${formatDurationMs(item.timing.parse_ms)}`,
    `LLM: ${formatDurationMs(item.totals.duration_ms)}`,
    `Lưu: ${formatDurationMs(item.timing.persist_ms)}`,
    `Tổng: ${formatDurationMs(itemTotalProcessingMs(item))}`,
  ].join(' · ')
}

export interface CvOperationTimelinePoint {
  recorded_at: string
  xLabel: string
  file_name: string
  profile_duration_ms: number | null
  depth_duration_ms: number | null
  profile_tokens: number | null
  depth_tokens: number | null
}

function callMetric(
  item: GeminiUsageItem,
  operation: string,
): { duration_ms: number; total_tokens: number } | null {
  const call = item.calls.find((c) => c.operation === operation)
  if (!call) return null
  return {
    duration_ms: call.duration_ms,
    total_tokens: call.total_tokens,
  }
}

export function itemCallDurationMs(
  item: GeminiUsageItem,
  operation: string,
): number | null {
  return callMetric(item, operation)?.duration_ms ?? null
}

function timelineXLabel(iso: string, index: number): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return `#${index + 1}`
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** CV xếp theo recorded_at tăng dần; mỗi điểm có metric cv_profile và cv_depth (null nếu không có). */
export function buildCvOperationTimeline(
  items: GeminiUsageItem[],
): CvOperationTimelinePoint[] {
  return [...items]
    .sort(
      (a, b) =>
        new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime(),
    )
    .map((item, index) => {
      const profile = callMetric(item, 'cv_profile')
      const depth = callMetric(item, 'cv_depth')
      return {
        recorded_at: item.recorded_at,
        xLabel: timelineXLabel(item.recorded_at, index),
        file_name: item.file_name,
        profile_duration_ms: profile?.duration_ms ?? null,
        depth_duration_ms: depth?.duration_ms ?? null,
        profile_tokens: profile?.total_tokens ?? null,
        depth_tokens: depth?.total_tokens ?? null,
      }
    })
}