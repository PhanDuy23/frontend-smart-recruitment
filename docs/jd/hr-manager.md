# HR Manager — nhận và hoàn thiện JD

## Truy cập và phạm vi

Đăng nhập role `hr_manager`, chọn **Yêu cầu & JD** (`/dashboard?section=requests` hoặc `/job-descriptions`). Sidebar và trang chủ đã mở quyền mục này cho HM và HR Manager; mỗi role vào đúng giao diện. Không mở cho HR/Interviewer/Admin ở luồng này.

Luồng: **HM gửi JD → HR Manager lưu thông tin bổ sung → xác nhận COMPLETED**. Không sửa chuyên môn HM, không đăng tuyển hoặc tạo phiên tự động.

## Chức năng đã tích hợp

- Danh sách JD chờ bổ sung và đã hoàn thiện; mặc định PENDING_COMPLETION, có tìm kiếm, lọc trạng thái, phân trang, refresh và trạng thái tải/lỗi/rỗng.
- Dialog gồm Thông tin tuyển dụng, Bản JD đầy đủ, Lịch sử xử lý.
- Chuyên môn HM giữ nguyên, có thể đọc trong bản JD đầy đủ.
- Bổ sung 7 trường: benefits, employment_type, work_mode, work_location, contact_email, contact_phone, application_instructions. Loại hình/hình thức làm việc dùng dropdown; nội dung dài dùng textarea.
- Lưu từng phần không tự hoàn thiện. Bỏ trống gửi NULL; có kiểm tra email chuẩn trình duyệt, định dạng điện thoại, giới hạn chiều dài; BE kiểm tra lại.
- Đánh dấu \* cho thông tin bắt buộc lúc hoàn thiện: quyền lợi, loại/hình thức làm việc, email và hướng dẫn; địa điểm bắt buộc với ONSITE/HYBRID. Điện thoại tùy chọn. Không bắt buộc điền hết để lưu từng phần.
- Khi có thay đổi chưa lưu, khóa xác nhận hoàn thiện; phải lưu trước. Đóng dialog có xác nhận bỏ thay đổi.
- Hoàn thiện có hộp xác nhận vì không thể sửa sau đó. Thành công cập nhật danh sách/cache và chuyển sang bản JD chỉ đọc. Giữ nội dung người dùng nhập khi API lỗi.
- Bản JD chung được bổ sung liên hệ và hướng dẫn ứng tuyển; HM cũng xem được các trường mới, hỗ trợ nhãn COMPLETED. Chưa có xuất PDF.
- Lịch sử phân trang hiển thị tên người xử lý, thời điểm, thao tác và diff before/after theo nhãn trường; không hiển thị raw JSON thay cho nội dung.

## API

5 API tại `src/infrastructure/services/hrManagerJdApi.ts`, dùng HttpClient/Bearer token chung:

| Method | Path                                         |
| ------ | -------------------------------------------- |
| GET    | /api/v1/hr-manager/jds                       |
| GET    | /api/v1/hr-manager/jds/{id}                  |
| PATCH  | /api/v1/hr-manager/jds/{id}/recruitment-info |
| POST   | /api/v1/hr-manager/jds/{id}/complete         |
| GET    | /api/v1/hr-manager/jds/{id}/history          |

GET có AbortSignal, mutation không tự retry. Cache danh sách/chi tiết HM và HR Manager cùng được cập nhật/invalidate sau lưu/hoàn thiện. Hợp đồng BE: [hr-manager-api.md](../../../backend-smart-recruitment/docs/jd/hr-manager-api.md).

## Cấu trúc và kiểm thử

- `src/presentation/features/hr-manager/jd/HrManagerJdPage.tsx`: trang, dialog, form và lịch sử.
- `src/presentation/features/hr-manager/jd/jd-manager.css`: style bổ sung, dùng lại style JD chung.
- `features/hiring-manager/index.tsx`: entry chọn giao diện theo role; workspace và route JD cùng sử dụng.
- Model `HmJd` và bản tài liệu chung được mở rộng cho các trường liên hệ/COMPLETED; không đổi BE/DB.

TypeScript và build đạt. 7 test tạm HR Manager + 4 test Gmail: **11 passed**, gồm quyền role, filter, whitelist payload, lưu/hoàn thiện/readonly, giữ input khi lỗi, lịch sử và HTTP contract đủ 5 endpoint kèm Bearer. File test tạm đã xóa theo yêu cầu. Chưa kiểm tra trực quan trên trình duyệt trong phiên code này.
