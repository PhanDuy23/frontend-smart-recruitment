# Frontend — tích hợp API độ chính xác extract CV

Repo monorepo (cùng thư mục cha `datn/`):

| Project | Path |
|---------|------|
| Backend | `backend-smart-recruitment/` |
| Frontend | `frontend-smart-recruitment/` (Vite, React 19, TanStack Router/Query, Axios) |

Tài liệu **dành cho UI**: endpoint, envelope response, cấu trúc `data` để map biểu đồ.  
Quy trình nghiệp vụ / methodology: [extraction-accuracy-evaluation.md](./extraction-accuracy-evaluation.md).

## Gắn vào codebase FE hiện tại

| Việc | Gợi ý file (trong `frontend-smart-recruitment/`) |
|------|--------------------------------------------------|
| Thêm URL constant | `src/shared/endpoints.ts` → `CV.EXTRACTION_ACCURACY`, `CV.EXTRACTION_ACCURACY_BY_SESSION` |
| Gọi HTTP | `src/infrastructure/services/cvApi.ts` (cùng pattern `cvApi.filter`) |
| Types | `src/domain/models/ExtractionAccuracy.ts` (hoặc cạnh `CV.ts`) |
| React Query key | `src/shared/queryKeys.ts` |
| Repository (nếu dùng layer) | `application/repositories` + `infrastructure/repositories` theo `CVRepository` |
| Route / màn | TanStack file route dưới `src/routes/_app/` — ví dụ tab trong phiên: `recruitment-sessions.tsx` hoặc route con `recruitment-sessions/$sessionId/extraction-accuracy` |
| MSW (dev) | `src/mocks/handlers.ts` nếu `VITE_APP_ENABLE_MSW` |

## Auth & base URL

- Base: `/api/v1`
- Header: `Authorization: Bearer <access_token>`
- Role: **HR** (`require_hr`) — user không đủ quyền → 401/403.

## Envelope chung

Mọi endpoint success trả:

```json
{
  "success": true,
  "data": { ... }
}
```

Frontend luôn đọc payload từ **`response.data`** (sau khi axios/fetch parse JSON).

## Endpoints

| Mục đích | Method | Path | Query |
|----------|--------|------|--------|
| Dashboard phiên (~30 CV) | `GET` | `/cvs/extraction-accuracy` | `recruitment_session_id` (bắt buộc), `months_tolerance` (tùy chọn, default `2`) |
| Chi tiết 1 CV | `GET` | `/cvs/{cvId}/extraction-accuracy` | `months_tolerance` (tùy chọn) |

**Lưu ý routing:** path tổng hợp là `/cvs/extraction-accuracy` (không có `{id}`), tránh nhầm với `/cvs/{id}`.

### Ví dụ gọi API

```ts
const sessionId = '...'; // recruitment_session_id đang mở
const res = await api.get('/cvs/extraction-accuracy', {
  params: { recruitment_session_id: sessionId, months_tolerance: 2 },
});
const payload = res.data.data; // envelope
```

## Response — dashboard phiên (`GET /cvs/extraction-accuracy`)

```ts
interface SessionExtractionAccuracy {
  recruitment_session_id: string;
  months_tolerance: number;
  cv_count: number;
  evaluated_count: number;      // CV có baseline + so sánh được
  with_baseline: number;
  overall: {
    mean_field_accuracy: number | null;
    mean_macro_entity_f1: number | null;
  } | null;
  dashboard: Dashboard | null;  // null nếu chưa có CV nào đánh giá được
  per_cv: CvAccuracyReport[]; // báo cáo đầy đủ từng CV
}

interface Dashboard {
  group_labels: Record<string, string>; // key: identity_contact | experience_time | ...
  identity_contact: { fields: AggregatedScalarField[] };
  experience_time: {
    fields: AggregatedScalarField[];
    work_fields: AggregatedWorkField[];
    work_entity_f1: number | null;
  };
  skills_education_cert_lang: {
    lists: Record<
      'skills' | 'projects' | 'certificates' | 'educations' | 'languages',
      AggregatedListSection
    >;
  };
  per_cv_summary: PerCvSummary[];
  per_cv_detail: CvAccuracyReport[];
}
```

