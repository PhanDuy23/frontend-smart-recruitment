# Liên kết JD và phiên tuyển dụng

## HR Manager

- Màn Yêu cầu & JD mặc định hiển thị tất cả JD đã gửi; thêm cột Phiên tuyển dụng và HR phụ trách.
- Mỗi dòng hiển thị phiên OPEN nếu có, nếu không thì phiên gần nhất; mã phiên bấm được. Không có lịch sử thì hiển thị Chưa mở phiên. Khi tải lỗi, hiển thị Tải lại phiên, không suy diễn là chưa mở.
- Trong chi tiết JD có tab Phiên tuyển dụng: lịch sử phân trang, trạng thái, HR, hạn nhận CV, tổng CV và CV chờ duyệt.
- Mở từ JD giữ cố định JD; chọn email HR và hạn nhận CV theo giờ Việt Nam. Form này chưa dùng lương/chỉ tiêu; gửi headcount=1 theo mặc định API hiện tại.
- Nếu JD còn chờ bổ sung, điền đủ thông tin rồi dùng Hoàn thiện JD & mở phiên. Sau thành công giữ nguyên cửa sổ và chuyển sang tab phiên vừa tạo; mã/trạng thái trên bảng cũng được làm mới.
- Nếu hoàn thiện thành công nhưng tạo phiên thất bại, JD giữ COMPLETED; thử lại không hoàn thiện thêm lần nữa.
- Một JD có nhiều phiên qua thời gian, tối đa một phiên OPEN. Đóng phiên hiện tại rồi dùng Mở đợt mới.
- Quyền tạo/đóng vẫn chỉ HR Manager; HR xem phiên được phân công theo quyền BE hiện có.

## API và điều hướng

- `GET /api/v1/hr-manager/jds/session-summaries?jd_ids=<uuid>&jd_ids=<uuid>`: tóm tắt cho tối đa 100 JD bằng một query BE.
- `GET /api/v1/recruitment-sessions?jd_id=<uuid>&page=1&page_size=10`: lịch sử phiên của JD, dùng API hiện có.
- `GET /api/v1/recruitment-sessions/{id}`: mở trực tiếp phiên ngay cả khi không nằm trong trang danh sách đầu tiên.
- Link Xem hồ sơ trong phiên tới `/recruitment-sessions?sessionId=<uuid>`; trang đích tự mở đúng danh sách CV. Quay lại danh sách bỏ query sessionId.

Không thêm bảng/cột DB. BE kiểm tra trùng trong transaction có khóa JD; CV của đợt cũ vẫn thuộc phiên cũ.
