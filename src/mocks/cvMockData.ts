export interface MockCVDetail {
  id: string
  tenant_id: string
  candidate_id: string
  title: string
  summary: string
  total_years_of_experience: number
  expected_salary: number
  currency: string
  level: string
  status: string
  processing_status: string
  candidate: {
    id: string
    full_name: string
    email: string
    phone_number: string
    address: string
    date_of_birth?: number | null
    gender: string
    linked_in_url?: string
    github_url?: string
    portfolio_url?: string
  }
  skills: Array<{
    id: string
    name: string
    skill_type: 'TECHNICAL' | 'SOFT'
    years_of_experience?: number | null
  }>
  languages: Array<{
    name: string
    proficiency: string
    certificate?: string
  }>
  work_experiences: Array<{
    id: string
    company_name: string
    position: string
    start_date: string
    end_date?: string | null
    is_current: boolean
    description: string
  }>
  educations: Array<{
    id: string
    institution_name: string
    degree: string
    field_of_study: string
    start_date: string
    end_date: string
    gpa?: number
  }>
  certificates: Array<{
    id: string
    name: string
    issuing_organization: string
    issue_date: string
    credential_url?: string
  }>
  projects: Array<{
    id: string
    name: string
    role: string
    description: string
    project_url?: string
    github_url?: string
  }>
  files: Array<{
    id: string
    file_name: string
    file_path: string
    file_size: number
    file_type: string
  }>
  created_at: number
  updated_at: number
}

