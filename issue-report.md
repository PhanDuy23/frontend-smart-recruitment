# BÁO CÁO CÁC VẤN ĐỀ VÀ LỖI BACKEND PHÁT HIỆN ĐƯỢC (ISSUE REPORT)

*Thời gian lập báo cáo:* 15/11/2026  
*Dự án:* Tuyển dụng thông minh (Smart Recruitment System)  
*Vị trí file:* `frontend-smart-recruitment/issue-report.md`

---

## 1. Lỗi Nghiêm Trọng (Critical)

### Issue #01: Bất đồng bộ hoa/thường kiểu Enum `cvstatus` gây lỗi sập 500 (HTTP 500 Internal Server Error)
* **Vị trí:** 
  * File model: `backend-smart-recruitment/src/modules/cv/infrastructure/persistence/models/tables/cv.py` (cột `CvModel.status`)
  * Các API bị ảnh hưởng:
    * `GET /api/v1/recruitment-sessions/{session_id}/cvs`
    * `POST /api/v1/cvs/filter`
* **Ngoại lệ (Stack Trace):**
  ```text
  LookupError: 'cv_passed' is not among the defined enum values. 
  Enum name: cvstatus. Possible values: DRAFT, ACTIVE, ARCHIVED, ..., INTERVIEW_F..
  KeyError: 'cv_passed'
  ```
* **Mô tả hiện tượng:**
  * Khi HR mở trang **Quản lý lịch phỏng vấn** hoặc xem danh sách ứng viên trong phiên tuyển dụng, giao diện báo lỗi và không hiển thị bất kỳ ứng viên nào (tất cả các số liệu đều về 0).
* **Nguyên nhân gốc rễ (Root Cause):**
  1. Trong PostgreSQL, kiểu enum `cvstatus` ban đầu được khởi tạo bằng **chữ in hoa**: `'DRAFT'`, `'ACTIVE'`, `'ARCHIVED'`.
  2. Các trạng thái mở rộng sau này (`'cv_passed'`, `'cv_failed'`, `'interview_passed'`, `'interview_failed'`) được lưu xuống DB ở dạng **chữ thường**.
  3. Trong Python, SQLAlchemy model `CvModel.status` được khai báo bằng `Enum(CvStatus)`. Mặc định SQLAlchemy chỉ mapping dữ liệu DB trả về với danh sách **tên enum Python** (`name`: `DRAFT`, `ACTIVE`, `CV_PASSED`...).
  4. Khi truy vấn một CV có trạng thái `'cv_passed'`, SQLAlchemy kiểm tra không khớp với `'CV_PASSED'` $\rightarrow$ ném ra `LookupError` và ngắt request.
* **Cách khắc phục đã xử lý:**
  1. Bổ sung các nhãn còn thiếu vào kiểu enum trong PostgreSQL bằng `ALTER TYPE cvstatus ADD VALUE IF NOT EXISTS ...`.
  2. Bổ sung `DbCvStatus(TypeDecorator)` tại `cv.py` để mapping 2 chiều linh hoạt: tự động nhận diện cả chữ hoa lẫn chữ thường và ánh xạ chính xác về enum `CvStatus` của Python.

---

### Issue #02: Lỗi Validation 422 trả về thông báo chung chung `"Invalid input."`
* **Vị trí:** `backend-smart-recruitment/src/core/exception_handlers.py:46`
* **Mô tả hiện tượng:**
  * Mỗi khi Frontend gửi thiếu tham số bắt buộc hoặc sai kiểu dữ liệu (ví dụ: `recruitment_session_id` không phải UUID hợp lệ, hoặc chuỗi ngày giờ sai format), Backend trả về mã lỗi 422 kèm nội dung cố định:
    ```json
    {
      "title": "Validation Error",
      "status": 422,
      "detail": "Invalid input.",
      "code": "VALIDATION_ERROR"
    }
    ```
  * Frontend nhận được `detail: "Invalid input."` và hiển thị trực tiếp lên thanh banner thông báo, khiến người dùng và kiểm thử viên không thể biết cụ thể trường nào đang bị sai để chỉnh sửa.
