export interface JobRequirements {
  skills: string
  experience: string
  languages: string
}

export interface JobDescription {
  id: string
  title: string
  department?: string
  location?: string
  headcount?: number
  status: 'active' | 'draft' | 'closed'
  deadline?: string
  createdAt: string

  // Các trường theo yêu cầu của user (điền thủ công thuần text)
  description: string // Mô tả công việc
  requirements: JobRequirements // Yêu cầu: +Kĩ năng, +Kinh nghiệm, +Ngoại ngữ
  notes: string // Ghi chú

  // Thông tin phiên tuyển dụng
  totalApplications?: number
  matchedCandidatesCount?: number
  hiringManager?: string
}

export interface CreateJdInput {
  title: string
  department?: string
  location?: string
  headcount?: number
  status?: 'active' | 'draft' | 'closed'
  deadline?: string
  description: string
  skills: string
  experience: string
  languages: string
  notes: string
}