### Field scalar gom phiên (cột biểu đồ)

```ts
interface AggregatedScalarField {
  field_id: string;       // vd: "candidate.email", "cv.total_months_of_experience"
  label: string;          // nhãn hiển thị tiếng Việt
  metric_type: 'exact' | 'date' | 'int_tolerance' | string;
  compared: number;
  matched: number;
  accuracy: number | null;
  exact_match_rate: number | null;
  tolerance_match_rate?: number | null;  // chỉ total_months
  mean_absolute_error?: number | null;
  per_cv: {
    cv_id: string;
    predicted: unknown;
    reference: unknown;
    match: boolean;
    exact_match?: boolean;
    tolerance_match?: boolean;
    absolute_error?: number;
  }[];
}
```

**Map biểu đồ gợi ý**

| UI | Nguồn `data` |
|----|----------------|
| KPI cards | `overall.mean_field_accuracy`, `overall.mean_macro_entity_f1`, `evaluated_count` / `cv_count` |
| Bar chart — định danh | `dashboard.identity_contact.fields` → trục X: `label`, Y: `accuracy` |
| Bar / dual bar — tháng KN | field `cv.total_months_of_experience` trong `dashboard.experience_time.fields` → `exact_match_rate` vs `tolerance_match_rate` |
| Bar — công ty / vị trí | `dashboard.experience_time.work_fields` → `pair_field_accuracy` |
| Bar / radar — danh sách | `dashboard.skills_education_cert_lang.lists.skills` (đổi key cho project, cert, …) → `mean_precision`, `mean_recall`, `mean_f1`, `mean_spurious_rate` |
| Bảng heatmap CV | `dashboard.per_cv_summary` |
| Drill-down CV | click `cv_id` → `GET /cvs/{cvId}/extraction-accuracy` hoặc tìm trong `per_cv` / `per_cv_detail` |

### Danh sách (skills, projects, …)

```ts
interface AggregatedListSection {
  label: string;
  cv_count: number;
  mean_precision: number;
  mean_recall: number;
  mean_f1: number;
  mean_spurious_rate: number; // tỷ lệ mục AI thừa / bịa
  per_cv: {
    cv_id: string;
    precision: number | null;
    recall: number | null;
    f1: number | null;
    spurious_rate: number | null;
    spurious_items: string[];
    missed_items: string[];
    ground_truth_count: number;
    predicted_count: number;
    matched_count: number;
  }[];
}
```

### Tóm tắt theo CV (heatmap / bảng)

```ts
interface PerCvSummary {
  cv_id: string;
  field_accuracy: number | null;
  macro_entity_f1: number | null;
  identity_contact_accuracy: number | null;
  experience_time_accuracy: number | null;
}
```

## Response — một CV (`GET /cvs/{id}/extraction-accuracy`)

```ts
interface CvAccuracyReport {
  cv_id: string;
  has_baseline: boolean;
  message?: string;           // khi has_baseline === false
  months_tolerance?: number;
  overall?: { field_accuracy; macro_entity_f1; fields_compared; fields_matched };
  field_groups?: {
    identity_contact: { label; fields: ScalarFieldRow[] };
    experience_time: { label; fields; work_experiences: { entity; field_stats } };
    skills_education_cert_lang: { label; list_set_metrics: Record<string, ListSetMetrics> };
  };
  scalar_fields?: unknown[];  // chi tiết legacy/debug
  sections?: unknown;         // entity F1 theo section
}
```

Khi `has_baseline === false`: không có `dashboard` / `overall` — hiển thị empty state (“CV chưa có snapshot extract; upload lại sau migration”).

## UI flows đề xuất