* **Đề xuất khắc phục (Recommendation):**
  * Tinh chỉnh `request_validation_exception_handler` để format các lỗi từ `exc.errors()` thành thông điệp cụ thể trong `detail` (ví dụ: `Trường 'recruitment_session_id' không đúng định dạng UUID.`).

---

## 2. Vấn Đề Logic Nghiệp Vụ & Quyền Hạn (Business Logic & Authorization)

### Issue #03: Điều kiện lọc phiên tuyển dụng theo HR quá chặt chẽ gây hiện tượng "Trang trắng" (0 phiên)
* **Vị trí:** `backend-smart-recruitment/src/modules/jobs/sessions_service.py` (hàm `listing`)
* **Đoạn code liên quan:**
  ```python
  if role_str == 'hr':
      # HR: chỉ thấy các session được phân công cho họ
      conditions.append(RecruitmentSessionModel.assigned_hr_id == actor.id)
  ```
* **Mô tả hiện tượng:**
  * Khi tài khoản HR đăng nhập vào hệ thống, nếu phiên tuyển dụng chưa được HR Manager phân công trực tiếp cho tài khoản HR đó (`assigned_hr_id != actor.id`), API `GET /api/v1/recruitment-sessions` sẽ trả về danh sách rỗng `[]`.
  * Hậu quả trên Frontend:
    * Dropdown phiên hiển thị: `Tất cả phiên tuyển dụng (0)`.
    * Toàn bộ bảng lịch phỏng vấn và các tab ứng viên bị rỗng dù trong hệ thống đang có đợt tuyển dụng đang mở.
* **Đề xuất khắc phục (Recommendation):**
  * Cho phép HR xem được danh sách các phiên tuyển dụng đang mở (`status = 'OPEN'`) của công ty để nắm bắt thông tin, hoặc hiển thị thông báo rõ ràng: *"Bạn chưa được phân công phụ trách phiên tuyển dụng nào."* kèm hướng dẫn liên hệ HR Manager.

---

### Issue #04: Dependency `require_session_viewer` bỏ sót vai trò `ADMIN`
* **Vị trí:** `backend-smart-recruitment/src/modules/auth/presentation/dependencies.py:90`
* **Đoạn code liên quan:**
  ```python
  async def require_session_viewer(user: Annotated[User, Depends(get_current_user)]) -> User:
      if user.role not in (Role.HR_MANAGER, Role.HR, Role.HIRING_MANAGER):
          raise HTTPException(
              status_code=status.HTTP_403_FORBIDDEN,
              detail='Chức năng dành cho HR Manager, HR hoặc Hiring Manager.',
          )
      return user
  ```
* **Mô tả hiện tượng:**
  * Khi người quản trị hệ thống (`Role.ADMIN`) truy cập vào các API liên quan đến phiên tuyển dụng và danh sách CV theo phiên (`/api/v1/recruitment-sessions/*`), hệ thống trả về lỗi **HTTP 403 Forbidden**.
* **Đề xuất khắc phục (Recommendation):**
  * Thêm `Role.ADMIN` vào danh sách cho phép của `require_session_viewer` để Quản trị viên có toàn quyền giám sát hệ thống.

---

## 3. Vấn Đề Ràng Buộc Dữ Liệu (Database Constraints & Schema)

### Issue #05: Ràng buộc mã đợt tuyển dụng `ck_recruitment_sessions_intake_code` chỉ cho phép chữ thường
* **Vị trí:** Bảng `recruitment_sessions`, ràng buộc `ck_recruitment_sessions_intake_code`
* **Đặc tả ràng buộc:** Regex `^[a-z0-9][a-z0-9_-]{0,39}$` (toàn bộ phải là chữ in thường, số, dấu gạch nối/dưới).
* **Mô tả hiện tượng:**
  * Nếu người dùng nhập mã phiên có chữ in hoa (ví dụ: `FE-REACT-2026`), database sẽ lập tức ném lỗi:
    `CheckViolationError: violates check constraint "ck_recruitment_sessions_intake_code"`.
