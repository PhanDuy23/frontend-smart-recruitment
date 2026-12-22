import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { type ReactNode } from 'react'
import {
  Select,
  TagInput,
} from '@/presentation/features/cv/components/filter/CvFilterPrimitives'
import { useSessionCvList } from '@/presentation/features/recruitment-sessions/hooks/useSessionCvList'
import DashboardPage from '@/presentation/features/dashboard/DashboardPage'
import {
  DEFAULT_FILTER_STATE,
  SESSION_CV_DEFAULT_FILTER_STATE,
} from '@/presentation/features/cv/cvHelpers'
import { type CVDetail, type CVFilterRequest } from '@/domain/models/CV'
import { Endpoints } from '@/shared/endpoints'

const { filterFetchMock } = vi.hoisted(() => ({
  filterFetchMock: vi.fn(),
}))

vi.mock('@/presentation/provider/RepositoriesProvider', () => ({
  useRepository: () => ({
    cvRepository: {
      filter: (
        body: CVFilterRequest,
        options?: Record<string, unknown>,
      ) =>
        useQuery({
          queryKey: [Endpoints.CV.FILTER, 'POST', body],
          queryFn: () => filterFetchMock(body),
          ...(options as object),
        }),
    },
  }),
}))

vi.mock('@/presentation/provider/auth/auth-provider', () => ({
  useAuth: () => ({
    user: { id: 'hr-1', role: { id: 3, name: 'hr' }, fullname: 'HR Test' },
  }),
}))

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    className,
  }: {
    children: ReactNode
    className?: string
  }) => <a className={className}>{children}</a>,
}))

vi.mock(
  '@/presentation/features/dashboard/components/HrDashboard',
  () => ({
    default: () => <div data-testid="lazy-hr-dashboard">Mock HR Dashboard</div>,
  }),
)

function createWrapper(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
  }
}

describe('Phase 3-4 modularized components and hooks', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('TagInput adds comma-separated tags cleanly without case duplicates, removes via button and Backspace', () => {
    const onChange = vi.fn()
    render(
      <TagInput
        id="skills-input"
        values={['Python']}
        onChange={onChange}
        placeholder="Nhập kỹ năng"
      />,
    )

    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: 'python, React, TypeScript' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(onChange).toHaveBeenCalledWith(['Python', 'React', 'TypeScript'])

    fireEvent.click(screen.getByRole('button', { name: 'Xóa Python' }))
    expect(onChange).toHaveBeenLastCalledWith([])

    fireEvent.change(input, { target: { value: '' } })
    fireEvent.keyDown(input, { key: 'Backspace' })
    expect(onChange).toHaveBeenLastCalledWith([])
  })

  it('Select notifies onChange when option is changed', () => {
    const onChange = vi.fn()
    render(
      <Select<'a' | 'b'>
        id="sample-select"
        ariaLabel="Chọn giá trị"
        value="a"
        defaultValue="a"
        options={['a', 'b']}
        labels={{ a: 'Mục A', b: 'Mục B' }}
        onChange={onChange}
      />,
    )

    fireEvent.change(screen.getByLabelText('Chọn giá trị'), {
      target: { value: 'b' },
    })
    expect(onChange).toHaveBeenCalledWith('b')
  })

  it('useSessionCvList deduplicates basic CVs, resets page on filter change, and applies local status transitions', async () => {
    const basicItems: Partial<CVDetail>[] = [
      {
        id: 'cv-1',
        title: 'Nguyen Van A',
        status: 'ACTIVE',
        summary: 'Summary from basic expand',
      },
      {
        id: 'cv-2',
        title: 'Tran Thi B',
        status: 'ACTIVE',
        summary: 'Basic summary B',
      },
      {
        id: 'cv-1',
        title: 'Nguyen Van A Duplicate',
        status: 'ACTIVE',
        summary: 'Summary from basic expand',
      },
    ]
    filterFetchMock.mockImplementation(async (body: CVFilterRequest) => {
      if (body.expand === 'full') {
        return {
          data: [
            {
              id: 'cv-1',
              title: 'Nguyen Van A',
              status: 'ACTIVE',
              summary: null,
              files: [],
              work_experiences: [],
              educations: [],
              projects: [],
              certificates: [],
              skills: [],
              languages: [],
            },
            {
              id: 'cv-2',
              title: 'Tran Thi B',
              status: 'ACTIVE',
              summary: 'Full hydration summary (ignored in list)',
              files: [],
              work_experiences: [],
              educations: [],
              projects: [],
              certificates: [],
              skills: [],
              languages: [],
            },
          ],
          pagination: { total: 2, page: 1, page_size: 10 },
        }
      }
      return {
        data: basicItems,
        pagination: { total: 3, page: 1, page_size: 10 },
      }
    })

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const sessionsQueryKey = ['sessions', 'list'] as const

    const { result } = renderHook(
      () =>
        useSessionCvList({
          activeSessionId: 'sess-1',
          sessionsQueryKey,
        }),
      { wrapper: createWrapper(client) },
    )

    await waitFor(() => {
      expect(result.current.sessionCvs).toHaveLength(2)
    })
    await waitFor(() => {
      expect(result.current.sessionCvs[0]?.summary).toBe(
        'Summary from basic expand',
      )
      expect(result.current.sessionCvs[1]?.summary).toBe('Basic summary B')
    })
    expect(result.current.totalCvs).toBe(3)

    act(() => {
      result.current.setCvPage(3)
      result.current.handleCvFiltersChange({
        ...DEFAULT_FILTER_STATE,
        search: 'Nguyen',
      })
    })
    expect(result.current.cvPage).toBe(1)
    expect(result.current.cvFilters.search).toBe('Nguyen')

    act(() => {
      result.current.resetCvFilters()
    })
    expect(result.current.cvFilters).toEqual(SESSION_CV_DEFAULT_FILTER_STATE)
    expect(result.current.cvPage).toBe(1)

    await waitFor(() => {
      expect(result.current.sessionCvs).toHaveLength(2)
    })

    act(() => {
      result.current.applyCvChangeLocally(['cv-1'], 'PASSED_CV')
    })

    await waitFor(() => {
      expect(result.current.sessionCvs.map((cv) => cv.id)).toEqual(['cv-2'])
    })
    expect(result.current.totalCvs).toBe(1)
  })

  it('DashboardPage blocks unauthorized sections and resolves lazy role dashboard inside Suspense', async () => {
    render(<DashboardPage section="admin" />)
    expect(screen.getByText('Về tổng quan')).toBeTruthy()

    cleanup()

    render(<DashboardPage section="overview" />)
    expect(screen.getByRole('status')).toBeTruthy()
    await waitFor(() => {
      expect(screen.getByTestId('lazy-hr-dashboard')).toBeTruthy()
    })
  })
})
