import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { type CvStatus } from '@/domain/models/CV'
import {
  DEFAULT_FILTER_STATE,
  FILTERABLE_CV_STATUSES,
  STATUS_LABELS,
  buildFilterRequest,
} from '@/presentation/features/cv/cvHelpers'
import { StatusMultiSelect } from '@/presentation/features/cv/components/filter/CvFilterPrimitives'
import { SessionCvStatusCharts } from '@/presentation/features/recruitment-sessions/components/SessionCvStatusCharts'

const zeroCounts: Record<CvStatus, number> = {
  DRAFT: 0,
  ACTIVE: 0,
  ARCHIVED: 0,
  CV_PASSED: 0,
  CV_FAILED: 0,
  INTERVIEW_PASSED: 0,
  INTERVIEW_FAILED: 0,
  HIRED: 0,
}

describe('CV multi-status checkbox filter and 30/70 status charts', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('buildFilterRequest maps single, multiple, and empty status selections cleanly', () => {
    const reqDefault = buildFilterRequest(DEFAULT_FILTER_STATE, 1, 10, 'sess-1')
    expect(reqDefault.cv?.statuses).toEqual(['ACTIVE', 'DRAFT'])

    const reqMulti = buildFilterRequest(
      {
        ...DEFAULT_FILTER_STATE,
        statuses: ['ACTIVE', 'CV_PASSED', 'HIRED'],
      },
      1,
      10,
      'sess-1',
    )
    expect(reqMulti.cv?.statuses).toEqual([
      'ACTIVE',
      'DRAFT',
      'CV_PASSED',
      'HIRED',
    ])

    const reqEmpty = buildFilterRequest(
      { ...DEFAULT_FILTER_STATE, statuses: [] },
      1,
      10,
      'sess-1',
    )
    expect(reqEmpty.cv?.statuses).toBeUndefined()
  })

  it('StatusMultiSelect renders checkboxes inside dropdown and stays open while toggling', () => {
    const onChange = vi.fn()
    render(
      <StatusMultiSelect
        id="cv-status-select"
        ariaLabel="Lọc theo trạng thái hồ sơ"
        values={['ACTIVE']}
        defaultValues={DEFAULT_FILTER_STATE.statuses}
        options={FILTERABLE_CV_STATUSES}
        labels={STATUS_LABELS}
        onChange={onChange}
      />,
    )

    const trigger = screen.getByRole('button', {
      name: 'Lọc theo trạng thái hồ sơ',
    })
    fireEvent.click(trigger)

    const listbox = screen.getByRole('listbox', {
      name: 'Lọc theo trạng thái hồ sơ',
    })
    expect(listbox).toBeTruthy()
    expect(screen.getAllByRole('checkbox')).toHaveLength(
      FILTERABLE_CV_STATUSES.length,
    )

    fireEvent.click(screen.getByLabelText('Đạt vòng CV'))
    expect(onChange).toHaveBeenCalledWith(['ACTIVE', 'CV_PASSED'])
    expect(screen.getByRole('listbox')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Tất cả' }))
    expect(onChange).toHaveBeenLastCalledWith([...FILTERABLE_CV_STATUSES])

    fireEvent.click(screen.getByRole('button', { name: 'Mặc định' }))
    expect(onChange).toHaveBeenLastCalledWith(['ACTIVE'])
  })

  it('SessionCvStatusCharts renders 30/70 layout with horizontal bar count matching checked checkboxes', () => {
    const counts: Record<CvStatus, number> = {
      ...zeroCounts,
      ACTIVE: 12,
      CV_PASSED: 5,
      CV_FAILED: 3,
      INTERVIEW_PASSED: 2,
      INTERVIEW_FAILED: 1,
      HIRED: 1,
    }

    const { rerender } = render(
      <SessionCvStatusCharts
        selectedStatuses={['ACTIVE']}
        statusCounts={counts}
      />,
    )

    expect(
      screen.getByRole('img', { name: 'Biểu đồ tròn tỉ lệ CV theo trạng thái' }),
    ).toBeTruthy()
    expect(screen.getAllByTestId('status-bar-row')).toHaveLength(1)

    rerender(
      <SessionCvStatusCharts
        selectedStatuses={['ACTIVE', 'CV_PASSED', 'HIRED']}
        statusCounts={counts}
      />,
    )
    expect(screen.getAllByTestId('status-bar-row')).toHaveLength(3)

    rerender(
      <SessionCvStatusCharts
        selectedStatuses={[...FILTERABLE_CV_STATUSES]}
        statusCounts={counts}
      />,
    )
    expect(screen.getAllByTestId('status-bar-row')).toHaveLength(6)

    rerender(
      <SessionCvStatusCharts selectedStatuses={[]} statusCounts={counts} />,
    )
    expect(screen.queryAllByTestId('status-bar-row')).toHaveLength(0)
    expect(
      screen.getByText(
        'Tích chọn trạng thái ở bộ lọc để hiển thị biểu đồ cột.',
      ),
    ).toBeTruthy()
  })
})
