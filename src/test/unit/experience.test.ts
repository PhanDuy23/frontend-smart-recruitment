import { describe, expect, it } from 'vitest'
import {
  roundToHalfYear,
  monthsToRoundedYears,
  formatExperienceYears,
  monthsToYearsInput,
  yearsToMonths,
} from '@/shared/experience'

describe('experience helper', () => {
  describe('roundToHalfYear', () => {
    it('rounds numbers to nearest .0 or .5', () => {
      expect(roundToHalfYear(0)).toBe(0)
      expect(roundToHalfYear(0.2)).toBe(0)
      expect(roundToHalfYear(0.24)).toBe(0)
      expect(roundToHalfYear(0.25)).toBe(0.5)
      expect(roundToHalfYear(0.3)).toBe(0.5)
      expect(roundToHalfYear(0.7)).toBe(0.5)
      expect(roundToHalfYear(0.75)).toBe(1.0)
      expect(roundToHalfYear(1.0)).toBe(1.0)
      expect(roundToHalfYear(1.2)).toBe(1.0)
      expect(roundToHalfYear(1.3)).toBe(1.5)
      expect(roundToHalfYear(1.5)).toBe(1.5)
      expect(roundToHalfYear(1.7)).toBe(1.5)
      expect(roundToHalfYear(1.8)).toBe(2.0)
      expect(roundToHalfYear(2.5)).toBe(2.5)
    })
  })

  describe('monthsToRoundedYears', () => {
    it('handles null/undefined/0 correctly', () => {
      expect(monthsToRoundedYears(null)).toBeNull()
      expect(monthsToRoundedYears(undefined)).toBeNull()
      expect(monthsToRoundedYears(0)).toBe(0)
      expect(monthsToRoundedYears(-5)).toBe(0)
    })

    it('rounds months to nearest half year correctly', () => {
      expect(monthsToRoundedYears(6)).toBe(0.5)
      expect(monthsToRoundedYears(12)).toBe(1.0)
      expect(monthsToRoundedYears(14)).toBe(1.0) // 14 / 6 = 2.33 -> 2 * 0.5 = 1.0
      expect(monthsToRoundedYears(15)).toBe(1.5) // 15 / 6 = 2.5 -> 3 * 0.5 = 1.5
      expect(monthsToRoundedYears(18)).toBe(1.5)
      expect(monthsToRoundedYears(20)).toBe(1.5) // 20 / 6 = 3.33 -> 3 * 0.5 = 1.5
      expect(monthsToRoundedYears(21)).toBe(2.0) // 21 / 6 = 3.5 -> 4 * 0.5 = 2.0
      expect(monthsToRoundedYears(24)).toBe(2.0)
      expect(monthsToRoundedYears(36)).toBe(3.0)
    })
  })

  describe('formatExperienceYears', () => {
    it('formats display strings for UI', () => {
      expect(formatExperienceYears(null)).toBe('Chưa yêu cầu')
      expect(formatExperienceYears(undefined)).toBe('Chưa yêu cầu')
      expect(formatExperienceYears(null, 'Không bắt buộc')).toBe('Không bắt buộc')
      expect(formatExperienceYears(0)).toBe('Không yêu cầu kinh nghiệm')
      expect(formatExperienceYears(6)).toBe('0.5 năm')
      expect(formatExperienceYears(12)).toBe('1 năm')
      expect(formatExperienceYears(14)).toBe('1 năm')
      expect(formatExperienceYears(18)).toBe('1.5 năm')
      expect(formatExperienceYears(20)).toBe('1.5 năm')
      expect(formatExperienceYears(24)).toBe('2 năm')
    })
  })

  describe('monthsToYearsInput', () => {
    it('formats initial form input value', () => {
      expect(monthsToYearsInput(null)).toBe('')
      expect(monthsToYearsInput(undefined)).toBe('')
      expect(monthsToYearsInput(0)).toBe('0')
      expect(monthsToYearsInput(12)).toBe('1')
      expect(monthsToYearsInput(14)).toBe('1')
      expect(monthsToYearsInput(18)).toBe('1.5')
      expect(monthsToYearsInput(20)).toBe('1.5')
      expect(monthsToYearsInput(24)).toBe('2')
    })
  })

  describe('yearsToMonths', () => {
    it('handles empty and invalid input', () => {
      expect(yearsToMonths(null)).toBeNull()
      expect(yearsToMonths(undefined)).toBeNull()
      expect(yearsToMonths('')).toBeNull()
      expect(yearsToMonths('   ')).toBeNull()
      expect(yearsToMonths('abc')).toBeNull()
      expect(yearsToMonths(-1)).toBeNull()
      expect(yearsToMonths(0)).toBe(0)
      expect(yearsToMonths('0')).toBe(0)
    })

    it('rounds and converts input years to backend months', () => {
      expect(yearsToMonths('0.5')).toBe(6)
      expect(yearsToMonths('1')).toBe(12)
      expect(yearsToMonths('1.2')).toBe(12) // 1.2 rounds to 1.0 -> 12
      expect(yearsToMonths('1.3')).toBe(18) // 1.3 rounds to 1.5 -> 18
      expect(yearsToMonths('1.5')).toBe(18)
      expect(yearsToMonths('1.7')).toBe(18) // 1.7 rounds to 1.5 -> 18
      expect(yearsToMonths('1.8')).toBe(24) // 1.8 rounds to 2.0 -> 24
      expect(yearsToMonths('2')).toBe(24)
      expect(yearsToMonths('2.5')).toBe(30)
      expect(yearsToMonths(3)).toBe(36)
    })
  })
})