1. Trang nằm trong **phiên tuyển dụng** HR đang xem → đã có `recruitment_session_id`.
2. Nút **“Báo cáo độ chính xác extract”** → gọi dashboard API.
3. Filter `months_tolerance` (slider 0–12) → refetch.
4. Bảng CV: `per_cv_summary` + link sang chi tiết CV / màn sửa profile.
5. Tooltip spurious: `lists.*.per_cv[].spurious_items` / `missed_items`.

## Liên quan API khác (không trộn)

| Feature | Doc |
|---------|-----|
| Sửa profile (ground truth) | `PATCH /api/v1/cvs/{id}` — xem `docs/cv/` partial update |
| Scoring / ranking JD | [scoring-ranking-evaluation.md](./scoring-ranking-evaluation.md) — **API khác**, không dùng cho extract accuracy |

## OpenAPI

Sau khi backend chạy: `GET /openapi.json` → tag `cv-extraction-accuracy` để generate client types (optional).


# Đo độ chính xác trích xuất CV (AI extract accuracy)

Tài liệu mô tả quy trình đánh giá độ chính xác pipeline trích xuất CV trong hệ thống, dùng cho thử nghiệm luận văn (~30 mẫu) và vận hành nội bộ.

## Ý tưởng

| Vai trò | Dữ liệu | Ghi chú |
|---------|---------|---------|
| **Prediction (AI)** | `cvs.extraction_baseline_json` | Snapshot **lần extract thành công đầu tiên**, không đổi khi HR sửa profile |
| **Ground truth (người)** | Profile hiện tại trong DB (candidate, work, education, …) | HR đọc file CV gốc và chỉnh qua UI/API cho đúng |

So sánh hai nguồn → metric field accuracy và F1 theo từng section (work, education, project, …).

`cv_structured_json` vẫn là snapshot enriched phục vụ scoring; **không** dùng làm baseline đánh giá vì thiếu nhiều section và đã qua enrichment khác baseline chuẩn hóa.

## Quy trình thực hiện (30 CV)

### 1. Chuẩn bị bộ CV

- Khoảng **30 file** đa dạng: PDF text, PDF scan/OCR, DOCX, tiếng Việt/Anh, junior/senior.
- Tạo **phiên tuyển dụng** riêng cho thử nghiệm (tránh lẫn dữ liệu production).

### 2. Upload và chờ extract

- Upload qua luồng hiện tại (`/api/v1/cvs/upload` hoặc `upload-async`).
- Đợi `processing_status = COMPLETED` (hoặc theo dõi `GET /api/v1/cvs/files/{file_id}/extraction`).
- Sau bước này, hệ thống tự ghi `extraction_baseline_json` **một lần** (nếu cột đang NULL).

**Lưu ý:** Không re-extract cùng CV nếu muốn giữ baseline ban đầu. Re-extract không ghi đè baseline đã có.

### 3. Hiệu chỉnh thủ công (ground truth)

- Mở từng CV, đối chiếu với **file PDF/DOCX gốc** (ưu tiên đọc file, không chỉ nhìn JSON AI).
- Sửa profile: `PATCH /api/v1/cvs/{id}` (partial update) hoặc UI tương ứng.
- Ghi chú lỗi điển hình (OCR, thiếu ngày, nhầm công ty) để làm mục *error analysis* trong báo cáo.

### 4. Chạy đo accuracy

**Một CV:**

```http
GET /api/v1/cvs/{cv_id}/extraction-accuracy
Authorization: Bearer <HR token>
```

**Cả phiên (tổng hợp ~30 CV):**

```http
GET /api/v1/cvs/extraction-accuracy?recruitment_session_id={session_uuid}&months_tolerance=2
Authorization: Bearer <HR token>
```

`months_tolerance` (0–12, mặc định **2**): lệch cho phép khi so `total_months_of_experience` (exact vs tolerance).

### 5. Đọc kết quả

**Một CV** (`GET .../cvs/{id}/extraction-accuracy`): `field_groups` theo 3 nhóm + `sections` / `scalar_fields` chi tiết.

