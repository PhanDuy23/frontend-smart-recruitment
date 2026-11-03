# CV từ Gmail tự động

Backend nhận CV tự động theo chu kỳ mặc định 60 giây, FE không cần mở để nhận. Luồng lưu S3, phân phiên và chờ duyệt giữ nguyên; chưa tự extract.

- Trang CV tiếp nhận đọc thêm connection.auto_sync từ API connection hiện có.
- Hiển thị đang đồng bộ bù hoặc lấy thay đổi mới, thời gian thành công, lỗi và thời điểm thử lại.
- Trạng thái connection cập nhật mỗi 30s; danh sách hàng chờ cập nhật mỗi 15s khi chế độ tự động bật và Gmail đã kết nối.
- Nút nhận thủ công giữ lại; worker và thao tác thủ công dùng lock chung, có thể trả 409 nếu đang bận. Không tự retry thao tác nhập thủ công.
- Phase incremental không đồng nghĩa toàn bộ backlog đã xử lý; last_success_at là lần hoàn thành một lượt gần nhất.
- Các role/luồng duyệt, lưu file và trích xuất không thay đổi.

BE thêm bảng gmail_sync_states để lưu checkpoint/tiến độ. Cấu hình, toàn bộ trường DB, migration và nguyên tắc quota/backoff: [tài liệu BE](../../../backend-smart-recruitment/docs/email-cv/auto-sync.md).

# Màn tiếp nhận

Xem [UI tiếp nhận CV](intake-workflow.md) về nhóm cần điều phối, lịch sử chuyển giao và xử lý CV trong phiên của HR.