export const mockCVDetails: Record<string, MockCVDetail> = {
  'fe-nguyen-van-a': {
    id: 'fe-nguyen-van-a',
    tenant_id: '00000000-0000-0000-0000-000000000000',
    candidate_id: 'cand-001',
    title: 'Senior Frontend Engineer',
    summary:
      'Frontend Engineer với hơn 3 năm kinh nghiệm thực chiến phát triển Single Page Applications và Enterprise Dashboards bằng React, Next.js, TypeScript. Đam mê tối ưu hóa hiệu năng web, kiến trúc Clean Architecture và trải nghiệm người dùng hiện đại.',
    total_years_of_experience: 3.5,
    expected_salary: 28000000,
    currency: 'VND',
    level: 'Senior',
    status: 'active',
    processing_status: 'completed',
    candidate: {
      id: 'cand-001',
      full_name: 'Nguyễn Văn A',
      email: 'nguyenvana.dev@gmail.com',
      phone_number: '0988 123 456',
      address: 'Cầu Giấy, Hà Nội, Việt Nam',
      date_of_birth: 883612800,
      gender: 'male',
      linked_in_url: 'https://linkedin.com/in/nguyenvana',
      github_url: 'https://github.com/nguyenvana-dev',
      portfolio_url: 'https://nguyenvana.tech',
    },
    skills: [
      {
        id: 's1',
        name: 'React',
        skill_type: 'TECHNICAL',
        years_of_experience: 3.5,
      },
      {
        id: 's2',
        name: 'TypeScript',
        skill_type: 'TECHNICAL',
        years_of_experience: 3,
      },
      {
        id: 's3',
        name: 'Next.js',
        skill_type: 'TECHNICAL',
        years_of_experience: 2.5,
      },
      {
        id: 's4',
        name: 'TailwindCSS',
        skill_type: 'TECHNICAL',
        years_of_experience: 3,
      },
      {
        id: 's5',
        name: 'Redux Toolkit',
        skill_type: 'TECHNICAL',
        years_of_experience: 2.5,
      },
      {
        id: 's6',
        name: 'TanStack Query',
        skill_type: 'TECHNICAL',
        years_of_experience: 2,
      },
      {
        id: 's7',
        name: 'Problem Solving',
        skill_type: 'SOFT',
        years_of_experience: 3.5,
      },
      {
        id: 's8',
        name: 'Team Leadership',
        skill_type: 'SOFT',
        years_of_experience: 1.5,
      },
    ],
    languages: [
      { name: 'Tiếng Việt', proficiency: 'Bản ngữ' },
      {
        name: 'Tiếng Anh',
        proficiency: 'Chuyên nghiệp (TOEIC 850)',
        certificate: 'TOEIC 850',
      },
    ],
    work_experiences: [
      {
        id: 'we1',
        company_name: 'Công ty Cổ phần Công nghệ FPT',
        position: 'Senior Frontend Developer',
        start_date: '2023-03-01',
        end_date: null,
        is_current: true,
        description:
          '- Chủ trì thiết kế kiến trúc Frontend cho hệ thống phân tích dữ liệu tuyển dụng ATS.\n- Tối ưu Core Web Vitals giúp cải thiện tốc độ tải trang 40%.\n- Hướng dẫn và review code cho 4 thành viên junior trong team.',
      },
      {
        id: 'we2',
        company_name: 'VNPAY Fintech Solutions',
        position: 'Frontend Developer',
        start_date: '2021-08-01',
        end_date: '2023-02-28',
        is_current: false,
        description:
          '- Xây dựng các tính năng thanh toán QR và cổng Merchant Portal.\n- Tích hợp chuẩn RESTful API và WebSocket cho dữ liệu giao dịch thời gian thực.',
      },
    ],
    educations: [
      {
        id: 'edu1',
        institution_name: 'Đại học Bách Khoa Hà Nội',
        degree: 'Kỹ sư Công nghệ Thông tin',
        field_of_study: 'Khoa học Máy tính',
        start_date: '2017-09-01',
        end_date: '2022-06-30',
        gpa: 3.42,
      },
    ],
    certificates: [
      {
        id: 'c1',
        name: 'Meta Front-End Developer Professional Certificate',
        issuing_organization: 'Coursera / Meta',
        issue_date: '2023-06-15',
        credential_url: 'https://coursera.org/verify/meta-fe',
      },
      {
        id: 'c2',
        name: 'AWS Certified Cloud Practitioner',
        issuing_organization: 'Amazon Web Services',
        issue_date: '2024-01-10',
        credential_url: 'https://aws.amazon.com/verification',
      },
    ],
    projects: [
      {
        id: 'p1',
        name: 'Smart ATS Recruitment Platform',
        role: 'Frontend Tech Lead',
        description:
          'Nền tảng tuyển dụng thông minh ứng dụng AI trích xuất và chấm điểm CV tự động. Xây dựng bằng React 19, Tailwind CSS v4, Dishka backend.',
        project_url: 'https://smart-recruitment-demo.com',
        github_url: 'https://github.com/nguyenvana/smart-recruitment',
      },
      {
        id: 'p2',
        name: 'Next.js E-Commerce UI Kit',
        role: 'Tác giả chính',
        description:
          'Bộ UI Kit mã nguồn mở với hơn 1.2k Github stars, hỗ trợ SSR, dynamic theming và accessibility WCAG 2.1.',
        github_url: 'https://github.com/nguyenvana/ecommerce-uikit',
      },
    ],
    files: [
      {
        id: 'f1',
        file_name: 'CV_NguyenVanA_Senior_Frontend.pdf',
        file_path:
          '/uploads/cvs/fe-nguyen-van-a/CV_NguyenVanA_Senior_Frontend.pdf',
        file_size: 1540200,
        file_type: 'application/pdf',
      },
    ],
    created_at: 1744540800,
    updated_at: 1744540800,
  },
}

export const mockCVList = [
  {
    id: 'fe-nguyen-van-a',
    candidate_id: 'cand-001',
    candidate_name: 'Nguyễn Văn A',
    role_title: 'Senior Frontend Engineer',
    level: 'Senior',
    years_of_experience: 3.5,
    skills: ['React', 'TypeScript', 'Next.js', 'TailwindCSS', 'Redux'],
    status: 'active',
    processing_status: 'completed',
    created_at: 1744540800,
    updated_at: 1744540800,
  },
  {
    id: 'be-tran-thi-b',
    candidate_id: 'cand-002',
    candidate_name: 'Trần Thị B',
    role_title: 'Python / Backend Developer',
    level: 'Middle',
    years_of_experience: 2.5,
    skills: ['Python', 'FastAPI', 'PostgreSQL', 'Docker', 'Redis'],
    status: 'active',
    processing_status: 'completed',
    created_at: 1744454400,
    updated_at: 1744454400,
  },
  {
    id: 'ai-le-quang-c',
    candidate_id: 'cand-003',
    candidate_name: 'Lê Quang C',
    role_title: 'AI / Machine Learning Engineer',
    level: 'Senior',
    years_of_experience: 4.0,
    skills: ['PyTorch', 'LLMs', 'LangChain', 'FastAPI', 'HuggingFace'],
    status: 'active',
    processing_status: 'completed',
    created_at: 1744368000,
    updated_at: 1744368000,
  },
  {
    id: 'fs-pham-minh-d',
    candidate_id: 'cand-004',
    candidate_name: 'Phạm Minh D',
    role_title: 'Fullstack Developer',
    level: 'Junior',
    years_of_experience: 1.5,
    skills: ['React', 'Node.js', 'Express', 'MongoDB', 'TailwindCSS'],
    status: 'draft',
    processing_status: 'completed',
    created_at: 1744281600,
    updated_at: 1744281600,
  },
]

