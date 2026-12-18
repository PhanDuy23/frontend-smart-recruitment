import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { JdCvMatchModal } from '@/presentation/features/cv/components/JdCvMatchModal'
import { SessionCvTable } from '@/presentation/features/recruitment-sessions/components/SessionCvTable'
import type { CVDetail } from '@/domain/models/CV'

import { computePairHighlights } from '@/presentation/features/cv/utils/jdCvMatchHighlight'

function makeCv(overrides?: Partial<CVDetail>): CVDetail {
  return {
    id: 'cv-1',
    created_at: '2026-12-12T00:00:00Z',
    updated_at: '2026-12-12T00:00:00Z',
    title: 'Backend Developer',
    summary: 'Python & FastAPI developer',
    processing_status: 'completed',
    status: 'ACTIVE',
    candidate: {
      id: 'cand-1',
      created_at: '2026-12-12T00:00:00Z',
      updated_at: '2026-12-12T00:00:00Z',
      full_name: 'Nguyễn Văn A',
      email: 'nva@example.com',
      phone_number: '0901234567',
      address: null,
      gender: null,
      date_of_birth: null,
      linked_in_url: null,
      github_url: null,
      portfolio_url: null,
    },
    cv_level: null,
    files: [],
    work_experiences: [],
    educations: [],
    projects: [],
    certificates: [],
    skills: [],
    languages: [],
    jd_match: {
      jd_id: 'jd-1',
      recruitment_session_id: 'sess-1',
      score: 0.785,
      aggregate: 'mean',
      pair_count: 4,
      pairs: [
        {
          pair: 'description_profile',
          similarity: 0.81,
          included_in_aggregate: true,
          jd_content: 'JD backend description',
          cv_content: 'CV backend summary',
        },
        {
          pair: 'skills_skills',
          similarity: 0.88,
          included_in_aggregate: true,
          jd_content: 'Python, PostgreSQL',
          cv_content: 'Python, FastAPI, PostgreSQL',
        },
        {
          pair: 'requirements_experience',
          similarity: 0.75,
          included_in_aggregate: true,
          jd_content: '2+ years backend',
          cv_content: '3 years at Fintech Corp',
        },
        {
          pair: 'requirements_project',
          similarity: 0.7,
          included_in_aggregate: true,
          jd_content: 'Microservices project',
          cv_content: 'Payment gateway service',
        },
      ],
    },
    ...overrides,
  }
}

afterEach(() => {
  cleanup()
})