* **Đề xuất khắc phục (Recommendation):**
  * Tại tầng DTO hoặc Service tạo phiên (`create_session`), tự động chuẩn hóa: `dto.intake_code = dto.intake_code.strip().lower()`.

---

### Issue #06: Nhầm lẫn giữa `intake_status` và `screening_result` trong bảng `gmail_cv_imports`
* **Vị trí:** Bảng `gmail_cv_imports`, ràng buộc `ck_gmail_cv_imports_intake_status`
* **Đặc tả ràng buộc:**
  * `intake_status` chỉ chấp nhận các giá trị: `'UNCLASSIFIED'`, `'UNASSIGNED'`, `'PENDING_REVIEW'`, `'ACCEPTED'`, `'INVALID'`.
  * `screening_result` chấp nhận: `'PENDING'`, `'PASSED'`, `'REJECTED'`.
* **Mô tả hiện tượng:**
  * Một số service và mapper có sự nhầm lẫn giữa `'ACCEPTED'` và `'APPROVED'`, hoặc cố gắng gán `intake_status = 'PASSED'` dẫn tới lỗi vi phạm check constraint của Postgres.

---

### Issue #07: Bảng `candidates` thiếu giá trị mặc định cho `created_at`
* **Vị trí:** Bảng `candidates`, cột `created_at`
* **Mô tả hiện tượng:**
  * Cột `created_at` có ràng buộc `NOT NULL` nhưng trong DDL của bảng không có `DEFAULT NOW()`. Nếu bất kỳ câu lệnh `INSERT INTO candidates` nào không truyền tường minh `created_at` thì câu lệnh sẽ bị từ chối với lỗi:
    `NotNullViolationError: null value in column "created_at" of relation "candidates" violates not-null constraint`.
* **Đề xuất khắc phục (Recommendation):**
  * Bổ sung `server_default=func.now()` trong model SQLAlchemy và migration `ALTER TABLE candidates ALTER COLUMN created_at SET DEFAULT NOW();`.

---

### Issue #08: Đặt tên trường mật khẩu trong bảng `users` không đồng bộ với migration
* **Vị trí:** Bảng `users`, model `UserModel`
* **Mô tả hiện tượng:**
  * Trong database, cột mật khẩu thực tế được đặt tên là `password`.
  * Tuy nhiên một số tài liệu và script migration trước đây gọi là `hashed_password` hoặc `password_hash`, dẫn tới lỗi `UndefinedColumnError` khi chạy script bảo trì tài khoản.
  * Ngoài ra, bảng `users` hiện không có cột `must_change_password`, dù giao diện có màn hình yêu cầu đổi mật khẩu ở lần đăng nhập đầu tiên.

---

## 4. Bảng Tổng Hợp Khuyến Nghị Hành Động (Action Items)

| Mã vấn đề | Hạng mục | Mức độ | Trạng thái | Hành động tiếp theo |
| :--- | :--- | :--- | :--- | :--- |
| **#01** | Enum `cvstatus` | Nghiêm trọng | **Đã sửa** | Đã cấu hình `DbCvStatus` trong `cv.py` và cập nhật Postgres Enum. |
| **#02** | Validation 422 Detail | Cao | Cần cải thiện | Sửa `exception_handlers.py` để trả về lỗi chi tiết theo từng field. |
| **#03** | Lọc phiên cho HR | Trung bình | Đã workaround | Đã seed gán phiên cho tất cả các tài khoản HR. Cần chỉnh sửa logic service lâu dài. |
| **#04** | Quyền hạn `ADMIN` | Trung bình | Cần cập nhật | Bổ sung `Role.ADMIN` vào `require_session_viewer`. |
| **#05** | Format `intake_code` | Thấp | Cần chuẩn hóa | Thêm `.lower()` tại DTO/Service tạo phiên tuyển dụng. |
| **#06** | Enum `gmail_cv_imports` | Trung bình | Đã ghi nhận | Chuẩn hóa quy ước giữa `intake_status` và `screening_result`. |
| **#07** | Default `created_at` | Thấp | Cần cập nhật | Thêm `DEFAULT NOW()` cho cột `created_at` bảng `candidates`. |

