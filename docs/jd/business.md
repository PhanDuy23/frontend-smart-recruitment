# JD-FLOW-001 — Giao diện JD của Hiring Manager

## Luồng hiện hành

**HM tạo JD cơ bản → gửi HR Manager → HR Manager bổ sung thông tin tuyển dụng → hoàn thiện JD.** HR chưa tham gia tạo/hoàn thiện JD. FE đã triển khai phần HM và HR Manager bổ sung/xác nhận hoàn thiện; chưa có đăng tuyển.

Nguồn nghiệp vụ và hợp đồng BE: [business.md](../../../backend-smart-recruitment/docs/jd/business.md), [api.md](../../../backend-smart-recruitment/docs/jd/api.md).

## Truy cập

Đăng nhập role `hiring_manager`, chọn **Yêu cầu & JD** trên sidebar (`/dashboard?section=requests`) hoặc mở `/job-descriptions`. Các tài khoản khác không gọi API HM và thấy thông báo phạm vi vai trò. Nút tạo từ tổng quan của HM cũng mở form tích hợp API thật.

## Màn hình và hành vi

- **JD của tôi**: danh sách thật từ BE, tìm vị trí/nội dung, lọc trạng thái, phân trang, làm mới; có loading/error/empty state. Không dùng dữ liệu localStorage/mock trong màn HM mới.
- **Tạo nháp**: vị trí bắt buộc; cấp bậc, mô tả, kỹ năng và yêu cầu kinh nghiệm có thể bổ sung sau. Số tháng kinh nghiệm không bắt buộc, nếu nhập phải là số nguyên không âm.
- **Kỹ năng**: nhập textarea nhiều dòng như các nội dung khác, mỗi dòng một yêu cầu; chuẩn hóa thành mảng chuỗi khi lưu, không dùng nút Thêm hoặc tag chỉnh sửa.
- **Sửa nháp**: mở chi tiết từ BE, chỉ sửa khi DRAFT; giữ dữ liệu nhập nếu API lưu lỗi. Hỏi xác nhận trước khi đóng khi có thay đổi chưa lưu.
- **Gửi HR Manager**: lưu nháp trước, đủ các trường chuyên môn bắt buộc mới bật gửi. Có bước xác nhận rõ nội dung sẽ bị khóa. Gửi thành công cập nhật cache/danh sách và hiển thị chi tiết chỉ đọc PENDING_COMPLETION.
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

Dùng HttpClient hiện có, VITE_APP_API_URL, Bearer token và error envelope chung. Query có AbortSignal, không tự retry mutation. Không gửi status/created_by hoặc trường bổ sung HR Manager; BE kiểm tra lại role/ownership/state.

## Cấu trúc code

- `src/presentation/features/hiring-manager/jd/HmJdPage.tsx`: trang, dialog, form nháp/chi tiết/xác nhận gửi.
- `src/presentation/features/hiring-manager/jd/jd.css`: giao diện responsive.
- `src/domain/models/HmJd.ts`: dữ liệu theo hợp đồng BE.
- `src/infrastructure/services/hmJdApi.ts`: gọi 6 API.
- `features/hiring-manager/index.tsx`: entry route; `components/CreateJdModal.tsx` là wrapper dùng lại form thật cho nút tạo hiện có.
- `features/workspace/WorkspacePage.tsx`: điều hướng phần requests vào màn thật, bỏ danh sách JD mẫu khỏi đường dẫn này.

## Xác minh

TypeScript và production build đạt. 7 test JD tạm kiểm tra role, lọc danh sách, body tạo nháp/kỹ năng, lưu/sửa, khóa gửi khi chưa lưu, xác nhận gửi/readonly, giữ input khi lỗi và HTTP contract 5 endpoint/Bearer token. Chạy cùng 4 test Gmail hiện có: **11 passed**. File test mới đã xóa theo yêu cầu; giữ nguyên các test có sẵn. Chưa kiểm tra trực quan trên trình duyệt trong phiên triển khai này. Không thay đổi DB/BE trong lần tích hợp FE.

## Trình bày JD theo bố cục tài liệu

