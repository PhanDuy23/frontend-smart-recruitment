# Nền tảng Tuyển dụng Thông minh (ATS) — Giao diện Frontend

Một ứng dụng web ATS (Hệ thống Theo dõi Tuyển dụng - Applicant Tracking System) hiện đại được xây dựng theo các nguyên lý **Kiến trúc Tinh gọn (Clean Architecture)** và **Cách ly Tính năng theo Vai trò (Feature Isolation)**, tận dụng các công nghệ tiên tiến như TanStack Router, TanStack Query, Vite, Tailwind CSS và TypeScript.

---

## 🏗️ Kiến trúc Tổng thể (Clean Architecture)

Dự án tuân thủ nghiêm ngặt mô hình **Clean Architecture** với sự phân tách rõ rệt giữa các tầng:

```
src/
├── application/         # Tầng Ứng dụng (DTO, Giao diện Repository, Giao diện Service)
├── domain/             # Tầng Nghiệp vụ cốt lõi (Các Entity & Model: Users, JobDescription, CV, Auth)
├── infrastructure/     # Tầng Hạ tầng (HTTP Client, Hook gọi API, Triển khai Repository)
├── presentation/       # Tầng Giao diện người dùng
│   ├── components/     # Các khối UI Blocks & Bố cục Layout (Header, Sidebar, Modals...)
│   ├── features/       # Các phân hệ nghiệp vụ theo Actor (Admin, Hiring Manager, Interviewer, HR, CV Hub, Dashboard...)
│   ├── hooks/          # Custom Hooks tầng presentation (useJdManagement, useUsersManagement...)
│   ├── layouts/        # Khung bố cục (AuthLayout, AppLayout)
│   └── provider/       # Context Providers (AuthProvider, QueryProvider)
├── routes/             # Định tuyến theo file (File-based Routing) với TanStack Router
└── shared/             # Hằng số dùng chung, enum, bảo vệ phân quyền route, tiện ích helpers
```

---

## 🚀 Ngăn xếp Công nghệ (Tech Stack)

### Nền tảng Cốt lõi

- **React 19.0.0** - Thư viện giao diện người dùng hiện đại
- **TypeScript** - Đảm bảo an toàn kiểu dữ liệu và nâng cao trải nghiệm lập trình
- **Vite 6.3.5** - Công cụ đóng gói và khởi chạy siêu tốc

### Định tuyến & Quản lý Trạng thái

- **TanStack Router 1.132.0** - Định tuyến an toàn kiểu dữ liệu dựa trên cây thư mục (File-based routing)
- **TanStack Query 5.66.5** - Quản lý trạng thái máy chủ (Server state), tự động đồng bộ hóa và bộ nhớ đệm thông minh

### Giao diện & Định kiểu

- **TailwindCSS 4.0.6** - Framework CSS Utility-first cao cấp với bảng màu Warm Stone

### Kết nối API & Xác thực Dữ liệu

- **Axios 1.12.2** - HTTP Client kèm cơ chế Interceptor xử lý Bearer Token tự động
- **Zod 3.24.2** - Xác thực schema và dữ liệu đầu vào chuẩn TypeScript
- **@t3-oss/env-core 0.12.0** - Xác thực biến môi trường an toàn tại thời điểm khởi chạy

### Đa ngôn ngữ (i18n)

- **Paraglide.js 2.7.0** - Xử lý đa ngôn ngữ an toàn kiểu dữ liệu tại thời điểm biên dịch
- **Inlang 3.0.0** - Quản lý và đồng bộ quy trình dịch thuật

### Công cụ Phát triển & Chất lượng Mã nguồn

- **ESLint 9.36.0** & **Prettier 3.5.3** - Kiểm tra lỗi cú pháp và định dạng mã nguồn nhất quán
- **Husky 9.1.7** & **Commitlint 20.0.0** - Tự động kiểm tra chất lượng code và chuẩn hóa Git commit
- **Vitest 3.0.5** - Framework chạy kiểm thử đơn vị (Unit Test) tốc độ cao
- **MSW 2.12.4** - Giả lập Mock Service Worker cho API trong môi trường phát triển

---

## 📦 Cài đặt & Khởi chạy

### Yêu cầu Tiên quyết

- **Node.js** >= 18.0.0
- **Yarn** 1.22.22 (hoặc npm / pnpm)

### Các bước Thiết lập

1. **Clone mã nguồn dự án**

   ```bash
   git clone <repository-url>
   cd frontend-smart-recruitment
   ```

2. **Cài đặt các thư viện phụ thuộc**

   ```bash
   corepack enable
   yarn install
   ```

3. **Cấu hình biến môi trường**
   Tạo tệp `.env` tại thư mục gốc từ mẫu `.env.example`:

   ```bash
   cp .env.example .env
   ```

   Cấu hình địa chỉ Backend API:

   ```env
   VITE_APP_API_URL=http://localhost:8000/api/v1
   ```

