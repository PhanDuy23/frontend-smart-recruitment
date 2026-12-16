import { describe, expect, it } from 'vitest'
import type { GeminiUsageItem } from '@/infrastructure/services/geminiUsageApi'
import {
  aggregateOperationsByType,
  buildCvOperationTimeline,
  buildProfileDepthComparisonMetrics,
  formatUsd,
  itemCallDurationMs,
  itemTotalProcessingMs,
  operationLabel,
  profileSharePct,
  resolveProfileDepthByOperation,
} from '@/presentation/features/gemini-usage/geminiUsageModel'

const sampleItem: GeminiUsageItem = {
  cv_file_id: 'f1',
  cv_id: 'c1',
  file_name: 'a.pdf',
  processing_status: 'completed',
  model: 'gemini-2.5-flash',
  recorded_at: '2026-03-15T10:00:00+00:00',
  calls: [
    {
      operation: 'cv_profile',
      duration_ms: 1000,
      prompt_tokens: 100,
      candidates_tokens: 50,
      total_tokens: 150,
    },
    {
      operation: 'cv_depth',
      duration_ms: 500,
      prompt_tokens: 80,
      candidates_tokens: 20,
      total_tokens: 100,
    },
  ],
  totals: {
    duration_ms: 1500,
    total_tokens: 250,
    estimated_cost_usd: 0.001,
  },
  timing: { parse_ms: 100, persist_ms: 50 },
}

describe('geminiUsageModel', () => {
  it('formatUsd handles null from API without throwing', () => {
    expect(formatUsd(null)).toBe('—')
    expect(formatUsd(0.001)).toBe('$0.0010')
  })

  it('labels known operations in Vietnamese', () => {
    expect(operationLabel('cv_profile')).toBe('Trích xuất profile CV')
    expect(operationLabel('other_op')).toBe('other_op')
  })

  it('aggregates operations across CV items', () => {
    const rows = aggregateOperationsByType([sampleItem, sampleItem])
    expect(rows).toHaveLength(2)
    const profile = rows.find((r) => r.operation === 'cv_profile')
    expect(profile?.calls).toBe(2)
    expect(profile?.total_tokens).toBe(300)
    expect(profile?.avg_duration_ms).toBe(1000)
  })

  it('sums pipeline timing per CV file', () => {
    expect(itemTotalProcessingMs(sampleItem)).toBe(100 + 1500 + 50)
  })

  it('reads per-operation LLM duration from calls', () => {
    expect(itemCallDurationMs(sampleItem, 'cv_profile')).toBe(1000)
    expect(itemCallDurationMs(sampleItem, 'cv_depth')).toBe(500)
    expect(itemCallDurationMs(sampleItem, 'other')).toBeNull()
  })

  it('builds profile vs depth metrics from by_operation', () => {
    const { profile, depth } = resolveProfileDepthByOperation({
      cv_profile: {
        duration_ms: 3200,
        prompt_tokens: 10_000,
        candidates_tokens: 800,
        total_tokens: 10_800,
        estimated_cost_usd: 0.02,
      },
      cv_depth: {
        duration_ms: 1800,
        prompt_tokens: 5000,
        candidates_tokens: 400,
        total_tokens: 5400,
        estimated_cost_usd: 0.01,
      },
    })
    const rows = buildProfileDepthComparisonMetrics(profile, depth)
    expect(rows.find((r) => r.id === 'total_tokens')?.profileValue).toBe(
      10_800,
    )
    expect(profileSharePct(10_800, 5400)).toBeCloseTo(66.67, 1)
  })

  it('orders CVs by recorded_at for timeline', () => {
    const older = {
      ...sampleItem,
      cv_file_id: 'old',
      recorded_at: '2026-01-01T00:00:00+00:00',
    }
    const newer = {
      ...sampleItem,
      cv_file_id: 'new',
      recorded_at: '2026-03-01T00:00:00+00:00',
    }
    const timeline = buildCvOperationTimeline([newer, older])
    expect(timeline[0].recorded_at).toBe(older.recorded_at)
    expect(timeline[1].profile_duration_ms).toBe(1000)
    expect(timeline[1].depth_tokens).toBe(100)
  })
})