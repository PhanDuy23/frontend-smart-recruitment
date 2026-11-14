# Nhận CV Gmail — quét thủ công trên FE

Màn CV tiếp nhận/điều phối dành cho HR Manager có nút **Quét mail mới**. Chu kỳ tự động của BE hiện là 24 giờ; thao tác này cho phép nhận CV ngay, không phải reload trình duyệt.

## Kết nối Gmail

FE đọc `GET /api/v1/email-cv/connection`. Kết nối hợp lệ chỉ hiển thị mailbox, không yêu cầu kết nối mỗi lần mở FE. Khi configured và chưa connected/requires_reconnect, hiện nút **Kết nối Gmail/Kết nối lại Gmail**, khóa quét đến khi connected.

Nút kết nối mở popup ngay từ thao tác click, gọi `POST /api/v1/email-cv/oauth/start` có browser cookie rồi chuyển popup tới authorization_url. HR Manager chọn đúng mailbox BE cấu hình và cấp quyền Google. BE xử lý callback, lưu token mã hóa trong DB; FE chỉ poll trạng thái 3 giây/lần khi đang cấp quyền (tối đa 10 phút), tự đóng popup khi connected. Không đưa access/refresh token Google vào FE. Có kiểm tra lại thủ công nếu cửa sổ Google đã xong; khi trình duyệt chặn popup hiển thị hướng dẫn cho phép popup.

Không cần kết nối lại sau mỗi lần chạy FE/BE nếu DB/token/key/mailbox/client vẫn hợp lệ. Access token ngắn hạn được BE tự refresh; requires_reconnect cần OAuth lại. FE không bỏ qua cờ reconnect hoặc sửa token DB. Test chỉ dùng mock, không tự cấp quyền Google thay người dùng.

- Gọi API có sẵn `POST /api/v1/email-cv/sync?max_messages=10`, Bearer token. Chọn 10/20/50 thư mỗi lượt; đây là số email, không phải số CV hoặc số request AI.
- Khóa nút khi đang quét, không tự retry mutation. Khi lỗi/timeout, kiểm tra kết quả hiện có trước khi quét lại; BE chống nhập trùng attachment.
- Hiển thị số thư đã quét/file nhập/bỏ qua/lỗi, chi tiết từng file bỏ qua/lỗi. Có page token thì nút **Quét tiếp các thư còn lại** gửi page_token; không tự lặp tất cả trang.
- Thành công làm mới cache danh sách CV tiếp nhận và phiên. Nút **Làm mới danh sách** chỉ gọi API đọc dữ liệu đã lưu, không quét Gmail.
- CV đã gắn phiên có thể không xuất hiện trong bộ lọc CV ngoài phiên; nút **Xem CV chờ HR kiểm tra** chuyển bộ lọc PENDING_REVIEW và xóa từ khóa để tra cứu.
- Không extract AI hoặc gửi email cho ứng viên khi bấm quét. Không thêm API BE mới, không sửa checkpoint/chu kỳ tự động từ FE. Lượt quét thủ công dùng API phân trang hiện có, không phải push realtime.

Đã kiểm tra TypeScript, lint và 7 test Gmail intake (mock API), gồm reconnect khi cần, quét/thành công/refetch/trang tiếp theo/lỗi giữ dữ liệu cũ. Có nút dừng chờ nếu người dùng hủy popup Google. Không gọi Gmail thật khi test.