4. **Khởi chạy môi trường phát triển (Dev Server)**
   ```bash
   yarn dev
   ```
   Ứng dụng sẽ hoạt động tại địa chỉ: `http://localhost:3000`

---

## 🎯 Các Tập lệnh Khả dụng (Scripts)

```bash
# Phát triển
yarn dev          # Khởi động máy chủ dev cục bộ
yarn start        # Lệnh alias cho yarn dev

# Đóng gói & Triển khai
yarn build        # Đóng gói tối ưu hóa cho môi trường Production (Vite build & tsc)
yarn build:msw    # Đóng gói kèm bật Mock API MSW
yarn serve        # Xem trước bản build Production tại máy cục bộ

# Kiểm thử (Testing)
yarn test         # Chạy toàn bộ unit test với Vitest
yarn test:watch   # Chạy kiểm thử ở chế độ theo dõi thay đổi

# Kiểm tra Chất lượng Mã nguồn (Lint & Type Check)
yarn check:lint   # Kiểm tra lỗi quy chuẩn cú pháp ESLint
yarn check:type   # Kiểm tra toàn bộ kiểu dữ liệu TypeScript (tsc --noEmit)
yarn check:format # Kiểm tra định dạng code Prettier
yarn check        # Chạy đồng thời toàn bộ các bước kiểm tra trên

yarn fix:lint     # Tự động sửa các lỗi ESLint có thể khắc phục
yarn fix:format   # Tự động định dạng lại toàn bộ code theo Prettier
yarn fix          # Sửa tự động toàn bộ định dạng và cú pháp

# Đa ngôn ngữ (i18n)
yarn i18n:gen             # Tạo lại các module tin nhắn ngôn ngữ (tự chạy khi install)
yarn machine-translate    # Dịch máy tự động các từ khóa bằng Inlang
```

---

## 📁 Cấu trúc Thư mục Chi tiết

### Tầng Ứng dụng (Application Layer)

```
application/
├── dto/
│   └── response/       # Các DTO phản hồi từ máy chủ
├── exceptions/         # Định nghĩa các lỗi ngoại lệ ứng dụng
├── repositories/       # Giao diện (Interface) trừu tượng của Repository
└── services/           # Giao diện (Interface) của Service
```

### Tầng Nghiệp vụ (Domain Layer)

```
domain/
└── models/            # Các Entity & Model nghiệp vụ cốt lõi
    ├── Auth.ts        # Model xác thực, Token, Phiên đăng nhập
    ├── Users.ts       # Model người dùng & định nghĩa 5 vai trò (UserRole)
    ├── JobDescription.ts # Model JD (Mô tả, kỹ năng, kinh nghiệm, ngoại ngữ, ghi chú)
    ├── CV.ts          # Model hồ sơ ứng viên & dữ liệu trích xuất từ AI
    └── common/        # Kiểu dữ liệu phân trang, metadata dùng chung
```

### Tầng Hạ tầng (Infrastructure Layer)

```
infrastructure/
├── hooks/             # Custom hook kết nối API với TanStack Query
├── http/              # Cấu hình Axios Client, Interceptors gắn Access Token
├── repositories/      # Triển khai cụ thể các phương thức gọi API
└── services/          # Triển khai các dịch vụ lưu trữ cục bộ, cookie, xử lý file
```

### Tầng Giao diện (Presentation Layer — Kiến trúc Feature Isolation)

Tầng Presentation được tổ chức theo nguyên tắc **Ranh giới rõ ràng (Explicit Boundaries)** và **Cách ly tính năng theo Actor (Feature Isolation)** nhằm đảm bảo nhiều lập trình viên có thể cùng làm việc trên các tính năng khác nhau mà không bao giờ gặp xung đột code (Git Merge Conflicts):

