# Quản lý Vị trí & Phiên tuyển dụng (Recruitment Sessions)

## 1. Truy cập và Phân quyền (RBAC)

Truy cập qua menu **Vị trí & Phiên tuyển dụng** trên Sidebar (`/dashboard?section=positions`) hoặc đường dẫn trực tiếp `/recruitment-sessions`.

| Vai trò | Quyền hạn trên giao diện |
| --- | --- |
| `hr_manager` | Xem tất cả phiên tuyển dụng toàn công ty; mở phiên mới (`+ Mở phiên tuyển dụng mới`); chỉnh sửa phiên (phân công HR, chỉ tiêu, hạn nộp, mức lương, mã intake); đóng phiên (`CLOSED`); xóa phiên chưa phát sinh hồ sơ; xem danh sách CV trong phiên và **Duyệt / Từ chối CV**. |
| `hr` | Xem danh sách các phiên được phân công cho mình (`assigned_hr_id`); xem chi tiết phiên, lọc/tìm kiếm CV ứng tuyển trong phiên và **Duyệt / Từ chối CV**. |
| `hiring_manager` | Xem danh sách các phiên thuộc JD chuyên môn do mình tạo hoặc phụ trách; xem chi tiết phiên, xem hồ sơ ứng viên và **Duyệt / Từ chối CV**. |
| `admin` | Không tham gia nghiệp vụ tuyển dụng (chỉ quản lý tài khoản nội bộ tại `/admin`). |

Nguồn đặc tả API Backend: [docs/recruitment-sessions/api.md](../../../backend-smart-recruitment/docs/recruitment-sessions/api.md).

---

## 2. Màn hình & Hành vi chính

### 2.1. Thanh công cụ & Bộ lọc hợp nhất (`.rs-filter-bar`)
- Tích hợp trên một hàng duy nhất:
  - Ô tìm kiếm theo tên vị trí JD hoặc mã tiếp nhận (`intake_code`).
  - Bộ lọc trạng thái phiên (`Tất cả trạng thái`, `Đang tuyển (OPEN)`, `Đã đóng (CLOSED)`).
  - Bộ lọc nhân sự phụ trách (`Tất cả HR phụ trách` — hiển thị cho `HR_MANAGER` và `HIRING_MANAGER`).
  - Bộ đếm tổng số phiên (`Hiển thị N phiên tuyển dụng`).
  - Nút `↻ Làm mới` và nút `+ Mở phiên tuyển dụng mới` (chỉ hiển thị với `HR_MANAGER`).

### 2.2. Lưới thẻ Phiên tuyển dụng (Card Grid View)
- Mỗi phiên tuyển dụng hiển thị dưới dạng Card trực quan gồm:
  - Tên vị trí (`jd_role`), cấp bậc (`jd_level`), trạng thái phiên (`Đang mở` / `Đã đóng`), mã tiếp nhận email (`#intake_code`).
  - Danh sách kỹ năng trọng tâm (`jd_skills`).
  - Thanh tiến độ tuyển dụng (`hired_count / headcount` ứng viên đã tuyển) tự động đổi màu xanh lá khi đạt 100% chỉ tiêu.
  - Nhãn cảnh báo số lượng CV mới chờ duyệt (`+N CV mới chờ duyệt`) và tổng số hồ sơ (`total_cv_count`).
  - Thông tin nhân sự phụ trách (`assigned_hr_name`), quản lý chuyên môn (`hiring_manager_name`), mức lương đề xuất và hạn nộp hồ sơ.
  - Các nút thao tác nhanh cho `HR_MANAGER`: `Sửa phiên`, `Đóng phiên`, `Xóa`.

