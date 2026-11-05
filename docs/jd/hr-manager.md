# HR Manager — nhận, hoàn thiện JD và đăng phiên tuyển dụng

## Truy cập và phạm vi

Đăng nhập role `hr_manager`, chọn **Yêu cầu & JD** (`/dashboard?section=requests` hoặc `/job-descriptions`). Sidebar và trang chủ đã mở quyền mục này cho HM và HR Manager; mỗi role vào đúng giao diện. Không mở cho HR/Interviewer/Admin ở luồng này.

Luồng: **HM gửi JD → HR Manager lưu thông tin bổ sung → hoàn thiện JD (`COMPLETED`) hoặc Phân công HR & Đăng phiên tuyển dụng trực tiếp**. Không sửa chuyên môn HM.

## Chức năng đã tích hợp

- **Danh sách JD chờ bổ sung và đã hoàn thiện**:
  - Có tìm kiếm, lọc trạng thái (`Tất cả JD đã gửi`, `Chờ bổ sung`, `Đã hoàn thiện`), phân trang, refresh và trạng thái tải/lỗi/rỗng.
  - Đồng bộ trạng thái: các JD có status `COMPLETED` hoặc `APPROVED` đều hiển thị nhãn **Đã hoàn thiện** và được bao gồm khi lọc theo `Đã hoàn thiện`. Chỉ JD có status `PENDING_COMPLETION` mới hiển thị **Chờ bổ sung**.
- **Dialog hoàn thiện JD** gồm 3 tab: `Thông tin tuyển dụng`, `Bản JD đầy đủ`, `Lịch sử xử lý`.
- **Chuyên môn HM** giữ nguyên, có thể đọc trong bản JD đầy đủ.
- **Bổ sung 7 trường**: `benefits`, `employment_type`, `work_mode`, `work_location`, `contact_email`, `contact_phone`, `application_instructions`. Loại hình/hình thức làm việc dùng dropdown; nội dung dài dùng textarea.
- **Lưu từng phần** không tự hoàn thiện. Bỏ trống gửi `NULL`; có kiểm tra email chuẩn trình duyệt, định dạng điện thoại, giới hạn chiều dài; BE kiểm tra lại.
- **Đánh dấu \* cho thông tin bắt buộc lúc hoàn thiện**: quyền lợi, loại/hình thức làm việc, email và hướng dẫn; địa điểm bắt buộc với `ONSITE`/`HYBRID`. Điện thoại tùy chọn. Không bắt buộc điền hết để lưu từng phần.
- **Phân công HR & Đăng phiên trực tiếp từ màn Hoàn thiện JD**:
  - Ngay sau khi người dùng điền đầy đủ tất cả các trường thông tin bắt buộc (`*`, `ready === true`), thanh công cụ dưới chân modal (`footer`) tự động hiển thị thêm 2 điều khiển:
    1. Dropdown **"Phân công HR"**: liệt kê danh sách các nhân sự `HR` đang hoạt động (tải từ `GET /api/v1/recruitment-sessions/options`).
    2. Nút **"Đăng phiên ↗"**: tự động lưu các thay đổi chưa lưu (`PATCH /recruitment-info`), xác nhận hoàn thiện JD (`POST /complete` nếu đang ở `PENDING_COMPLETION`), và khởi tạo ngay phiên tuyển dụng mới (`POST /api/v1/recruitment-sessions`) kèm HR được phân công.
- **Xác nhận hoàn thiện riêng lẻ**: Hoàn thiện có hộp xác nhận vì không thể sửa sau đó. Thành công cập nhật danh sách/cache và chuyển sang bản JD chỉ đọc. Giữ nội dung người dùng nhập khi API lỗi.
- **Bản JD chung** được bổ sung liên hệ và hướng dẫn ứng tuyển; HM cũng xem được các trường mới, hỗ trợ nhãn `COMPLETED` / `APPROVED`.
- **Lịch sử phân trang** hiển thị tên người xử lý, thời điểm, thao tác và diff before/after theo nhãn trường; không hiển thị raw JSON thay cho nội dung.

## API

Các API sử dụng trong màn hình (qua `src/infrastructure/services/hrManagerJdApi.ts` và `src/infrastructure/services/recruitmentSessionsApi.ts`), dùng `HttpClient`/Bearer token chung:

| Method | Path                                         | Mô tả |
| ------ | -------------------------------------------- | ----- |
| GET    | `/api/v1/hr-manager/jds`                     | Danh sách JD đã gửi (lọc `COMPLETED` trả cả `COMPLETED` và `APPROVED`) |
| GET    | `/api/v1/hr-manager/jds/{id}`                | Chi tiết JD |
| PATCH  | `/api/v1/hr-manager/jds/{id}/recruitment-info` | Lưu 7 trường thông tin tuyển dụng bổ sung |
| POST   | `/api/v1/hr-manager/jds/{id}/complete`       | Xác nhận hoàn thiện JD (`COMPLETED`) |
| GET    | `/api/v1/hr-manager/jds/{id}/history`        | Lịch sử cập nhật & phê duyệt JD |
| GET    | `/api/v1/recruitment-sessions/options`       | Lấy danh sách HR hoạt động cho dropdown Phân công HR |
| POST   | `/api/v1/recruitment-sessions`               | Đăng phiên tuyển dụng mới trực tiếp từ JD đã hoàn thiện |

GET có `AbortSignal`, mutation không tự retry. Cache danh sách/chi tiết HM, HR Manager và Phiên tuyển dụng cùng được cập nhật/invalidate sau khi lưu, hoàn thiện hoặc đăng phiên. Hợp đồng BE: [hr-manager-api.md](../../../backend-smart-recruitment/docs/jd/hr-manager-api.md) và [recruitment-sessions/api.md](../../../backend-smart-recruitment/docs/recruitment-sessions/api.md).

## Cấu trúc mã nguồn

- [`src/presentation/features/hr-manager/jd/HrManagerJdPage.tsx`](../../src/presentation/features/hr-manager/jd/HrManagerJdPage.tsx): trang danh sách, dialog hoàn thiện JD, tích hợp phân công HR & đăng phiên, và lịch sử xử lý.
- [`src/presentation/features/hr-manager/jd/jd-manager.css`](../../src/presentation/features/hr-manager/jd/jd-manager.css): style bổ sung cho màn HR Manager và nhóm nút Phân công HR + Đăng phiên.
- [`src/presentation/features/hiring-manager/index.tsx`](../../src/presentation/features/hiring-manager/index.tsx): entry chọn giao diện theo role; workspace và route JD cùng sử dụng.
