import { useState } from 'react'
import Sidebar from '@/presentation/components/Sidebar'
import UploadCvModal from '@/presentation/components/UploadCvModal'
import CVFilterBar from './components/CVFilterBar'
import CandidateCard, { type Candidate } from './components/CandidateCard'
import { toast } from 'sonner'

// Mock Data chuẩn theo hình ảnh đính kèm của người dùng
const MOCK_CANDIDATES: Candidate[] = [
  {
    id: 'cv-1',
    code: '388',
    fullName: 'DANG QUYNH ANH',
    isNew: true,
    level: 'Senior',
    roleTitle: 'Data Scientist',
    moreRolesCount: 4,
    university: 'Hanoi University of Science, Vietnam National University',
    yearsOfExperience: 8,
    skills: [
      'Large Language Models',
      'SQL',
      'Machine Learning',
      'Scikit-learn',
      'PyTorch',
      'TensorFlow',
    ],
    moreSkillsCount: 25,
    recentCompanies: [
      'Atrae, Inc - Japan',
      'VPBank - Enterprise Data & Analytics Division',
    ],
    summary:
      'Chuyên gia Dữ liệu với hơn 5 năm kinh nghiệm trong lĩnh vực AI và Data Science, đã thiết kế và triển khai nhiều hệ thống thông minh tại các công ty lớn như VPBank và MOMO. Sở hữu chứng chỉ MLOps và trình độ tiếng Anh cao với TOEIC 870.',
    aiScore: 84,
    updatedAt: '11/09/2026 14:01',
  },
  {
    id: 'cv-2',
    code: '289',
    fullName: 'TIEN TRUNG NGUYEN',
    isNew: true,
    level: 'Leader',
    roleTitle: 'Project Manager',
    moreRolesCount: 1,
    university: 'HANOI UNIVERSITY OF SCIENCE AND TECHNOLOGY',
    yearsOfExperience: 11,
    skills: [
      'AWS',
      'Docker',
      'Git',
      'Ruby on Rails',
      'JavaScript',
      'System Design',
    ],
    moreSkillsCount: 13,
    recentCompanies: ['Mylong', 'Sun~ Inc'],
    summary:
      'Lập trình viên Ruby on Rails với hơn 7 năm kinh nghiệm, chuyên thiết kế kiến trúc hệ thống và tích hợp dịch vụ trên AWS. Đã lãnh đạo nhiều dự án lớn trong lĩnh vực y tế và giao hàng, sở hữu chứng chỉ AWS và Scrum Master.',
    aiScore: 79,
    updatedAt: '26/08/2026 14:37',
  },
  {
    id: 'cv-3',
    code: '157',
    fullName: 'LE HUY DU',
    isNew: true,
    level: 'Leader',
    roleTitle: 'Software Engineer',
    moreRolesCount: 3,
    university: 'Academy of Cryptography Techniques',
    yearsOfExperience: 7,
    skills: [
      'Blockchain Development',
      'GitHub',
      'React',
      'Next.js',
      'Node.js',
      'NestJS',
    ],
    moreSkillsCount: 31,
    recentCompanies: ['Sun* Inc.', 'Ekotek'],
    summary:
      'Kỹ sư Blockchain với hơn 5 năm kinh nghiệm phát triển ứng dụng phi tập trung và tối ưu dịch vụ backend. Đã tham gia nhiều dự án lớn như DEX, NFT Marketplace và giải pháp bảo mật dữ liệu doanh nghiệp.',
    aiScore: 79,
    updatedAt: '20/08/2026 09:15',
  },
]

export default function CVHubPage() {
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [candidates, setCandidates] = useState<Candidate[]>(MOCK_CANDIDATES)

  const filteredCandidates = candidates.filter((c) => {
    const q = searchQuery.toLowerCase()
    return (
      c.fullName.toLowerCase().includes(q) ||
      c.code.includes(q) ||
      c.roleTitle.toLowerCase().includes(q) ||
      c.skills.some((s) => s.toLowerCase().includes(q)) ||
      c.summary.toLowerCase().includes(q)
    )
  })

  const handleToggleStar = (_id: string) => {
    toast.success('Đã lưu ứng viên vào danh sách yêu thích!')
  }

  const handleDownload = (_id: string) => {
    toast.info('Đang tải hồ sơ CV...')
  }

  const handleShare = (_id: string) => {
    navigator.clipboard.writeText(window.location.href)
    toast.success('Đã sao chép liên kết hồ sơ!')
  }

  const handleDelete = (id: string) => {
    setCandidates((prev) => prev.filter((c) => c.id !== id))
    toast.success('Đã xóa hồ sơ CV khỏi hệ thống!')
  }

  const handleViewDetails = (id: string) => {
    toast.info(`Xem chi tiết ứng viên ID: ${id}`)
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 font-sans text-slate-900">
      {/* Sidebar navigation */}
      <Sidebar onOpenUploadModal={() => setIsUploadModalOpen(true)} />

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-y-auto">
        <main className="flex-1 space-y-5 p-6 md:p-8">
          {/* Candidates Found Header & Search/Filter */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-500">
                <span className="font-bold text-slate-800">
                  {filteredCandidates.length * 10}
                </span>{' '}
                candidates found
              </h2>
            </div>

            <CVFilterBar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onUploadJD={() =>
                toast.info('Chức năng Upload JD đang phát triển')
              }
              totalCount={filteredCandidates.length}
            />
          </div>

          {/* Candidates List */}
          <div className="space-y-4 pt-2">
            {filteredCandidates.length > 0 ? (
              filteredCandidates.map((candidate) => (
                <CandidateCard
                  key={candidate.id}
                  candidate={candidate}
                  onToggleStar={handleToggleStar}
                  onDownload={handleDownload}
                  onShare={handleShare}
                  onDelete={handleDelete}
                  onViewDetails={handleViewDetails}
                />
              ))
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                  <svg
                    className="h-6 w-6"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </div>
                <h4 className="mt-3 text-sm font-bold text-slate-800">
                  Không tìm thấy ứng viên phù hợp
                </h4>
                <p className="mt-1 text-xs text-slate-500">
                  Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc
                </p>
              </div>
            )}
          </div>

          {/* Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200/80 pt-6 text-xs text-slate-500">
            <div>
              Showing <span className="font-bold text-slate-800">10</span> /{' '}
              <span className="font-bold text-slate-800">323</span> candidates
            </div>

            {/* Page numbers */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                disabled
              >
                &lt;
              </button>
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 font-bold text-white shadow-sm shadow-blue-500/30"
              >
                1
              </button>
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50"
              >
                2
              </button>
              <span className="px-1 text-slate-400">...</span>
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 hover:bg-slate-50"
              >
                33
              </button>
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              >
                &gt;
              </button>
            </div>

            {/* Rows per page */}
            <div className="flex items-center gap-2">
              <span>Rows per page:</span>
              <select className="rounded-lg border border-slate-200 bg-white px-2 py-1 font-semibold text-slate-800 shadow-sm focus:outline-none">
                <option>10</option>
                <option>20</option>
                <option>50</option>
              </select>
            </div>
          </div>
        </main>
      </div>

      {/* Upload CV Modal */}
      <UploadCvModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onSuccess={() => {
          // Callback after successful upload
        }}
      />
    </div>
  )
}