### 2.3. Màn hình Chi tiết Phiên & Danh sách CV ứng tuyển
- Khi nhấn vào một thẻ phiên tuyển dụng, giao diện chuyển sang màn hình chi tiết phiên:
  - Hiển thị tóm tắt thông tin phiên (Mã Intake, HR phụ trách, Hiring Manager, Mức lương, Hạn nộp, Tiến độ `hired_count / headcount`).
  - Bộ lọc nhanh theo trạng thái hồ sơ trong phiên: `Tất cả`, `Chờ duyệt`, `Đã duyệt`, `Từ chối` kèm ô tìm kiếm tên/email/kỹ năng ứng viên.
  - Bảng danh sách CV thuộc phiên (`GET /api/v1/recruitment-sessions/{id}/cvs`): hiển thị ứng viên, vị trí/cấp bậc, số năm kinh nghiệm, kỹ năng, thời gian nhận qua Gmail và trạng thái duyệt.
  - Thao tác trực tiếp trên từng dòng hoặc trong Modal Chi tiết CV:
    - **Xem CV**: Mở modal xem đầy đủ thông tin trích xuất (Tóm tắt chuyên môn, Học vấn, Kinh nghiệm làm việc, Kỹ năng, File đính kèm và tiêu đề email gốc).
    - **Duyệt CV (`approve`)**: Chuyển trạng thái hồ sơ sang `APPROVED` (`ACCEPTED`), tự động tăng bộ đếm `hired_count` của phiên.
    - **Từ chối (`reject`)**: Chuyển trạng thái hồ sơ sang `REJECTED` (`INVALID`).

---

## 3. Kết nối API Frontend

Service: [`src/infrastructure/services/recruitmentSessionsApi.ts`](../../src/infrastructure/services/recruitmentSessionsApi.ts)

| Hàm Service | Method & Endpoint | Mô tả |
| --- | --- | --- |
| `recruitmentSessionsApi.list` | `GET /api/v1/recruitment-sessions` | Danh sách phiên tuyển dụng kèm thống kê CV |
| `recruitmentSessionsApi.options` | `GET /api/v1/recruitment-sessions/options` | Danh sách JD (`APPROVED`/`COMPLETED`) và HR active |
| `recruitmentSessionsApi.detail` | `GET /api/v1/recruitment-sessions/{id}` | Chi tiết một phiên tuyển dụng |
| `recruitmentSessionsApi.create` | `POST /api/v1/recruitment-sessions` | Mở phiên tuyển dụng mới |
| `recruitmentSessionsApi.update` | `PATCH /api/v1/recruitment-sessions/{id}` | Cập nhật thông tin phiên & phân công HR |
| `recruitmentSessionsApi.close` | `POST /api/v1/recruitment-sessions/{id}/close` | Đóng phiên tuyển dụng |
| `recruitmentSessionsApi.remove` | `DELETE /api/v1/recruitment-sessions/{id}` | Xóa phiên tuyển dụng chưa có hồ sơ |
| `recruitmentSessionsApi.listCvs` | `GET /api/v1/recruitment-sessions/{id}/cvs` | Danh sách CV thuộc phiên tuyển dụng |
| `recruitmentSessionsApi.decideCv` | `POST /api/v1/recruitment-sessions/{id}/cvs/{import_id}/decision` | Duyệt hoặc từ chối CV trong phiên |

HR phụ trách phiên xử lý CV ngay tại đây. Khi bắt đầu sàng lọc, FE gọi `decideCv(action=approve)` để ghi nhận CV hợp lệ (`ACCEPTED`), sau đó mới ghi kết quả sàng lọc PASSED/REJECTED và mở luồng email nếu đạt. Đây không phải thao tác điều phối của HR Manager; CV `INVALID` không được sàng lọc.

---

## 4. Cấu trúc mã nguồn

- [`src/presentation/features/recruitment-sessions/RecruitmentSessionsPage.tsx`](../../src/presentation/features/recruitment-sessions/RecruitmentSessionsPage.tsx): Component chính quản lý danh sách phiên, bộ lọc, bảng CV, modal chi tiết CV và modal tạo/sửa/đóng/xóa phiên.
- [`src/presentation/features/recruitment-sessions/sessions.css`](../../src/presentation/features/recruitment-sessions/sessions.css): Toàn bộ style cho lưới thẻ phiên, thanh tiến độ, bảng CV và modal.
- [`src/routes/_app/recruitment-sessions.tsx`](../../src/routes/_app/recruitment-sessions.tsx): Route `/recruitment-sessions`.
- [`src/presentation/features/workspace/WorkspacePage.tsx`](../../src/presentation/features/workspace/WorkspacePage.tsx): Tích hợp hiển thị tại tab `?section=positions`.

