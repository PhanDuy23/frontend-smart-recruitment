# UI tiếp nhận CV

Cập nhật: 03/11/2026.

## CV tiếp nhận — HR Manager

- Mặc định **Cần điều phối**: chỉ CV chưa xác định phiên hoặc chưa có HR hợp lệ.
- **Đã chuyển vào phiên**: lịch sử bàn giao, chỉ đọc; có liên kết mở đúng phiên.
- **Đã loại**: xem ghi nhận và lý do loại.
- Chi tiết: xem file gốc, chọn phiên để chuyển cho HR, hoặc loại file kèm lý do. Bỏ nút tiếp nhận CV của HR Manager.
- Công cụ nhận thủ công thu gọn khi đã bật đồng bộ tự động; cơ chế nhận Gmail tự động giữ nguyên.

## CV trong phiên — HR phụ trách

Xem file gốc từ S3 trong cửa sổ chi tiết, tải xuống PDF/DOCX. Chỉ HR được phân công trong phiên đang mở có thao tác tiếp nhận/từ chối CV chờ kiểm tra. HR Manager xem theo dõi, không quyết định thay HR. BE kiểm tra quyền độc lập với giao diện.

CV được tiếp nhận xuất hiện tại CV Hub theo bộ lọc hiện có. Chuyển phiên hoặc tiếp nhận không tự chạy AI. Các thông tin chưa trích xuất phải thể hiện là chưa có dữ liệu.

## Kiểm tra thủ công

1. Đăng nhập Manager, mở CV tiếp nhận: mặc định chỉ thấy hồ sơ cần điều phối.
2. Chọn hồ sơ chưa xác định → chọn phiên có HR → chuyển; hồ sơ rời nhóm mặc định, xuất hiện trong lịch sử chuyển.
3. Mở phiên từ ghi nhận: Manager không có nút quyết định; HR đúng phiên thấy CV chờ kiểm tra và xem file gốc.
4. HR tiếp nhận: trạng thái đổi, không còn nút quyết định lại; CV Hub hiển thị hồ sơ.
5. File không hợp lệ: bắt buộc lý do ở màn điều phối; kiểm tra lại trong nhóm Đã loại.

Chi tiết API và database: `backend-smart-recruitment/docs/email-cv/intake-workflow.md`. Không thay đổi schema database trong lần cập nhật này.