```
presentation/
├── components/                # 🧱 CHỈ CHỨA UI BLOCKS & LAYOUT (Không gắn với URL riêng)
│   ├── Header.tsx             # Thanh Topbar hệ thống (thông tin user, nút đổi mật khẩu, đăng xuất)
│   ├── Sidebar.tsx            # Thanh điều hướng Menu bên trái
│   ├── CVUploadFloatingTracker.tsx # Widget góc màn hình theo dõi tiến độ phân tích CV
│   └── UploadCvModal.tsx      # Modal kéo thả upload CV toàn cục
│
├── features/                  # 🚀 CÁC MÀN HÌNH & PHÂN HỆ NGHIỆP VỤ (Gắn với URL Route riêng)
│   │
│   ├── 👤 1. Phân hệ theo Actor (Feature Isolation — Mỗi Dev phụ trách một thư mục độc lập)
│   │   ├── admin/             # [URL: /admin] Quản trị nhân sự nội bộ & Phân quyền vai trò
│   │   │   ├── components/    # UserManagementView, CreateUserModal, EditUserModal, DeleteUserModal
│   │   │   └── index.tsx      # Trang Admin Workspace
│   │   │
│   │   ├── hiring-manager/    # [URL: /job-descriptions] Quản lý tuyển dụng & Tiêu chí JD
│   │   │   ├── components/    # CreateJdModal (100% nhập tay), JdDetailModal, JdManagementView
│   │   │   └── index.tsx      # Trang Hiring Manager Workspace
│   │   │
│   │   ├── interviewer/       # Không gian Phỏng vấn kỹ thuật & Đánh giá ứng viên
│   │   │   ├── components/    # ScorecardModal (Thang điểm 10, Nhận xét, PASS/FAIL), InterviewListView
│   │   │   └── index.tsx      # Trang Technical Interviewer Workspace
│   │   │
│   │   └── hr/                # Không gian Quản lý Tuyển dụng & Điều phối hồ sơ
│   │       ├── components/    # HrPipelineOverview (Quản lý 5 giai đoạn phễu ứng viên)
│   │       └── index.tsx      # Trang HR Recruiter Workspace
│   │
│   ├── 📂 2. Phân hệ Dữ liệu Cốt lõi (Core Data Hub — Dùng chung giữa HR, HM, HR Manager, Interviewer)
│   │   ├── recruitment-sessions/ # [URL: /recruitment-sessions] Quản lý Vị trí & Phiên tuyển dụng, Duyệt/Từ chối CV theo phiên
│   │   ├── hr-manager/        # Hoàn thiện JD, Phân công HR & Đăng phiên tuyển dụng cho HR Manager
│   │   ├── email-cv/          # Đồng bộ & Hàng chờ tiếp nhận CV tự động từ Gmail
│   │   └── cv/                # [URL: /cv-hub] Kho hồ sơ CV Hub, Phân tích AI, Xếp hạng độ khớp
│   │   └── cv/                # [URL: /cv-hub] Kho hồ sơ CV Hub, Phân tích AI, Xếp hạng độ khớp
│   │       ├── components/    # Bảng CV, chi tiết ứng viên, bộ lọc kỹ năng chuyên sâu
│   │       ├── cvHelpers.ts   # Tiện ích tính toán điểm độ khớp AI & định dạng thông tin
│   │       └── index.tsx      # Trang CV Hub
│   │
│   └── 🌐 3. Phân hệ Nền tảng (Platform / System Pages)
│       ├── dashboard/         # [URL: /dashboard] Bảng điều khiển trung tâm đồng nhất cho cả 5 Actor
│       │   ├── types.ts       # Định nghĩa kiểu dữ liệu KPI Metrics & Action Items
│       │   ├── dashboardConfig.ts # Cấu hình số liệu và việc cần làm theo 5 vai trò
│       │   ├── components/    # DashboardHero, DashboardMetrics, ActionItemsWidget, ChangePasswordModal
│       │   └── index.tsx      # Màn hình Dashboard hợp nhất kèm thanh chuyển đổi kiểm thử
│       ├── auth/              # [URL: /login] Màn hình đăng nhập & Đổi mật khẩu lần đầu
│       ├── profile/           # [URL: /profile] Màn hình xem & cập nhật thông tin cá nhân
│       └── errors/            # [URL: 404, 403, 500, 503] Các màn hình thông báo lỗi hệ thống
│
├── hooks/                     # Custom Presentation Hooks
│   ├── auth/                  # Hook quản lý trạng thái đăng nhập, xác thực
│   ├── users/                 # Hook lấy danh sách người dùng và cập nhật trạng thái
│   └── jd/                    # Hook useJdManagement lưu trữ và quản lý tiêu chuẩn JD
├── layouts/                   # Khung bố cục (AuthLayout, AppLayout)
└── provider/                  # Các Provider cung cấp Context toàn cục
```

---

## 👥 Phân quyền & Vai trò trong Hệ thống (5 ATS Roles)

Hệ thống ATS hỗ trợ 5 vai trò nội bộ với các đặc quyền và giao diện được tối ưu hóa:

