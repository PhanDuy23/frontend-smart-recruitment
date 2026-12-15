import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Endpoints } from '@/shared/endpoints'
import { queryKeys } from '@/shared/queryKeys'

const { getMock, postMock } = vi.hoisted(() => ({
  getMock: vi.fn(),
  postMock: vi.fn(),
}))

vi.mock('@/infrastructure/http/HttpClient', () => ({
  default: {
    getAxiosInstance: () => ({
      get: getMock,
      post: postMock,
    }),
  },
}))

import { cvApi } from '@/infrastructure/services/cvApi'
import { processIntelligenceApi } from '@/infrastructure/services/processIntelligenceApi'
import { usersApi } from '@/infrastructure/services/usersApi'

beforeEach(() => {
  getMock.mockReset()
  postMock.mockReset()
})

describe('Phase 2 data layer services & queryKeys', () => {
  it('cvApi.filterAllPages returns page 1 when total fits within page_size', async () => {
    postMock.mockResolvedValueOnce({
      data: {
        success: true,
        data: [{ id: 'cv-1' }, { id: 'cv-2' }],
        pagination: { total: 2, page: 1, page_size: 100 },
      },
    })

    const result = await cvApi.filterAllPages({ page_size: 100 })
    expect(result).toHaveLength(2)
    expect(postMock).toHaveBeenCalledTimes(1)
  })

  it('cvApi.filterAllPages fetches pages 2..maxPages in parallel and honors maxPages cap', async () => {
    postMock.mockImplementation(async (_url: string, body: { page: number }) => ({
      data: {
        success: true,
        data: [{ id: `cv-p${body.page}` }],
        pagination: { total: 950, page: body.page, page_size: 100 },
      },
    }))

    const result = await cvApi.filterAllPages({ page_size: 100 }, undefined, 3)
    expect(postMock).toHaveBeenCalledTimes(3)
    expect(result.map((item) => item.id)).toEqual(['cv-p1', 'cv-p2', 'cv-p3'])
  })

  it('usersApi.listInterviewers supports both items wrapper and array response shapes', async () => {
    getMock.mockResolvedValueOnce({
      data: {
        data: {
          items: [
            { id: '1', fullname: 'Tech Lead', email: 'tl@ex.com', role: 'technical_interviewer' },
            { id: '2', fullname: 'HR', email: 'hr@ex.com', role: 'hr' },
          ],
        },
      },
    })

    const fromItems = await usersApi.listInterviewers()
    expect(fromItems).toEqual([
      { id: '1', fullname: 'Tech Lead', email: 'tl@ex.com' },
    ])

    getMock.mockResolvedValueOnce({
      data: {
        data: [
          {
            id: '3',
            fullname: null,
            email: 'pv@ex.com',
            role: { name: 'Phỏng vấn viên' },
          },
          { id: '4', fullname: 'Admin', email: 'ad@ex.com', role: { value: 'admin' } },
        ],
      },
    })

    const fromArray = await usersApi.listInterviewers()
    expect(fromArray).toEqual([
      { id: '3', fullname: 'pv@ex.com', email: 'pv@ex.com' },
    ])
  })

  it('processIntelligenceApi delegates operations, handoff, and investigation endpoints', async () => {
    getMock.mockResolvedValue({ data: { data: { ok: true } } })
    postMock.mockResolvedValue({ data: { accepted: true } })

    expect(await processIntelligenceApi.getOperations()).toEqual({ ok: true })
    expect(getMock).toHaveBeenCalledWith(
      'api/v1/process-intelligence/operations',
      { signal: undefined },
    )

    expect(await processIntelligenceApi.getHandoffPlan('sess-1')).toEqual({
      ok: true,
    })
    expect(getMock).toHaveBeenCalledWith(
      'api/v1/process-intelligence/operations/sess-1/handoff',
      { signal: undefined },
    )

    await processIntelligenceApi.confirmHandoff('sess-1', {
      hr_id: 'hr-2',
      version: 'v1',
      reviewed: true,
    })
    expect(postMock).toHaveBeenCalledWith(
      'api/v1/process-intelligence/operations/sess-1/handoff',
      { hr_id: 'hr-2', version: 'v1', reviewed: true },
    )

    await processIntelligenceApi.cancelInvestigation('run-9')
    expect(postMock).toHaveBeenCalledWith(
      'api/v1/process-intelligence/investigations/run-9/cancel',
    )
  })

  it('queryKeys.cvs keeps Endpoints.CV.FILTER as prefix for invalidateCvListCaches compatibility', () => {
    const keys = [
      queryKeys.cvs.archive('ALL'),
      queryKeys.cvs.interviewerDashboard(),
      queryKeys.cvs.interviewSchedule('interviewer'),
      queryKeys.cvs.availabilityOverlay(),
      queryKeys.cvs.offers('sess-1'),
    ]
    for (const key of keys) {
      expect(key[0]).toBe(Endpoints.CV.FILTER)
    }
  })
})
