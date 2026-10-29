import type { UserRole } from '@/domain/models/Users'
import type { RoleDashboardConfig } from './types'

export const ROLE_CONFIGS: Record<UserRole, RoleDashboardConfig> = {
  admin: {
    role: 'admin',
    roleTitle: 'Bảng Điều Khiển Quản Trị Hệ Thống',
    roleSubtitle:
      'Giám sát người dùng, phân quyền bảo mật và trạng thái vận hành toàn hệ thống ATS.',
    badgeLabel: 'Quản trị viên (Admin)',
    badgeTheme: 'rose',
    primaryAction: {
      label: '+ Thêm tài khoản mới',
      actionType: 'create_user',
    },
    defaultMetrics: [
      {
        id: 'total_users',
        label: 'Tổng người dùng',
        value: 12,
        subtext: '5 vai trò nội bộ',
        theme: 'default',
      },
      {
        id: 'active_accounts',
        label: 'Tài khoản hoạt động',
        value: 11,
        subtext: '91.7% khả dụng',
        theme: 'emerald',
      },
      {
        id: 'locked_accounts',
        label: 'Tài khoản khóa',
        value: 1,
        subtext: 'Cần xác minh',
        theme: 'rose',
      },
      {
        id: 'system_health',
        label: 'Trạng thái API & AI',
        value: '99.9%',
        subtext: 'Hoạt động ổn định',
        theme: 'sky',
      },
    ],
    actionItems: [
      {
        id: 'adm-1',
        title: 'Phân quyền tài khoản mới cho Trưởng phòng Tuyển dụng',
        description:
          'Tài khoản hr_manager@ats.com vừa được tạo và cần gán quyền duyệt JD.',
        priority: 'high',
        badgeText: 'Bảo mật',
        actionLabel: 'Kiểm tra phân quyền',
      },
      {
        id: 'adm-2',
        title: 'Sao lưu cơ sở dữ liệu định kỳ tuần',
        description: 'Phiên sao lưu tự động kế tiếp lúc 02:00 sáng ngày mai.',
        priority: 'medium',
        badgeText: 'Hệ thống',
        actionLabel: 'Xem nhật ký log',
      },
    ],
  },

  hiring_manager: {
    role: 'hiring_manager',
    roleTitle: 'Không Gian Quản Lý Tuyển Dụng (Hiring Manager)',
    roleSubtitle:
      'Xây dựng tiêu chuẩn kỹ năng cho các vị trí công việc, theo dõi tiến độ và duyệt hồ sơ đề xuất.',
    badgeLabel: 'Quản lý tuyển dụng (HM)',
    badgeTheme: 'amber',
    primaryAction: {
      label: '+ Tạo mô tả công việc (JD)',
      actionType: 'create_jd',
    },
    defaultMetrics: [
      {
        id: 'active_jds',
        label: 'JD đang mở tuyển',
        value: 5,
        subtext: '3 vị trí kỹ thuật cấp cao',
        theme: 'amber',
      },
      {
        id: 'recommended_cvs',
        label: 'CV đề xuất từ AI (>80%)',
        value: 18,
        subtext: 'Đang chờ bạn duyệt',
        theme: 'emerald',
      },
      {
        id: 'interviews_in_progress',
        label: 'Ứng viên đang phỏng vấn',
        value: 7,
        subtext: 'Vòng Technical & Culture',
        theme: 'sky',
      },
      {
        id: 'closing_target',
        label: 'Mục tiêu hoàn thành',
        value: '65%',
        subtext: '4/6 vị trí đã có offer',
        theme: 'default',
      },
    ],
    actionItems: [
      {
        id: 'hm-1',
        title: 'Duyệt shortlist 5 ứng viên Senior Backend Engineer',
        description:
          'Hệ thống AI đã xếp hạng độ khớp CV từ 85% - 94% theo yêu cầu JD của bạn.',
        priority: 'high',
        badgeText: 'Cần duyệt ngay',
        actionLabel: 'Xem hồ sơ đề xuất',
        actionUrl: '/cv-hub',
      },
      {
        id: 'hm-2',
        title: 'Cập nhật tiêu chuẩn ngoại ngữ cho JD DevOps Specialist',
        description:
          'HR đề xuất làm rõ yêu cầu đọc hiểu tài liệu kỹ thuật tiếng Anh.',
        priority: 'medium',
        badgeText: 'Cập nhật JD',
        actionLabel: 'Chỉnh sửa JD',
      },
    ],
  },

  technical_interviewer: {
    role: 'technical_interviewer',
    roleTitle: 'Không Gian Phỏng Vấn Kỹ Thuật (Interviewer)',
    roleSubtitle:
      'Theo dõi lịch phỏng vấn chuyên môn và gửi đánh giá scorecard cho các ứng viên phụ trách.',
    badgeLabel: 'Phỏng vấn kỹ thuật',
    badgeTheme: 'emerald',
    primaryAction: {
      label: 'Xem lịch & Điền Scorecard',
      actionType: 'view_scorecards',
    },
    defaultMetrics: [
      {
        id: 'pending_eval',
        label: 'Chờ điền Scorecard',
        value: 2,
        subtext: 'Hạn chót trong 24h',
        theme: 'amber',
      },
      {
        id: 'upcoming_interviews',
        label: 'Lịch phỏng vấn tuần này',
        value: 4,
        subtext: '2 online, 2 offline',
        theme: 'sky',
      },
      {
        id: 'completed_eval',
        label: 'Đã hoàn thành đánh giá',
        value: 14,
        subtext: 'Tháng này',
        theme: 'emerald',
      },
      {
        id: 'pass_rate',
        label: 'Tỷ lệ đề xuất đạt (Pass)',
        value: '71%',
        subtext: '10/14 ứng viên đạt',
        theme: 'default',
      },
    ],
    actionItems: [
      {
        id: 'int-1',
        title: 'Gửi Scorecard đánh giá ứng viên Nguyễn Văn An (Senior Backend)',
        description:
          'Buổi phỏng vấn kỹ thuật kết thúc chiều nay lúc 15:30. Hãy hoàn thiện nhận xét.',
        priority: 'high',
        badgeText: 'Khẩn cấp',
        actionLabel: 'Điền Scorecard ngay',
      },
      {
        id: 'int-2',
        title: 'Chuẩn bị câu hỏi kỹ thuật cho ứng viên Trần Thị Thu Thảo',
        description:
          'Phỏng vấn vị trí Senior React Developer vào lúc 16:00 chiều mai.',
        priority: 'medium',
        badgeText: 'Lịch sắp tới',
        actionLabel: 'Xem trước CV',
        actionUrl: '/cv-hub',
      },
    ],
  },

  hr: {
    role: 'hr',
    roleTitle: 'Bảng Điều Khiển Tuyển Dụng & Ứng Viên (HR Recruiter)',
    roleSubtitle:
      'Tiếp nhận hồ sơ, đối soát tiêu chuẩn JD bằng AI và điều phối quy trình phỏng vấn.',
    badgeLabel: 'Chuyên viên HR',
    badgeTheme: 'sky',
    primaryAction: {
      label: 'Tải lên & Quản lý CV',
      actionType: 'upload_cv',
    },
    defaultMetrics: [
      {
        id: 'new_cvs',
        label: 'Hồ sơ mới trong tuần',
        value: 24,
        subtext: '+8 CV so với tuần trước',
        theme: 'sky',
      },
      {
        id: 'need_screening',
        label: 'Chờ thẩm định AI',
        value: 9,
        subtext: 'Đang xếp hàng đối soát',
        theme: 'amber',
      },
      {
        id: 'in_interview',
        label: 'Đang trong vòng phỏng vấn',
        value: 6,
        subtext: 'Cần nhắc Interviewer gửi kết quả',
        theme: 'purple',
      },
      {
        id: 'offers_pending',
        label: 'Offer đang chờ phản hồi',
        value: 3,
        subtext: 'Hạn chót trong 48h',
        theme: 'emerald',
      },
    ],
    actionItems: [
      {
        id: 'hr-1',
        title:
          'Gửi thư mời phỏng vấn kỹ thuật cho 3 ứng viên Backend đạt điểm AI > 90%',
        description:
          'Đã có lịch trống của Technical Interviewer Phạm Minh Trí.',
        priority: 'high',
        badgeText: 'Cần gửi lịch',
        actionLabel: 'Lên lịch phỏng vấn',
      },
      {
        id: 'hr-2',
        title: 'Gửi thư xác nhận Offer cho ứng viên Lê Hoàng Minh (DevOps)',
        description:
          'Hiring Manager và Giám đốc đã phê duyệt mức lương thỏa thuận.',
        priority: 'medium',
        badgeText: 'Phát hành Offer',
        actionLabel: 'Gửi thư Offer',
      },
    ],
  },

  hr_manager: {
    role: 'hr_manager',
    roleTitle: 'Bảng Chỉ Huy Tuyển Dụng Tổng Thể (HR Manager)',
    roleSubtitle:
      'Giám sát toàn bộ chiến dịch tuyển dụng, phê duyệt JD và theo dõi chỉ số chuyển đổi hiệu suất.',
    badgeLabel: 'Trưởng phòng Tuyển dụng (HR Manager)',
    badgeTheme: 'purple',
    primaryAction: {
      label: '+ Tạo mô tả công việc (JD)',
      actionType: 'create_jd',
    },
    defaultMetrics: [
      {
        id: 'total_pipeline',
        label: 'Tổng quy mô Pipeline',
        value: 48,
        subtext: 'Đang xử lý ở tất cả vị trí',
        theme: 'purple',
      },
      {
        id: 'pending_jd_approvals',
        label: 'Yêu cầu JD chờ phê duyệt',
        value: 2,
        subtext: 'Từ phòng Kỹ thuật',
        theme: 'amber',
      },
      {
        id: 'time_to_hire',
        label: 'Thời gian tuyển trung bình',
        value: '18 ngày',
        subtext: 'Nhanh hơn 22% nhờ AI screening',
        theme: 'emerald',
      },
      {
        id: 'hired_this_quarter',
        label: 'Nhân sự đã tuyển quý này',
        value: '12 / 15',
        subtext: '80% chỉ tiêu KPI',
        theme: 'default',
      },
    ],
    actionItems: [
      {
        id: 'hrm-1',
        title: 'Phê duyệt ngân sách và bản mô tả JD vị trí Technical Lead',
        description:
          'Hiring Manager đã gửi bản mô tả chi tiết kèm dải lương đề xuất.',
        priority: 'high',
        badgeText: 'Phê duyệt JD',
        actionLabel: 'Xem và Duyệt JD',
      },
      {
        id: 'hrm-2',
        title: 'Báo cáo hiệu suất chuyển đổi tuyển dụng tháng 10',
        description:
          'Tổng hợp tỷ lệ chuyển đổi từ CV Hub -> Phỏng vấn -> Nhận việc.',
        priority: 'medium',
        badgeText: 'Báo cáo',
        actionLabel: 'Xuất báo cáo',
      },
    ],
  },
}