1. **Quản trị viên (Admin)**: Quản lý tài khoản nhân sự nội bộ, phân quyền vai trò (Admin, HR Manager, HR Recruiter, Hiring Manager, Technical Interviewer), kiểm soát trạng thái khóa/kích hoạt tài khoản.
2. **Quản lý tuyển dụng (Hiring Manager — HM)**: Tạo yêu cầu tuyển dụng và mô tả công việc (JD) với các tiêu chí chuyên môn (Kỹ năng, Kinh nghiệm, Ngoại ngữ, Ghi chú); xem hồ sơ AI đề xuất và quyết định chuyên môn.
3. **Người phỏng vấn kỹ thuật (Technical Interviewer)**: Xem danh sách các buổi phỏng vấn được phân công; tra cứu CV ứng viên; chấm điểm chuyên môn (thang điểm 10), nhận xét điểm mạnh/yếu và đưa ra kết luận (PASS / FAIL / Phỏng vấn vòng 2) qua **Scorecard**.
4. **Chuyên viên tuyển dụng (HR / Recruiter)**: Tải lên và sàng lọc hồ sơ trên CV Hub; điều phối lịch phỏng vấn; tạo và gửi thư mời nhận việc (Offer) sau khi được duyệt; theo dõi quy trình tiếp nhận nhân sự mới.
5. **Trưởng phòng tuyển dụng (HR Manager)**: Kiểm tra và phê duyệt yêu cầu tuyển dụng (JD) từ Hiring Manager trước khi đăng tuyển; kiểm tra ngân sách lương và ký duyệt Offer trong thẩm quyền; giám sát tiến độ toàn bộ phễu tuyển dụng và các chỉ số hiệu suất (Time-to-hire, Conversion rate).

> Ứng viên (**Candidate**) không có tài khoản đăng nhập hệ thống; gửi hồ sơ qua email/portal và nhận thông báo qua email tự động từ hệ thống.

---

## 🔐 Cấu hình Biến Môi trường (.env)

Biến môi trường được kiểm tra an toàn tại runtime bằng `@t3-oss/env-core` và Zod. Mọi biến sử dụng ở phía Client đều phải có tiền tố `VITE_`.

### Các biến Bắt buộc

```env
VITE_APP_API_URL=http://localhost:8000/api/v1
```

### Các biến Tùy chọn

```env
# Cấu hình API
VITE_APP_TIMEOUT=30000                    # Thời gian chờ yêu cầu tối đa tính bằng mili-giây (mặc định: 30000)

# Cấu hình Ứng dụng
VITE_APP_TITLE=Smart Recruitment ATS      # Tiêu đề ứng dụng
VITE_APP_ENVIRONMENT=development          # Môi trường: development | staging | production
VITE_APP_VERSION=1.0.0                    # Phiên bản ứng dụng

# Cấu hình Phát triển & Giả lập
VITE_APP_ENABLE_LOGGER=false             # Bật log request/response trên console (mặc định: false)
VITE_APP_ENABLE_MSW=false                # Bật Mock Service Worker giả lập API (mặc định: false)
```

---

## 🧪 Giả lập API bằng Mock Service Worker (MSW)

Khi Backend chưa hoàn thiện hoặc cần kiểm thử độc lập, có thể bật cơ chế mock dữ liệu:

- **Bật Mock API trong môi trường phát triển**:
  ```env
  VITE_APP_ENABLE_MSW=true
  ```
- **Kết nối Backend thực tế**:
  ```env
  VITE_APP_ENABLE_MSW=false
  ```

---

## 📝 Quy chuẩn Mã nguồn & Đóng góp

Dự án áp dụng quy chuẩn commit quốc tế [Conventional Commits](https://conventionalcommits.org/):

```
feat: thêm tính năng mới
fix: sửa lỗi
docs: cập nhật tài liệu
style: định dạng mã nguồn (khoảng trắng, dấu chấm phẩy)
refactor: tái cấu trúc code không làm thay đổi tính năng
test: bổ sung hoặc điều chỉnh kiểm thử
chore: cập nhật cấu hình build, package phụ thuộc
```

---

## 📄 Bản quyền

Dự án thuộc quyền sở hữu của Đồ án Tốt nghiệp Hệ thống Tuyển dụng Thông minh (Smart Recruitment ATS). Mọi quyền được bảo lưu.

## Nghiệp vụ đã thống nhất

- [JD-FLOW-001 — Tạo và hoàn thiện JD (Hiring Manager)](docs/jd/business.md): trách nhiệm HM/HR/HR Manager, luồng màn hình, tự động lưu nháp khi gửi và giới hạn phạm vi.
- [HR Manager — Nhận, hoàn thiện JD & Đăng phiên tuyển dụng](docs/jd/hr-manager.md): bổ sung 7 trường tuyển dụng, phân công HR và đăng phiên trực tiếp khi điền đủ thông tin bắt buộc.
- [Vị trí & Phiên tuyển dụng (Recruitment Sessions)](docs/recruitment-sessions/business.md): quản lý phiên tuyển dụng theo vai trò (`HR_MANAGER`, `HR`, `HIRING_MANAGER`), theo dõi tiến độ chỉ tiêu và duyệt/từ chối CV ứng tuyển trong từng phiên.
- [Đặc tả API CV Hub](docs/API.md): luồng dữ liệu và hợp đồng API danh sách/chi tiết CV.
