import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import CVDetailModal from '@/presentation/features/cv/components/CVDetailModal'
import { type CVDetail } from '@/domain/models/CV'

const { getCvDetailMock } = vi.hoisted(() => ({
  getCvDetailMock: vi.fn(),
}))

const mockRepos = vi.hoisted(() => ({
  cvRepository: {
    getCvDetail: getCvDetailMock,
    updateCvStatus: vi.fn(),
    updateCvNote: vi.fn(),
    updateInterviewSchedule: vi.fn(),
    downloadCvFile: vi.fn(),
    getCvFileDownloadUrl: vi.fn(() => ''),
  },
}))

vi.mock('@/presentation/provider/RepositoriesProvider', () => ({
  useRepository: () => mockRepos,
}))

vi.mock('@/presentation/provider/auth/auth-provider', () => ({
  useAuth: () => ({
    user: { id: 'int-1', role: { name: 'technical_interviewer' } },
  }),
}))

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

it('renders CVDetailModal safely on a basic CV row before getCvDetail hydrates arrays', async () => {
  const basicCv = {
    id: 'cv-basic-1',
    title: 'QA/QC Tester',
    status: 'CV_PASSED',
    processing_status: 'COMPLETED',
    candidate: {
      id: 'cand-1',
      full_name: 'PHẠM THẢO VY',
      email: 'vy@example.com',
    },
  } as unknown as CVDetail

  getCvDetailMock.mockResolvedValue({
    ...basicCv,
    skills: [
      {
        cv_skill_id: 'cs-1',
        skill_id: 's-1',
        name: 'Playwright',
        skill_type: 'HARD',
        proficiency: 'INTERMEDIATE',
        months_of_experience: 12,
      },
    ],
    work_experiences: [],
    educations: [],
    projects: [],
    certificates: [],
    languages: [],
    files: [],
  })

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={queryClient}>
      <CVDetailModal
        cv={basicCv}
        isOpen={true}
        onClose={() => {}}
        statusStage="interview"
        readOnly={true}
      />
    </QueryClientProvider>,
  )

  expect(screen.getAllByText('PHẠM THẢO VY').length).toBeGreaterThan(0)
  expect(await screen.findByText('Playwright')).toBeTruthy()
  expect(getCvDetailMock).toHaveBeenCalledWith('cv-basic-1')
})
