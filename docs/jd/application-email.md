# JD đăng tuyển theo phiên

Cập nhật 03/11/2026.

- JD gốc có **Email liên hệ** để hỏi thông tin; HR Manager nhập khi hoàn thiện. Không dùng trường này làm khóa phân loại CV.
- Mở phiên không nhập mã/email. BE tự sinh và lưu email nhận CV riêng; FE gửi JD, HR, thời hạn và các thông tin phiên hiện có.
- Danh sách phiên trong JD hiển thị email nhận CV. Mở **Vị trí tuyển dụng → phiên** để xem bảng Thông tin đăng tuyển: email chỉ đọc, sao chép email, sao chép hướng dẫn ứng tuyển, liên kết mailto điền sẵn người nhận/tiêu đề.
- **Xem trước / xuất JD của phiên** gọi API PDF của phiên. Tải xuống dùng chính Blob đang xem; không tạo lại tài liệu khác. PDF có email nhận CV, email liên hệ, hạn nộp theo giờ Việt Nam và nút ứng tuyển qua email.
- **Xuất JD gốc** trên màn JD giữ chức năng cũ. Đăng bài cho một đợt phải dùng bản xuất từ phiên.
- Phiên đóng/hết hạn vẫn xem được email lịch sử, nhưng không có nút tạo bản đăng tuyển hoặc mailto. BE chặn yêu cầu xuất trực tiếp. Phiên thiếu email hiển thị thông báo cấu hình, không tạo địa chỉ giả.
- Đổi HR không đổi email; đợt mới của cùng JD có email khác. Không yêu cầu ứng viên tự gõ mã phiên khi gửi đúng địa chỉ.

## Kiểm tra trên web

1. Manager mở JD hoàn thiện → chọn HR → mở phiên, không nhập email/mã.
2. Trong danh sách phiên của JD, kiểm tra có email riêng → mở phiên.
3. Sao chép hướng dẫn và mở mailto: địa chỉ nhận là email của phiên, tiêu đề có mã.
4. Xem trước JD → tải PDF; email và hạn nộp phải đúng phiên, bố cục tài liệu tải xuống giữ nguyên.
5. Đăng nhập HR được phân công: xem cùng email/bản JD và CV của phiên; HR khác không truy cập được.
6. Từ tài khoản email khác gửi CV đến alias; sau lượt đồng bộ, CV vào phiên chờ HR kiểm tra. Gửi thiếu/sai mã hoặc vào phiên đóng → Manager điều phối.

Đặc tả BE và thay đổi database: [Email nhận CV theo phiên](../../../backend-smart-recruitment/docs/recruitment-sessions/application-email.md). Không thêm bảng; bổ sung `recruitment_sessions.application_email`.