/**
 * Trả về mock data chi tiết cho một CV ID bất kỳ để phục vụ kiểm thử giao diện
 */
export function getMockCVDetail(id: string): MockCVDetail {
  if (mockCVDetails[id]) {
    return mockCVDetails[id]
  }

  // Nếu id trùng với một item trong mockCVList
  const matched = mockCVList.find((c) => c.id === id)
  const candidateName = matched?.candidate_name || 'Ứng viên Mẫu'
  const roleTitle = matched?.role_title || 'Software Engineer'
  const level = matched?.level || 'Middle'
  const exp = matched?.years_of_experience || 2.5
  const skillsList = matched?.skills || ['React', 'TypeScript', 'Node.js']

  return {
    id,
    tenant_id: '00000000-0000-0000-0000-000000000000',
    candidate_id: `cand-${id}`,
    title: roleTitle,
    summary: `${roleTitle} với ${exp} năm kinh nghiệm thực chiến trong các dự án công nghệ. Khả năng tư duy giải quyết vấn đề tốt, thích nghi nhanh với công nghệ mới.`,
    total_years_of_experience: exp,
    expected_salary: 22000000,
    currency: 'VND',
    level,
    status: matched?.status || 'active',
    processing_status: 'completed',
    candidate: {
      id: `cand-${id}`,
      full_name: candidateName,
      email: `${candidateName.toLowerCase().replace(/[^a-z0-9]/g, '')}@example.com`,
      phone_number: '0912 345 678',
      address: 'Hà Nội, Việt Nam',
      date_of_birth: 915148800,
      gender: 'male',
      github_url: 'https://github.com/candidate-dev',
      linked_in_url: 'https://linkedin.com/in/candidate',
    },
    skills: skillsList.map((s, idx) => ({
      id: `sk-${idx}`,
      name: s,
      skill_type: 'TECHNICAL',
      years_of_experience: Math.max(1, exp - 0.5),
    })),
    languages: [
      { name: 'Tiếng Việt', proficiency: 'Bản ngữ' },
      { name: 'Tiếng Anh', proficiency: 'Giao tiếp tốt (TOEIC 750)' },
    ],
    work_experiences: [
      {
        id: `we-${id}-1`,
        company_name: 'Tech Solutions Corporation',
        position: roleTitle,
        start_date: '2023-01-01',
        end_date: null,
        is_current: true,
        description:
          '- Phụ trách nghiên cứu và phát triển sản phẩm theo mô hình Agile/Scrum.\n- Tối ưu hóa hiệu năng và chất lượng mã nguồn.',
      },
    ],
    educations: [
      {
        id: `edu-${id}-1`,
        institution_name: 'Đại học Quốc gia Hà Nội',
        degree: 'Cử nhân',
        field_of_study: 'Công nghệ Thông tin',
        start_date: '2018-09-01',
        end_date: '2022-06-30',
        gpa: 3.25,
      },
    ],
    certificates: [
      {
        id: `cert-${id}-1`,
        name: 'Professional Certificate in Software Engineering',
        issuing_organization: 'Tech Academy',
        issue_date: '2023-05-20',
      },
    ],
    projects: [
      {
        id: `proj-${id}-1`,
        name: 'Core Application Project',
        role: roleTitle,
        description:
          'Dự án cốt lõi xử lý nghiệp vụ doanh nghiệp với kiến trúc microservices và web client.',
        github_url: 'https://github.com/candidate-dev/core-project',
      },
    ],
    files: [
      {
        id: `file-${id}`,
        file_name: `CV_${candidateName.replace(/\s+/g, '_')}.pdf`,
        file_path: `/uploads/cvs/${id}/resume.pdf`,
        file_size: 1048576,
        file_type: 'application/pdf',
      },
    ],
    created_at: 1744540800,
    updated_at: 1744540800,
  }
}
