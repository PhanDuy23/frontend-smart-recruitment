import { useState, useEffect, useCallback } from 'react'
import type {
  JobDescription,
  CreateJdInput,
} from '@/domain/models/JobDescription'
import { toast } from 'sonner'

const STORAGE_KEY = 'smart_recruitment_mock_jds_v2'

const INITIAL_MOCK_JDS: JobDescription[] = [
  {
    id: 'jd-fe-01',
    title: 'Senior Frontend Engineer (React/TypeScript)',
    department: 'Kỹ thuật phần mềm',
    location: 'Hà Nội (Hybrid)',
    headcount: 2,
    status: 'active',
    deadline: '15/11/2026',
    createdAt: '2026-10-25T08:30:00Z',
    description:
      'Chịu trách nhiệm thiết kế kiến trúc và phát triển giao diện Web Application cho hệ thống Smart Recruitment. Phối hợp với Backend Engineer để tích hợp API, xây dựng module lọc CV thời gian thực và tối ưu UX.',
    requirements: {
      skills:
        'React, TypeScript, Tailwind CSS, TanStack Query, Next.js, Clean Architecture',
      experience:
        'Tối thiểu 3 năm kinh nghiệm lập trình Frontend React & TypeScript. Nắm chắc Component Lifecycle, State Management và Performance Optimization.',
      languages: 'Tiếng Anh đọc hiểu tài liệu kỹ thuật và giao tiếp tốt',
    },
    notes:
      'Ưu tiên ứng viên có kinh nghiệm làm việc với hệ thống SaaS tuyển dụng. Chế độ làm việc linh hoạt 2 ngày remote/tuần.',
    totalApplications: 18,
    matchedCandidatesCount: 12,
    hiringManager: 'Nguyễn Văn Quản Lý (HM)',
  },
  {
    id: 'jd-ai-02',
    title: 'AI / LLM Application Engineer',
    department: 'Trí tuệ nhân tạo (AI Lab)',
    location: 'Hà Nội',
    headcount: 3,
    status: 'active',
    deadline: '30/11/2026',
    createdAt: '2026-10-26T09:15:00Z',
    description:
      'Xây dựng các pipeline trích xuất dữ liệu tự động từ CV đa định dạng (PDF/Docx), phát triển hệ thống RAG và Matching Engine kết nối ứng viên với JD phù hợp.',
    requirements: {
      skills:
        'Python, FastAPI, LangChain, Vector Database (Qdrant/Milvus), Docker, OpenAI / Ollama APIs',
      experience:
        'Từ 2+ năm kinh nghiệm phát triển ứng dụng AI/NLP hoặc Python Backend. Nắm vững kỹ thuật Prompt Engineering, Chunking và Semantic Search.',
      languages: 'Tiếng Anh thành thạo (IELTS 6.5+ hoặc tương đương)',
    },
    notes:
      'Ứng viên có thể onboard sớm trong tháng 11. Mức lương cạnh tranh theo năng lực và thưởng dự án.',
    totalApplications: 25,
    matchedCandidatesCount: 19,
    hiringManager: 'Trần Thị Trưởng Lab (HM)',
  },
  {
    id: 'jd-pm-03',
    title: 'Product Manager (HRTech & AI)',
    department: 'Quản trị sản phẩm (Product)',
    location: 'Hồ Chí Minh',
    headcount: 1,
    status: 'draft',
    deadline: '20/12/2026',
    createdAt: '2026-10-27T10:00:00Z',
    description:
      'Định hình tầm nhìn và lộ trình phát triển sản phẩm tuyển dụng thông minh. Thu thập yêu cầu từ Hiring Managers, thiết kế user flow và quản lý backlog phát triển tính năng.',
    requirements: {
      skills:
        'Product Discovery, Wireframing, Agile/Scrum, User Interview, Data Analytics',
      experience:
        'Ít nhất 3 năm kinh nghiệm ở vị trí Product Owner/Manager trong mảng HRTech hoặc B2B SaaS.',
      languages: 'Tiếng Anh lưu loát làm việc với đối tác quốc tế',
    },
    notes:
      'Phiên tuyển dụng dự kiến kích hoạt chính thức trong tuần tới sau khi chốt ngân sách.',
    totalApplications: 0,
    matchedCandidatesCount: 0,
    hiringManager: 'Lê Minh Giám Đốc SP (HM)',
  },
]

export function useJdManagement() {
  const [jds, setJds] = useState<JobDescription[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        return JSON.parse(stored)
      }
    } catch {
      // Fallback
    }
    return INITIAL_MOCK_JDS
  })

  // Sync state to local storage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(jds))
    } catch {
      // Ignore storage errors
    }
  }, [jds])

  const createJd = useCallback((input: CreateJdInput) => {
    const newJd: JobDescription = {
      id: `jd-${Date.now().toString(36)}`,
      title: input.title.trim(),
      department: input.department?.trim() || 'Kỹ thuật phần mềm',
      location: input.location?.trim() || 'Hà Nội (Hybrid)',
      headcount: input.headcount || 1,
      status: input.status || 'active',
      deadline: input.deadline?.trim() || 'Không giới hạn',
      createdAt: new Date().toISOString(),
      description: input.description.trim(),
      requirements: {
        skills: input.skills.trim(),
        experience: input.experience.trim(),
        languages: input.languages.trim(),
      },
      notes: input.notes.trim(),
      totalApplications: 0,
      matchedCandidatesCount: 0,
      hiringManager: 'Quản lý tuyển dụng (HM)',
    }

    setJds((prev) => [newJd, ...prev])
    toast.success('Đã tạo JD phiên tuyển dụng thành công!')
    return newJd
  }, [])

  const deleteJd = useCallback((id: string) => {
    setJds((prev) => prev.filter((item) => item.id !== id))
    toast.success('Đã xóa JD phiên tuyển dụng!')
  }, [])

  const toggleJdStatus = useCallback((id: string) => {
    setJds((prev) =>
      prev.map((item) => {
        if (item.id === id) {
          const nextStatus = item.status === 'active' ? 'closed' : 'active'
          toast.success(
            nextStatus === 'active'
              ? 'Đã mở lại phiên tuyển dụng theo JD!'
              : 'Đã đóng phiên tuyển dụng!',
          )
          return { ...item, status: nextStatus }
        }
        return item
      }),
    )
  }, [])

  return {
    jds,
    createJd,
    deleteJd,
    toggleJdStatus,
  }
}