it('renders standalone JD-CV comparison window with 4 vector pairs and actions', () => {
  const cv = makeCv()
  const onClose = vi.fn()
  const onOpenCvDetail = vi.fn()

  render(
    <JdCvMatchModal
      cv={cv}
      isOpen={true}
      onClose={onClose}
      sessionTitle="Backend Engineer"
      onOpenCvDetail={onOpenCvDetail}
    />,
  )

  expect(screen.getByRole('dialog')).toBeTruthy()
  expect(screen.getByText('So sánh độ khớp JD ↔ CV')).toBeTruthy()
  expect(screen.getByText(/78\.5% · Trung bình \(4\/4 cặp\)/)).toBeTruthy()
  expect(screen.getByText('Mô tả JD ↔ Hồ sơ tổng quan')).toBeTruthy()
  expect(screen.getByText('Kỹ năng yêu cầu ↔ Kỹ năng CV')).toBeTruthy()
  expect(screen.getByText('Yêu cầu JD ↔ Kinh nghiệm nổi bật nhất')).toBeTruthy()
  expect(screen.getByText('Yêu cầu JD ↔ Dự án nổi bật nhất')).toBeTruthy()
  expect(screen.getAllByRole('button', { expanded: false })).toHaveLength(4)
  expect(screen.queryByText('Payment gateway service')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Mở rộng tất cả' }))
  expect(screen.getAllByRole('button', { expanded: true })).toHaveLength(4)
  expect(
    screen.getByText((_, node) => node?.textContent === 'JD backend description'),
  ).toBeTruthy()
  expect(screen.getByText('Payment gateway service')).toBeTruthy()

  const marks = document.querySelectorAll('mark')
  const highlightedTexts = Array.from(marks).map((m) => m.textContent)
  expect(highlightedTexts).toContain('backend')
  expect(highlightedTexts).toContain('Python')
  expect(highlightedTexts).toContain('PostgreSQL')
  expect(screen.getByText('Trùng khớp (1):')).toBeTruthy()
  expect(screen.getByText('Trùng khớp (2):')).toBeTruthy()
  expect(
    screen.getAllByText(
      'Không có từ khóa trùng nguyên văn — khớp theo ngữ nghĩa vector.',
    ).length,
  ).toBe(2)

  // Toggle highlighting off and back on
  const toggleBtn = screen.getByRole('button', { name: 'Bôi màu trùng khớp' })
  fireEvent.click(toggleBtn)
  expect(document.querySelectorAll('mark').length).toBe(0)
  fireEvent.click(toggleBtn)
  expect(document.querySelectorAll('mark').length).toBe(marks.length)

  fireEvent.click(screen.getByRole('button', { name: 'Xem hồ sơ đầy đủ' }))
  expect(onOpenCvDetail).toHaveBeenCalledWith(cv)

  fireEvent.click(screen.getAllByRole('button', { name: 'Đóng' })[1])
  expect(onClose).toHaveBeenCalledTimes(1)
})

it('highlights overlapping Vietnamese phrases and tech tokens while ignoring labels and stopwords', () => {
  const result = computePairHighlights(
    'Kỹ năng yêu cầu: Node.js, C++, Hệ thống phân tán\nMô tả: Xây dựng và tối ưu hiệu năng với Docker',
    'Kỹ năng: Node.js (24 tháng, proven), Docker (12 tháng)\nMô tả: Thiết kế hệ thống phân tán bằng C++ và React',
  )

  expect(result.matchedTerms).toEqual([
    'Node.js',
    'C++',
    'Hệ thống phân tán',
    'Docker',
  ])
  expect(
    result.jdSegments.filter((s) => s.matched).map((s) => s.text),
  ).toEqual(['Node.js', 'C++', 'Hệ thống phân tán', 'Docker'])
  expect(
    result.cvSegments.filter((s) => s.matched).map((s) => s.text),
  ).toEqual(['Node.js', 'Docker', 'hệ thống phân tán', 'C++'])
})

it('passes the original PDF attachment to the full CV detail view', () => {
  const cv = makeCv({
    files: [
      {
        id: 'file-1',
        created_at: '2026-12-12T00:00:00Z',
        updated_at: '2026-12-12T00:00:00Z',
        cv_id: 'cv-1',
        file_name: 'nguyen-van-a.pdf',
        file_path: 'cvs/nguyen-van-a.pdf',
        file_type: 'pdf',
        file_size: 102400,
        processing_status: 'completed',
        is_primary: true,
      },
    ],
  })

  const onOpenCvDetail = vi.fn()
  render(
    <JdCvMatchModal
      cv={cv}
      isOpen={true}
      onClose={vi.fn()}
      onOpenCvDetail={onOpenCvDetail}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Xem hồ sơ đầy đủ' }))
  expect(onOpenCvDetail).toHaveBeenCalledTimes(1)
  expect(onOpenCvDetail).toHaveBeenCalledWith(cv)
})

it('opens JdCvMatchModal from SessionCvTable match badge without opening CVDetailModal', () => {
  const cv = makeCv()
  const onOpenCvModal = vi.fn()
  const onOpenJdMatchModal = vi.fn()

  render(
    <SessionCvTable
      cvs={[cv]}
      totalCvs={1}
      loadingCvs={false}
      page={1}
      pageSize={10}
      onPageChange={vi.fn()}
      onPageSizeChange={vi.fn()}
      sortField="jd_cv_similarity"
      sortOrder="desc"
      onSort={vi.fn()}
      onOpenCvModal={onOpenCvModal}
      onOpenJdMatchModal={onOpenJdMatchModal}
      onOpenStatusModal={vi.fn()}
    />,
  )

  const matchBtn = screen.getByTitle(/Xem chi tiết so sánh JD–CV/)
  fireEvent.click(matchBtn)

  expect(onOpenJdMatchModal).toHaveBeenCalledWith(cv)
  expect(onOpenCvModal).not.toHaveBeenCalled()
})
