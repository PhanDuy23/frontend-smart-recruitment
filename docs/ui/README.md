# Quy ước giao diện workspace

Áp dụng cho khung ứng dụng, JD của HM/HR Manager, phiên tuyển dụng và CV tiếp nhận.

- Chữ nội dung/bảng 14px, mô tả 14px, metadata 12–13px, tiêu đề trang 24–26px. Input, dropdown và nút thao tác tối thiểu 40px ở các màn chính.
- Nền xám trung tính, nội dung trắng, màu hành động xanh `#2563eb`. Trạng thái nghiệp vụ có nhãn và màu riêng; không chỉ dựa vào màu để phân biệt.
- Menu chính chỉ liệt kê chức năng khả dụng cho role. Các mục còn lại vẫn bị khóa, gom trong **Chức năng khác** để không lấn chỗ thao tác chính.
- Tổng quan dùng liên kết thật theo role; bỏ số liệu mẫu, hero quảng bá và khẩu hiệu. Không thêm số liệu khi chưa có API.
- Danh sách JD đi thẳng vào tìm kiếm, bộ lọc và bảng. Bỏ hướng dẫn ba bước lặp lại trên đầu trang; biểu mẫu vẫn có checklist trường cần điền.
- Sidebar 240px, header 64px, padding trang 24–28px; màn nhỏ chuyển sidebar sang menu trượt. Bảng cuộn ngang trong khối của nó, không kéo rộng cả trang.
- Icon sidebar dùng SVG nét thống nhất. Nút hiện tại có `aria-current`, menu di động có `aria-expanded`, các thao tác có trạng thái focus bàn phím.

Thay đổi này chỉ cập nhật cách trình bày, không thay đổi API, DB hoặc quy trình phê duyệt/phân công/duyệt CV. Các quy tắc nghiệp vụ lấy từ master hiện tại; những thay đổi trước đó được giữ trong stash riêng.
