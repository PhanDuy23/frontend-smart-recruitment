import { describe, expect, it } from 'vitest'
import {
  accuracyHeatClass,
  formatAccuracyPct,
  formatScalarValue,
} from '@/presentation/features/extraction-accuracy/extractionAccuracyModel'

describe('extractionAccuracyModel', () => {
  it('formatAccuracyPct', () => {
    expect(formatAccuracyPct(0.856)).toBe('85.6%')
    expect(formatAccuracyPct(null)).toBe('—')
  })

  it('formatScalarValue', () => {
    expect(formatScalarValue('a@b.com')).toBe('a@b.com')
    expect(formatScalarValue(null)).toBe('—')
  })

  it('accuracyHeatClass tiers', () => {
    expect(accuracyHeatClass(0.95)).toContain('emerald')
    expect(accuracyHeatClass(0.4)).toContain('rose')
    expect(accuracyHeatClass(null)).toContain('slate')
  })
})