import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import {
  CvUploadQueueProvider,
  useCvUploadQueue,
} from '@/presentation/provider/cv-upload/CvUploadQueueContext'
import type { ReactNode } from 'react'
import type { AxiosProgressEvent } from 'axios'

// Mock HttpClient
const postSpy = vi.fn()

vi.mock('@/infrastructure/http/HttpClient', () => ({
  default: {
    getAxiosInstance: () => ({
      post: postSpy,
    }),
  },
}))

// Mock sonner toast
vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}))

// Mock tanstack queryClient
vi.mock(
  '@/presentation/provider/integrations/tanstack-query/root-provider',
  () => ({
    queryClient: {
      invalidateQueries: vi.fn(),
    },
  }),
)

describe('CvUploadQueueContext', () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <CvUploadQueueProvider>{children}</CvUploadQueueProvider>
  )

  beforeEach(() => {
    postSpy.mockReset()
  })

  it('adds files to the queue with queued status and calculates initial stats', () => {
    // Giữ post pending để không lập tức hoàn thành
    postSpy.mockReturnValue(new Promise(() => {}))

    const { result } = renderHook(() => useCvUploadQueue(), { wrapper })

    const file1 = new File(['content1'], 'cv1.pdf', { type: 'application/pdf' })
    const file2 = new File(['content2'], 'cv2.pdf', { type: 'application/pdf' })

    act(() => {
      result.current.enqueueFiles([file1, file2])
    })

    expect(result.current.tasks).toHaveLength(2)
    expect(result.current.tasks[0].fileName).toBe('cv1.pdf')
    expect(result.current.tasks[1].fileName).toBe('cv2.pdf')
    expect(result.current.isTrackerOpen).toBe(true)
    expect(result.current.stats.total).toBe(2)
  })

  it('updates upload progress and transitions to processing when upload reaches 100%', async () => {
    let capturedOnProgress: ((e: AxiosProgressEvent) => void) | undefined

    postSpy.mockImplementation((_url, _data, config) => {
      capturedOnProgress = config?.onUploadProgress
      return new Promise(() => {}) // pending
    })

    const { result } = renderHook(() => useCvUploadQueue(), { wrapper })
    const file = new File(['hello world'], 'candidate.pdf', {
      type: 'application/pdf',
    })

    act(() => {
      result.current.enqueueFiles([file])
    })

    // Khi worker bốc task, status chuyển sang uploading
    expect(result.current.tasks[0].status).toBe('uploading')

    // Giả lập tiến trình upload byte 50%
    act(() => {
      capturedOnProgress?.({
        loaded: 50,
        total: 100,
        bytes: 50,
        lengthComputable: true,
      } as AxiosProgressEvent)
    })
    expect(result.current.tasks[0].uploadProgress).toBe(50)
    expect(result.current.tasks[0].status).toBe('uploading')

    // Giả lập tiến trình upload byte 100% -> Chuyển sang "processing" (AI trích xuất)
    act(() => {
      capturedOnProgress?.({
        loaded: 100,
        total: 100,
        bytes: 100,
        lengthComputable: true,
      } as AxiosProgressEvent)
    })
    expect(result.current.tasks[0].uploadProgress).toBe(100)
    expect(result.current.tasks[0].status).toBe('processing')
  })

  it('marks task as completed when API resolves successfully', async () => {
    postSpy.mockResolvedValueOnce({
      data: { cv_id: '123', status: 'success' },
    })

    const { result } = renderHook(() => useCvUploadQueue(), { wrapper })
    const file = new File(['pdf-body'], 'cv.pdf', { type: 'application/pdf' })

    await act(async () => {
      result.current.enqueueFiles([file])
    })

    expect(result.current.tasks[0].status).toBe('completed')
    expect(result.current.stats.completed).toBe(1)
  })

  it('marks task as failed with error message when API fails and supports retry', async () => {
    postSpy.mockRejectedValueOnce({
      response: {
        data: {
          detail: 'Gemini extraction failed.',
        },
      },
    })

    const { result } = renderHook(() => useCvUploadQueue(), { wrapper })
    const file = new File(['pdf-body'], 'bad_cv.pdf', {
      type: 'application/pdf',
    })

    await act(async () => {
      result.current.enqueueFiles([file])
    })

    expect(result.current.tasks[0].status).toBe('failed')
    expect(result.current.tasks[0].errorMessage).toBe(
      'Gemini extraction failed.',
    )
    expect(result.current.stats.failed).toBe(1)

    // Thử lại (retry)
    postSpy.mockReturnValue(new Promise(() => {}))
    act(() => {
      result.current.retryTask(result.current.tasks[0].id)
    })

    expect(result.current.tasks[0].retryCount).toBe(1)
  })

  it('allows clearing completed tasks from the queue', async () => {
    postSpy.mockResolvedValueOnce({ data: { success: true } })

    const { result } = renderHook(() => useCvUploadQueue(), { wrapper })
    const file = new File(['content'], 'cv.pdf', { type: 'application/pdf' })

    await act(async () => {
      result.current.enqueueFiles([file])
    })

    expect(result.current.tasks).toHaveLength(1)
    expect(result.current.tasks[0].status).toBe('completed')

    act(() => {
      result.current.clearCompleted()
    })

    expect(result.current.tasks).toHaveLength(0)
  })
})
