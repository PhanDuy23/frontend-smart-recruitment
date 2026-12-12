import { describe, it, expect } from 'vitest'
import {
  isSectionVisibleForRole,
  sectionDisabledReason,
} from '@/presentation/features/dashboard/config'
describe('process intelligence access', () => {
  for (const role of [
    'hr_manager',
    'admin',
    'hr',
    'hiring_manager',
    'technical_interviewer',
  ]) {
    it(role, () => {
      expect(isSectionVisibleForRole('process', role)).toBe(
        role === 'hr_manager',
      )
      expect(sectionDisabledReason('process', role) === null).toBe(
        role === 'hr_manager',
      )
    })
  }
})
