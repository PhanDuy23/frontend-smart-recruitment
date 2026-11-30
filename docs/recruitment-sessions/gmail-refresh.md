# Làm mới CV từ Gmail

- Nút làm mới trong phiên và trang `dashboard?section=email` gọi `POST /api/v1/email-cv/sync?max_messages=50`, sau đó tải lại danh sách từ DB.
- BE quét hộp thư chung và phân CV theo email nhận của phiên; không giới hạn quét riêng phiên đang xem.
- HR và HR Manager được gọi API quét. BE đã có khóa chống quét đồng thời; FE dùng chung request đang chạy và khóa nút trong lúc xử lý.
- Nếu quét lỗi, hiển thị thông báo và vẫn tải lại dữ liệu đã có trong DB. Mỗi lần bấm quét tối đa 50 thư.
- Khi mở trang, kiểm tra kết nối Gmail: xanh khi đã kết nối; vàng khi cần kết nối hoặc cấu hình; lỗi mạng hiển thị riêng. HR Manager mở Google OAuth trong cửa sổ riêng, sau đó quay lại kiểm tra kết nối. HR chỉ xem trạng thái và liên hệ HR Manager khi cần cấp lại quyền.
