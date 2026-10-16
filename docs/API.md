# API Specification & Data Flow for CV Module

Tài liệu này đặc tả Data Flow và API Contracts phục vụ màn hình danh sách CV và chi tiết CV, ánh xạ trực tiếp từ cấu trúc Clean Architecture của Backend sang Frontend.

---

## 1. Kiến trúc Data Flow

```text
FastAPI Backend (Clean Architecture)
  │  GET /cvs               (List & Pagination)
  │  GET /cvs/{id}          (Detail & Aggregation)
  ▼
Frontend Infrastructure
  │  HttpClient (Axios instance với interceptors)
  ▼
Frontend Repositories & Hooks
  │  CVRepositoryImpl -> useGetApi (TanStack React Query)
  ▼
Frontend Application / Domain
  │  Domain Models (CVListItem, CVDetail)
  ▼
Presentation Components
  │  CVHubPage (Container)
  │  CandidateCard (Card Kanban theo UI mẫu: Name, Score, Role, Skills, Days in stage, % Fit)
  │  CVDetailDrawer / Modal (Chi tiết CV)
```

---

## 2. API Endpoints Specification

### 2.1. Lấy danh sách CV (List CV)

- **Endpoint:** `GET /cvs`
- **Mô tả:** Lấy danh sách ứng viên/CV phân trang, hỗ trợ tìm kiếm và lọc.
- **Query Parameters:**
  | Parameter | Type | Required | Description |
  | :--- | :--- | :--- | :--- |
  | `page` | `integer` | Không | Trang hiện tại (mặc định: `1`) |
  | `page_size` | `integer` | Không | Số lượng bản ghi mỗi trang (mặc định: `10`, tối đa: `100`) |
  | `search` | `string` | Không | Tìm kiếm theo tên ứng viên, vị trí, kỹ năng |
  | `level` | `string` | Không | Lọc theo cấp bậc (Junior, Middle, Senior, Leader,...) |
  | `tenant_id`| `uuid` | Không | Lọc theo tenant (nếu có context đa khách hàng) |

- **Response Body (`PaginatedResponse<CVListItemDTO>`):**

```json
{
  "success": true,
  "data": [
    {
      "id": "e0b0e51e-b816-4d2b-9e2e-2f342f1cf59b",
      "candidate_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      "candidate_name": "Laura Méndez",
      "role_title": "UX Researcher",
      "level": "Senior",
      "years_of_experience": 5.0,
      "skills": ["User research", "Surveys"],
      "score": 4.8,
      "fit_percentage": 88,
      "status": "PUBLISHED",
      "processing_status": "COMPLETED",
      "created_at": 1773302400.0,
      "updated_at": 1773734400.0
    }
  ],
  "pagination": {
    "total": 24,
    "page": 1,
    "page_size": 10,
    "skip": 0
  }
}
```

---

### 2.2. Lấy chi tiết CV (CV Detail)

- **Endpoint:** `GET /cvs/{id}`
- **Path Parameters:**
  | Parameter | Type | Description |
  | :--- | :--- | :--- |
  | `id` | `uuid` | ID của CV |

- **Response Body (`DataResponse<CvDetailDTO>`):**

```json
{
  "success": true,
  "data": {
    "id": "e0b0e51e-b816-4d2b-9e2e-2f342f1cf59b",
    "tenant_id": "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    "title": "UX Researcher",
    "summary": "Experienced UX researcher with 5+ years of qualitative and quantitative user research...",
    "total_years_of_experience": 5.0,
    "expected_salary": 2500.0,
    "currency": "USD",
    "available_from": 1774000000.0,
    "processing_status": "COMPLETED",
    "status": "PUBLISHED",
    "candidate": {
      "id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      "full_name": "Laura Méndez",
      "email": "laura.mendez@example.com",
      "phone_number": "+1234567890",
      "address": "Madrid, Spain",
      "date_of_birth": 789123456.0,
      "gender": "FEMALE",
      "linked_in_url": "https://linkedin.com/in/lauramendez",
      "github_url": null,
      "portfolio_url": "https://lauramendez.design",
      "created_at": 1773302400.0,
      "updated_at": 1773734400.0
    },
    "cv_level": {
      "id": "c1c2c3c4-0000-0000-0000-000000000001",
      "name": "Senior",
      "description": "Senior level candidate"
    },
    "files": [
      {
        "id": "f1f2f3f4-0000-0000-0000-000000000001",
        "file_name": "Laura_Mendez_CV.pdf",
        "file_path": "./uploads/cvs/laura_mendez_cv.pdf",
        "file_size": 204850,
        "content_type": "application/pdf"
      }
    ],
    "work_experiences": [
      {
        "id": "w1",
        "company_name": "Acme Corp",
        "position": "Lead UX Researcher",
        "start_date": "2021-01-01",
        "end_date": null,
        "is_current": true,
        "description": "Led user research initiatives across 4 product teams."
      }
    ],
    "educations": [
      {
        "id": "e1",
        "institution_name": "Universidad Complutense de Madrid",
        "degree": "Bachelor of Psychology",
        "field_of_study": "Human Factors",
        "start_date": "2015-09-01",
        "end_date": "2019-06-30"
      }
    ],
    "projects": [],
    "certificates": [],
    "skills": [
      {
        "cv_skill_id": "cs1",
        "skill_id": "s1",
        "skill_type": "TECHNICAL",
        "name": "User research",
        "description": null,
        "years_of_experience": 5.0
      },
      {
        "cv_skill_id": "cs2",
        "skill_id": "s2",
        "skill_type": "TECHNICAL",
        "name": "Surveys",
        "description": null,
        "years_of_experience": 4.0
      }
    ],
    "languages": []
  }
}
```

---

## 3. UI ↔ Backend Field Mapping

| UI Item (Card trên giao diện mẫu) | Thuộc tính Backend                         | Kiểu dữ liệu        | Ghi chú & Fallback                                 |
| :-------------------------------- | :----------------------------------------- | :------------------ | :------------------------------------------------- |
| **Họ tên ứng viên**               | `candidate_name` / `candidate.full_name`   | `string`            | Bắt buộc hiển thị ở đầu Card                       |
| **Score của CV**                  | `score`                                    | `number \| null`    | Hiển thị dạng `★ 4.3`, `★ 4.8` hoặc `☆ -` nếu null |
| **Vị trí (Role title)**           | `role_title` / `cv.title`                  | `string`            | Ví dụ: `UX Researcher`, `Product Designer`         |
| **Danh sách kỹ năng (Skills)**    | `skills` (`string[]` hoặc `skills[].name`) | `array`             | Hiển thị dạng pills bo tròn màu xám nhẹ            |
| **Thời gian lưu trong stage**     | `days_in_stage` hoặc tính từ `updated_at`  | `number` / `string` | Render `X days in stage`                           |
| **Tỷ lệ phù hợp (`% fit`)**       | `fit_percentage`                           | `number \| null`    | Hiển thị `XX% fit` ở góc phải chân Card            |
