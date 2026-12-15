import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { extractApiErrorMessage, isRequestCanceled } from '@/shared/errors'
import {
  formatDateToIso,
  formatDisplayDate,
  formatLocalDate,
  formatScheduleFull,
  getWeekDays,
  parseEndHour,
  parseStartHour,
} from '@/presentation/features/interviews/utils/calendarUtils'
import {
  getCountdownBadge,
  getSlaRemainingDays,
  isInTimePeriod,
} from '@/presentation/features/dashboard/components/shared/dashboardMetrics'
import { SvgDonutChart } from '@/presentation/features/dashboard/components/shared/SvgDonutChart'
import type { RecruitmentSession } from '@/domain/models/RecruitmentSession'

afterEach(() => {
  cleanup()
})

describe('Phase 1 shared utilities & primitives', () => {
  it('extractApiErrorMessage handles string detail, FastAPI array detail, message, and fallback', () => {
    expect(
      extractApiErrorMessage(
        { response: { data: { detail: 'Chi tiết lỗi từ backend' } } },
        'Fallback',
      ),
    ).toBe('Chi tiết lỗi từ backend')

    expect(
      extractApiErrorMessage(
        {
          response: {
            data: { detail: [{ msg: 'Trường A thiếu' }, { msg: 'Trường B sai' }] },
          },
        },
        'Fallback',
      ),
    ).toBe('Trường A thiếu, Trường B sai')

    expect(
      extractApiErrorMessage({ message: 'Network timeout' }, 'Fallback'),
    ).toBe('Network timeout')

    expect(extractApiErrorMessage({}, 'Lỗi mặc định')).toBe('Lỗi mặc định')
  })

  it('isRequestCanceled detects CanceledError, AbortError, and ERR_CANCELED', () => {
    expect(isRequestCanceled({ name: 'CanceledError' })).toBe(true)
    expect(isRequestCanceled({ name: 'AbortError' })).toBe(true)
    expect(isRequestCanceled({ code: 'ERR_CANCELED' })).toBe(true)
    expect(
      isRequestCanceled({ error: { message: 'Request aborted (ERR_CANCELED)' } }),
    ).toBe(true)
    expect(isRequestCanceled(new Error('Other'))).toBe(false)
  })

  it('calendarUtils formats dates, weeks, schedules, and hours accurately', () => {
    const sample = new Date(2026, 11, 16, 9, 5, 0) // Wed Dec 16 2026
    expect(formatDateToIso(sample)).toBe('2026-12-16')
    expect(formatDisplayDate(sample)).toBe('16/12/2026')
    expect(formatLocalDate(sample)).toBe('2026-12-16')
    expect(formatLocalDate('invalid')).toBe('')
    expect(formatScheduleFull(sample.toISOString())).toBe('09:05 - 16/12/2026')
    expect(formatScheduleFull('not-a-date')).toBe('Thời gian không hợp lệ')

    const week = getWeekDays(sample)
    expect(week).toHaveLength(7)
    expect(formatDateToIso(week[0])).toBe('2026-12-14') // Monday
    expect(formatDateToIso(week[6])).toBe('2026-12-20') // Sunday

    expect(parseStartHour('09:00:00')).toBe(9)
    expect(parseEndHour('10:00:00')).toBe(10)
    expect(parseEndHour('10:30:00')).toBe(11)
  })

  it('dashboardMetrics evaluates SLA remaining days, countdown badges, and time periods', () => {
    const now = new Date('2026-12-15T00:00:00')
    const baseSession = {
      id: 's1',
      sla_due_at: '2026-12-18T00:00:00',
      application_deadline: null,
    } as RecruitmentSession

    expect(getSlaRemainingDays(baseSession, now)).toBe(3)
    expect(getCountdownBadge(-2)).toEqual({
      text: 'Quá hạn 2 ngày',
      variant: 'danger',
    })
    expect(getCountdownBadge(1)).toEqual({
      text: 'Còn 1 ngày (Khẩn)',
      variant: 'danger',
    })
    expect(getCountdownBadge(4)).toEqual({
      text: 'Còn 4 ngày',
      variant: 'warning',
    })
    expect(getCountdownBadge(10)).toEqual({
      text: 'Còn 10 ngày',
      variant: 'good',
    })
    expect(getCountdownBadge(null)).toEqual({
      text: 'Chưa đặt SLA',
      variant: 'neutral',
    })

    expect(isInTimePeriod('2026-12-15T08:00:00', 'week', now)).toBe(true)
    expect(isInTimePeriod('2026-12-01T08:00:00', 'month', now)).toBe(true)
    expect(isInTimePeriod('2026-01-15T08:00:00', 'year', now)).toBe(true)
    expect(isInTimePeriod('2025-12-01T08:00:00', 'year', now)).toBe(false)
    expect(isInTimePeriod('2025-12-01T08:00:00', 'all', now)).toBe(true)
  })

  it('SvgDonutChart renders center summary, legend, and updates on hover', () => {
    const slices = [
      { key: 'on_track', label: 'Đúng hạn SLA', count: 3, color: '#0D9488' },
      { key: 'overdue', label: 'Quá hạn SLA', count: 1, color: '#DC2626' },
    ]
    const { container } = render(
      <SvgDonutChart
        slices={slices}
        total={4}
        defaultCenterLabel="Phiên tuyển dụng"
        formatHoverLabel={(s) => `${s.count} phiên`}
      />,
    )

    expect(screen.getByText('4')).toBeTruthy()
    expect(screen.getByText('Phiên tuyển dụng')).toBeTruthy()
    expect(screen.getByText('Đúng hạn SLA')).toBeTruthy()
    expect(screen.getByText('75%')).toBeTruthy()

    const firstLegendItem = screen.getByText('Đúng hạn SLA').closest('li')!
    fireEvent.mouseEnter(firstLegendItem)
    expect(screen.getByText('3 phiên')).toBeTruthy()

    fireEvent.mouseLeave(firstLegendItem)
    expect(screen.getByText('Phiên tuyển dụng')).toBeTruthy()
    expect(container.querySelectorAll('circle').length).toBe(3)
  })
})