- Cấp bậc dùng dropdown Intern/Fresher/Junior/Middle/Senior/Lead/Manager/Director; giá trị cũ ngoài danh sách vẫn hiển thị để không mất dữ liệu khi sửa JD cũ. Đây là danh sách UI, BE hiện lưu level dạng chuỗi.
- Kỹ năng nhập bằng textarea nhiều dòng, lưu mảng như cũ. Bản xem trước dùng bullet list, không dùng tag/chip.
- Có hai chế độ: Nhập thông tin và Xem trước bản JD. Bản xem trước phản ánh nội dung đang nhập, không tự lưu; JD đã gửi mặc định mở bản tài liệu.
- Bản tài liệu gồm vị trí/cấp bậc, kinh nghiệm tối thiểu, điều kiện làm việc, nhiệm vụ, kỹ năng, kinh nghiệm và quyền lợi. Bố cục dành cho nội dung JD/PDF; chưa triển khai nút xuất PDF.
- Thông tin bổ sung hiện có trong DB (employment_type, work_mode, work_location, benefits) hiển thị chỉ đọc phía HM; trống thì ghi chờ HR Manager bổ sung. reason hiển thị khi có.
- Chỉ tiêu, lương và deadline thuộc recruitment_sessions; API HM JD chưa trả phiên nên không điền dữ liệu mẫu vào form. Liên hệ/cách ứng tuyển chưa có cột/API trong phạm vi hiện tại.
- Không thay đổi BE/DB hoặc cho phép HM ghi các trường HR Manager.

### Cập nhật cách nhập kỹ năng

Kỹ năng cần có dùng textarea nhiều dòng giống mô tả/yêu cầu kinh nghiệm, bỏ nút thêm và tag chỉnh sửa. Mỗi dòng được chuẩn hóa thành một phần tử skills khi lưu; các dấu đầu dòng thông dụng được bỏ để bản xem trước không lặp dấu bullet. API/DB vẫn lưu mảng như cũ, giữ giới hạn tối đa 100 mục và 100 ký tự/mục. Bản xem trước vẫn trình bày danh sách yêu cầu kỹ năng.

### Xóa bản nháp

Dialog JD đã lưu ở DRAFT có nút Xóa bản nháp và xác nhận trước khi gọi `DELETE /api/v1/jds/{id}`. Hủy xác nhận không gửi request. Khi lỗi giữ dialog và hiển thị thông báo; thành công đóng dialog, xóa cache chi tiết, cập nhật danh sách. Không hiện nút xóa cho JD đã gửi hoặc bản mới chưa lưu. Xóa đồng nghĩa bỏ cả thay đổi chưa lưu trong dialog.

4 test FE tạm đạt (xác nhận/hủy/lỗi/ẩn nút khi đã gửi), file test đã được xóa theo yêu cầu. Không đổi DB schema.

## Mốc hoàn thành luồng HM cơ bản

Đã tích hợp tạo/lưu nháp, danh sách/tìm/lọc/phân trang, chi tiết, sửa nháp, xóa nháp có xác nhận, xem trước bản JD và gửi HR Manager. Luồng trạng thái hiện hành: `DRAFT → PENDING_COMPLETION`; sau gửi chỉ xem. Dấu \* tại tên vị trí là bắt buộc để lưu nháp; khi gửi còn bắt buộc cấp bậc, mô tả, kỹ năng và yêu cầu kinh nghiệm. Số tháng kinh nghiệm không bắt buộc.

Chưa có: HR Manager bổ sung/xác nhận hoàn thiện, xuất file PDF, đăng tuyển. Tab xem trước không phải chức năng xuất PDF. Các kết quả test ở từng mục ghi nhận lần kiểm tra tương ứng, không cộng thành một lần chạy duy nhất.

## HR Manager đã tích hợp FE

Mục Yêu cầu & JD nay chọn giao diện theo role. HR Manager có danh sách JD đã gửi, form 7 trường bổ sung, bản JD đầy đủ, xác nhận COMPLETED và lịch sử diff. Xem [hr-manager.md](hr-manager.md) cho quy tắc, API và cấu trúc code. Các ghi chú HR Manager chưa tích hợp ở các mốc trước chỉ mô tả hiện trạng lịch sử. Không thay đổi DB/BE trong lần tích hợp FE.

## Email liên hệ và email nhận CV — 03/11/2026

Email liên hệ thuộc JD gốc. Email nhận CV thuộc phiên, BE tự sinh và không cho sửa. HR xem/sao chép địa chỉ và hướng dẫn tại phiên được phân công; xuất bản PDF đăng tuyển từ phiên để có đúng email và hạn nộp. Nút trên JD gốc đổi tên thành Xuất JD gốc. Xem [UI và hướng dẫn kiểm tra](application-email.md).