**Cả phiên — dashboard cho biểu đồ** (`GET .../extraction-accuracy?recruitment_session_id=`):

| Khối | Dùng để vẽ |
|------|------------|
| `overall.mean_field_accuracy` | KPI tổng |
| `dashboard.identity_contact.fields[]` | Cột email, SĐT, LinkedIn… (`accuracy`, `per_cv[]`) |
| `dashboard.experience_time.fields[]` | Tổng tháng KN: `exact_match_rate`, `tolerance_match_rate`, `mean_absolute_error` |
| `dashboard.experience_time.work_fields[]` | Công ty, vị trí, ngày (theo cặp KN đã ghép) + `missed_entities` / `extra_entities` |
| `dashboard.skills_education_cert_lang.lists.{skills,projects,...}` | **P/R/F1** + `mean_spurious_rate` (dư/bịa) + `per_cv[]` |
| `dashboard.per_cv_summary[]` | Radar / heatmap theo CV |
| `dashboard.per_cv_detail[]` | Drill-down từng CV |
| `per_cv[]` | Danh sách báo cáo đầy đủ từng CV |

Ba nhóm field:

1. **Định danh & liên hệ** — exact match.
2. **Kinh nghiệm & thời gian** — tổng tháng (tolerance), entity work (P/R/F1 + field trong cặp).
3. **Kỹ năng, học vấn, chứng chỉ, ngôn ngữ** — set P/R/F1 theo tên (skill/name, education/institution), `spurious_items` / `missed_items`.

## Metric và chuẩn hóa

- Chuỗi: trim, lower, bỏ dấu tiếng Việt.
- Ngày: so khớp theo `YYYY-MM` (chấp nhận lệch ngày trong cùng tháng trên CV).
- **Tổng tháng KN:** `exact_match` và `tolerance_match` (±`months_tolerance` tháng).
- Danh sách: ghép cặp entity (work, project, …) **và** set P/R/F1 theo tên cho skills/projects/certificates/educations/languages; `spurious_rate` = tỷ lệ mục AI thừa không có trong GT.
- Không tính: `note`, lịch PV, `depth_evaluation`, điểm scoring, embedding (field hệ thống / HR-only).

## Migration và CV cũ

Chạy migration `p07_extraction_baseline` trước khi upload bộ đánh giá.

CV đã extract **trước** khi deploy tính năng này **không có** baseline → API trả `has_baseline: false`. Cách xử lý:

- Upload lại vào phiên thử nghiệm mới, **hoặc**
- Chấp nhận loại khỏi bộ 30 mẫu.

## Hạn chế methodology (nên ghi trong báo cáo)

- Một người annotate → không có inter-annotator agreement (nên double-check 5–10 CV nếu có điều kiện).
- Baseline = output pipeline (LLM + map DB), không tách riêng từng tầng OCR/Gemini.
- 30 mẫu: đủ pilot; nên stratify theo định dạng file khi trình bày bảng kết quả.

Đo **chấm điểm / xếp hạng theo JD** là luồng riêng: xem [scoring-ranking-evaluation.md](./scoring-ranking-evaluation.md).

**Frontend:** contract API và gợi ý map biểu đồ → [extraction-accuracy-frontend.md](./extraction-accuracy-frontend.md).

## Kiến trúc code

| Thành phần | File |
|------------|------|
| Ghi baseline lúc extract | `upload_and_extract_cv.py` |
| Serialize baseline | `application/services/extraction_baseline.py` |
| So sánh & aggregate | `application/services/extraction_accuracy.py` |
| Use case | `application/use_cases/get_extraction_accuracy.py` |
| API | `presentation/api/extraction_accuracy.py` |
| Cột DB | `cvs.extraction_baseline_json` |

## Test unit

```bash
uv run pytest tests/cv/extraction_accuracy_test.py -q
```

Không gọi Gemini; kiểm tra logic ghép cặp và tính metric.