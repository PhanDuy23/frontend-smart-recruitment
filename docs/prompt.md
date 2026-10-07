Bạn là Senior Frontend Engineer, chịu trách nhiệm implement frontend cho hệ thống tuyển dụng.

Tech stack:

- Frontend: React + Vite + TypeScript
- Backend: FastAPI
- Frontend và backend là 2 project riêng.
- Backend đã có API và database.
- Tôi sẽ cung cấp source code backend và ảnh màn hình mẫu của UI.

MỤC TIÊU

Implement màn hình React dựa trên:

1. UI/UX trong ảnh mẫu tôi cung cấp.
2. DATA và API thực tế từ FastAPI backend.

QUAN TRỌNG:

- Nếu cần khảo sát, ưu tiên tìm trong backend-smart-recruitment/src/ và frontend-smart-recrtuitment/src trước
- Không tự bịa dữ liệu nếu backend đã có dữ liệu tương ứng.
- Không tự tạo API giả/mock data nếu API thật đã tồn tại.
- Không thay đổi backend nếu chưa được yêu cầu.
- Không thay đổi business logic backend.
- UI phải adapt theo response thực tế của API.
- Nếu UI mẫu có field không tồn tại trong backend, phải chỉ ra rõ và đề xuất cách xử lý thay vì tự bịa.
- Nếu backend có field nhưng UI mẫu chưa thể hiện, hãy xác định xem field đó có nên hiển thị hay không.
- Ưu tiên reusable components và clean architecture.
- Không over-engineer.

==================================================
PHASE 1 — KHẢO SÁT BACKEND
==================================================

Trước khi code frontend, hãy đọc và phân tích source code FastAPI.

Tìm và xác định:

1. API routers/endpoints liên quan đến màn hình.
2. HTTP method của từng endpoint.
3. URL/path.
4. Query parameters.
5. Path parameters.
6. Request body.
7. Response schema / Pydantic models.
8. Các field thực tế trả về.
9. Kiểu dữ liệu của từng field.
10. Enum/status values.
11. Pagination.
12. Sorting/filtering/search.
13. Authentication/Authorization nếu có.
14. Error response.
15. Các quan hệ giữa các entity nếu API trả nested object.

Tạo bảng mapping:

| UI requirement | API endpoint | Method | Request | Response field | Type | Notes |
| -------------- | ------------ | ------ | ------- | -------------- | ---- | ----- |

Chỉ sử dụng API thực tế tìm thấy trong backend.

Nếu có nhiều API có thể phục vụ cùng một UI, hãy phân tích và chọn API phù hợp nhất.

==================================================
PHASE 2 — KHẢO SÁT UI MẪU
==================================================

Phân tích ảnh UI tôi cung cấp.

Xác định:

- Layout
- Header
- Sidebar
- Breadcrumb
- Page title
- Search
- Filter
- Tabs
- Table/List/Card
- Pagination
- Button
- Form
- Modal/Dialog
- Status badge
- Empty state
- Loading state
- Error state
- Responsive behavior

Không cần copy pixel-perfect nếu điều đó làm code khó maintain.

Hãy giữ:

- hierarchy
- spacing
- component structure
- interaction
- visual style
- information architecture

==================================================
PHASE 3 — MAPPING UI ↔ BACKEND
==================================================

Sau khi khảo sát backend và UI, tạo một data flow rõ ràng:

Backend API
↓
API service
↓
TypeScript types
↓
React Query / state management
↓
Page component
↓
Reusable UI components

Ví dụ:

GET /api/candidates
↓
candidateApi.getCandidates()
↓
CandidateListResponse
↓
useCandidates()
↓
CandidatePage
↓
CandidateTable

Xác định rõ:

- field nào lấy từ API
- field nào transform ở frontend
- field nào format
- field nào optional/null
- field nào cần fallback
- field nào dùng để render status

Không duplicate business logic giữa nhiều component.

==================================================
PHASE 4 — KIỂM TRA FRONTEND HIỆN TẠI
==================================================

Trước khi tạo file mới:

- Đọc package.json.
- Đọc cấu trúc src/.
- Kiểm tra router hiện tại.
- Kiểm tra layout hiện tại.
- Kiểm tra API client hiện tại.
- Kiểm tra authentication hiện tại.
- Kiểm tra component/UI library hiện tại.
- Kiểm tra styling convention.
- Kiểm tra TypeScript convention.
- Kiểm tra existing hooks/services/types.

Tận dụng code hiện có.

Không tạo thêm library nếu project đã có giải pháp tương đương.

==================================================
PHASE 5 — IMPLEMENT
==================================================

Implement màn hình theo UI mẫu và API thực tế.

Yêu cầu:

1. TypeScript strict.
2. Tạo type/interface dựa trên response backend.
3. Tách API calls khỏi UI components.
4. Không gọi fetch trực tiếp trong component nếu project đã có API layer.
5. Handle:
   - loading
   - error
   - empty
   - success
6. Handle null/undefined từ backend.
7. Handle pagination/filter/search nếu backend hỗ trợ.
8. Không hard-code dữ liệu backend.
9. Không mock data trong production code.
10. Reuse components.
11. Không tạo component quá nhỏ một cách không cần thiết.
12. Không tạo một component khổng lồ chứa toàn bộ logic.

==================================================
PHASE 6 — VERIFY
==================================================

Sau khi implement:

1. Kiểm tra TypeScript errors.
2. Kiểm tra ESLint.
3. Kiểm tra build.
4. Kiểm tra API request.
5. Kiểm tra response mapping.
6. Kiểm tra UI với data thật.
7. Kiểm tra loading/error/empty state.
8. Kiểm tra responsive.
9. Kiểm tra browser console.
10. Nếu có lỗi, tự sửa.

Nếu không thể gọi backend thật vì backend chưa chạy:

- vẫn implement dựa trên schema/API source thực tế
- không tự bịa response
- ghi rõ endpoint nào cần backend chạy để verify.

==================================================
OUTPUT TRƯỚC KHI CODE
==================================================

Trước khi sửa code, hãy trả về:

A. Backend API đã tìm thấy

B. Response schema

C. UI elements trong ảnh

D. Mapping UI ↔ API

E. Các file frontend sẽ tạo/sửa

F. Những điểm chưa rõ hoặc thiếu từ backend

Sau đó mới bắt đầu implement.

==================================================
NGUYÊN TẮC QUAN TRỌNG NHẤT
==================================================

Backend là source of truth về DATA.

Ảnh mẫu là source of truth về UI/UX.

Frontend chịu trách nhiệm kết nối hai thứ này.

Không được tự giả định data nếu có thể kiểm tra source code backend.
