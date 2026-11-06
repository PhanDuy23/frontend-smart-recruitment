# JD-FLOW-001 — Giao diện JD của Hiring Manager

## Luồng hiện hành

**HM tạo JD cơ bản → gửi HR Manager → HR Manager bổ sung thông tin tuyển dụng → hoàn thiện JD & Phân công HR / Đăng phiên tuyển dụng.**

Nguồn nghiệp vụ và hợp đồng BE: [business.md](../../../backend-smart-recruitment/docs/jd/business.md), [api.md](../../../backend-smart-recruitment/docs/jd/api.md).

## Truy cập

Đăng nhập role `hiring_manager`, chọn **Yêu cầu & JD** trên sidebar (`/dashboard?section=requests`) hoặc mở `/job-descriptions`. Các tài khoản khác không gọi API HM và thấy thông báo phạm vi vai trò. Nút tạo từ tổng quan của HM cũng mở form tích hợp API thật.

## Màn hình và hành vi

- **JD của tôi**: danh sách thật từ BE, tìm vị trí/nội dung, lọc trạng thái, phân trang, làm mới; có loading/error/empty state. Không dùng dữ liệu localStorage/mock trong màn HM mới.
- **Tạo nháp**: vị trí bắt buộc; cấp bậc, mô tả, kỹ năng và yêu cầu kinh nghiệm có thể bổ sung sau. Số tháng kinh nghiệm không bắt buộc, nếu nhập phải là số nguyên không âm.
- **Kỹ năng**: nhập textarea nhiều dòng như các nội dung khác, mỗi dòng một yêu cầu; chuẩn hóa thành mảng chuỗi khi lưu, không dùng nút Thêm hoặc tag chỉnh sửa.
- **Sửa nháp**: mở chi tiết từ BE, chỉ sửa khi `DRAFT`; giữ dữ liệu nhập nếu API lưu lỗi. Hỏi xác nhận trước khi đóng khi có thay đổi chưa lưu.
- **Gửi HR Manager**:
  - Khi đủ 5 trường chuyên môn bắt buộc (vị trí, cấp bậc, mô tả, kỹ năng, yêu cầu kinh nghiệm), nút `Gửi HR Manager ↗` được bật.
  - Khi nhấn `Gửi HR Manager ↗`, hộp xác nhận hiển thị cố định ngay phía trên thanh công cụ cuối dialog (không bị khuất trong vùng cuộn).
  - Khi xác nhận gửi (`Xác nhận gửi ↗`), nếu bản nháp chưa tạo hoặc có thay đổi chưa lưu (`dirty`), hệ thống **tự động lưu nháp (`POST` / `PATCH`) trước khi gọi `POST /api/v1/jds/{id}/submit`**.
  - Gửi thành công cập nhật cache/danh sách và hiển thị chi tiết chỉ đọc `PENDING_COMPLETION`.
- Các trạng thái cũ vẫn có nhãn để xem dữ liệu tương thích; không phát sinh từ luồng HM mới.

## Kết nối API

| Service             | Endpoint                     |
| ------------------- | ---------------------------- |
| hmJdApi.create      | POST /api/v1/jds             |
| hmJdApi.list        | GET /api/v1/jds              |
| hmJdApi.detail      | GET /api/v1/jds/{id}         |
| hmJdApi.update      | PATCH /api/v1/jds/{id}       |
| hmJdApi.submit      | POST /api/v1/jds/{id}/submit |
| hmJdApi.deleteDraft | DELETE /api/v1/jds/{id}      |

Dùng `HttpClient` hiện có, `VITE_APP_API_URL`, Bearer token và error envelope chung. Query có `AbortSignal`, không tự retry mutation. Không gửi `status`/`created_by` hoặc trường bổ sung HR Manager; BE kiểm tra lại role/ownership/state.

## Cấu trúc code

- [`src/presentation/features/hiring-manager/jd/HmJdPage.tsx`](../../src/presentation/features/hiring-manager/jd/HmJdPage.tsx): trang, dialog, form nháp/chi tiết/xác nhận gửi.
- [`src/presentation/features/hiring-manager/jd/jd.css`](../../src/presentation/features/hiring-manager/jd/jd.css): giao diện responsive.
- [`src/domain/models/HmJd.ts`](../../src/domain/models/HmJd.ts): dữ liệu theo hợp đồng BE.
- [`src/infrastructure/services/hmJdApi.ts`](../../src/infrastructure/services/hmJdApi.ts): gọi 6 API.
- [`src/presentation/features/hiring-manager/index.tsx`](../../src/presentation/features/hiring-manager/index.tsx): entry route; `components/CreateJdModal.tsx` là wrapper dùng lại form thật cho nút tạo hiện có.
- [`src/presentation/features/workspace/WorkspacePage.tsx`](../../src/presentation/features/workspace/WorkspacePage.tsx): điều hướng phần requests vào màn thật.

## Trình bày JD theo bố cục tài liệu

- Cấp bậc dùng dropdown `Intern`/`Fresher`/`Junior`/`Middle`/`Senior`/`Lead`/`Manager`/`Director`; giá trị cũ ngoài danh sách vẫn hiển thị để không mất dữ liệu khi sửa JD cũ.
- Kỹ năng nhập bằng textarea nhiều dòng, lưu mảng như cũ. Bản xem trước dùng bullet list, không dùng tag/chip.
- Có hai chế độ: **Nhập thông tin** và **Xem trước bản JD**. Bản xem trước phản ánh nội dung đang nhập, không tự lưu; JD đã gửi mặc định mở bản tài liệu.
- Bản tài liệu gồm vị trí/cấp bậc, kinh nghiệm tối thiểu, điều kiện làm việc, nhiệm vụ, kỹ năng, kinh nghiệm và quyền lợi.
- Thông tin bổ sung hiện có trong DB (`employment_type`, `work_mode`, `work_location`, `benefits`, `contact_email`, `contact_phone`, `application_instructions`) hiển thị chỉ đọc phía HM; trống thì ghi chờ HR Manager bổ sung.

### Xóa bản nháp

Dialog JD đã lưu ở `DRAFT` có nút **Xóa bản nháp** và xác nhận trước khi gọi `DELETE /api/v1/jds/{id}`. Hủy xác nhận không gửi request. Khi lỗi giữ dialog và hiển thị thông báo; thành công đóng dialog, xóa cache chi tiết, cập nhật danh sách. Không hiện nút xóa cho JD đã gửi hoặc bản mới chưa lưu.

## HR Manager & Đăng phiên tuyển dụng đã tích hợp FE

Mục **Yêu cầu & JD** tự động chọn giao diện theo role. HR Manager có danh sách JD đã gửi, form 7 trường bổ sung, bản JD đầy đủ, xác nhận `COMPLETED`, lịch sử diff, và chức năng **Phân công HR + Đăng phiên tuyển dụng (`Đăng phiên ↗`)** ngay khi điền đủ thông tin bắt buộc. Xem chi tiết tại:
- [hr-manager.md](hr-manager.md)
- [Quản lý Vị trí & Phiên tuyển dụng](../recruitment-sessions/business.md)
