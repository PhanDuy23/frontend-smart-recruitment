import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import {
  DEFAULT_FILTER_STATE,
  FILTERABLE_CV_STATUSES,
  STATUS_LABELS,
  buildFilterRequest,
} from '@/presentation/features/cv/cvHelpers'
import { StatusMultiSelect } from '@/presentation/features/cv/components/filter/CvFilterPrimitives'

describe('CV multi-status checkbox filter', () => {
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
})