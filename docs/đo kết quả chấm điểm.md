Giao diện **kết quả đo chấm điểm / xếp hạng** nên dựa trên API **`scoring-ranking-eval`** (khác hẳn `extraction-accuracy`). Mọi payload nằm trong `response.data` (`success: true`).

## Luồng gọi API

1. **Nhập nhãn** (màn form): `PUT /api/v1/scoring/ranking-eval`  
   Body:
   ```json
   {
     "recruitment_session_id": "uuid",
     "labels": [{ "cv_id": "uuid", "relevance": 0 }]
   }
   ```
   `relevance`: **0–3** (số, có thể `.0`).

2. **Xem / refresh báo cáo**: `GET /api/v1/scoring/ranking-eval?recruitment_session_id={uuid}`

3. Query chung (tùy chọn, đồng bộ với backend):
   - `k` — NDCG@K (mặc định **10**)
   - `positive_threshold` — ngưỡng “đúng” cho MRR (mặc định **2** = “phù hợp khá” trở lên)

4. Auth: JWT user **HR** (`require_hr`).

Danh sách CV để gán nhãn: dùng API list CV của phiên (ví dụ `GET /api/v1/recruitment-sessions/{identity}/cvs`) — **không** nằm trong ranking-eval.

---

## Trạng thái UI cần xử lý

| Tình huống | Field trong `data` | Gợi ý UI |
|------------|-------------------|----------|
| Chưa lưu nhãn | `has_labels: false`, `message`, `dashboard: null` | Empty state + form gán nhãn |
| Có nhãn nhưng không chấm được CV nào | `evaluated_count: 0`, `message`, `dashboard: null` | Cảnh báo + `skipped`, `missing_cv_ids`, `wrong_session_cv_ids` |
| Có báo cáo | `dashboard` khác `null`, `evaluated_count` > 0 | Dashboard đầy đủ |
| Sau PUT | thêm `labels_saved` | Toast “đã lưu”, rồi hiển thị `dashboard` |

---

## Phần đọc chính: `data.dashboard`

Backend build tại `ranking_dashboard.py`. Map UI như sau:

### 1. KPI / thẻ tổng quan → `dashboard.overview`

Gộp metadata + toàn bộ `metrics`:

| Field | Ý nghĩa |
|-------|---------|
| `cv_count` | Số CV trong bảng xếp hạng đã đo |
| `labeled_positive_count` | Số CV có `relevance >= positive_threshold` |
| `explainability_violation_count` | Số lỗi audit lý do điểm |
| `explainability_violation_cv_count` | Số CV có ít nhất một violation |
| `ndcg@10` (và có thể `ndcg@{cv_count}` nếu K < số CV) | Chất lượng ranking |
| `mrr` | Vị trí CV “tốt” đầu tiên theo ngưỡng |
| `spearman`, `kendall_tau` | Tương quan thứ hạng điểm vs nhãn (`null` nếu &lt; 2 CV) |

Hiển thị thêm `dashboard.config`: `ndcg_k`, `positive_threshold` (footer / tooltip).

### 2. Biểu đồ cột metric → `dashboard.metrics_chart.items[]`

Mỗi phần tử: `{ metric: string, value: number | null }` — vẽ trục X = `metric`, Y = `value`.

### 3. Bảng so sánh thứ hạng → `dashboard.ranking_comparison[]`

Đã sort theo **thứ hạng hệ thống** (`system_rank` 1 = điểm cao nhất):

| Field | UI |
|-------|-----|
| `cv_id` | Link sang chi tiết CV |
| `final_score` | Điểm rule-based |
| `relevance`, `relevance_label` | Nhãn chuyên gia + text tiếng Việt |
| `system_rank` | Hạng theo `final_score` |
| `ideal_rank` | Hạng lý tưởng theo `relevance` |
| `rank_delta` | `system_rank - ideal_rank` (lệch; highlight \|delta\| lớn) |
| `disqualified` | Badge “không đạt điều kiện” |

### 4. Drill-down từng CV → `dashboard.per_cv_detail[]`

Cùng thứ tự xếp hạng hệ thống; với phiên thật mỗi row có thêm:

```ts
score_detail: {
  final_score: number;
  disqualified: boolean;
  component_scores: { tech_skills; exp_depth; domain; education; lang_cert }; // tên key như backend
  penalty_total: number;
  reasons: { ... }; // lý do từng nhóm + penalty
}
```

Dùng cho panel “vì sao điểm X” trên màn đánh giá. Breakdown đầy đủ trên production vẫn có ở **`GET /api/v1/cvs/{id}`** → `score` (nếu cần khớp UI chấm điểm HR).

### 5. Chú thích thang nhãn → `dashboard.relevance_scale`

Object `0..3` → mô tả tiếng Việt; dùng cho legend form + bảng.

### 6. Audit giải thích → `dashboard.explainability_violations[]`

`{ cv_id, issues: string[] }` — bảng cảnh báo QA (không phải lỗi HTTP).

---

## Field `data` ngoài `dashboard` (header / debug)

| Field | Dùng |
|-------|------|
| `recruitment_session_id`, `jd_id` | Tiêu đề phiên / JD |
| `label_count`, `evaluated_count` | “Đã gán N nhãn, đo được M CV” |
| `has_labels` | Điều hướng empty vs dashboard |
| `ranking[]`, `metrics` | Raw trùng logic trong `dashboard` — ưu tiên `dashboard` cho UI |
| `skipped[]` | `{ cv_id, reason }` — `not_in_session`, `scoring_data_unavailable` |
| `missing_cv_ids`, `wrong_session_cv_ids` | CV id sai / không thuộc phiên |

---

## Gợi ý cấu trúc màn hình

```text
[Phiên tuyển dụng]  jd_id: …
┌ KPI: ndcg@10 | mrr | spearman | kendall | cv_count | violations ┐
│ Biểu đồ: metrics_chart.items                                    │
│ Bảng: ranking_comparison (sort mặc định system_rank)            │
│  → click hàng → drawer: per_cv_detail[].score_detail            │
│ Panel violations: explainability_violations                     │
└ Form nhãn (PUT): labels[] — relevance 0–3 theo relevance_scale ┘
```

---

## Không dùng cho màn này

- **`/cvs/extraction-accuracy`** — đo extract CV, không phải chấm điểm JD.
- **List `final_score` only** — không có NDCG/dashboard; chỉ hỗ trợ chọn CV khi gán nhãn.
- **`POST /scoring/ranking-eval/fixture`** — demo/offline JSON; màn phiên production dùng GET/PUT.

Chi tiết nghiệp vụ: [docs/cv/scoring-ranking-evaluation.md](docs/cv/scoring-ranking-evaluation.md). Types chính xác: OpenAPI tag **`scoring-ranking-eval`** (`GET /openapi.json`). Mẫu fixture: `tests/fixtures/scoring/sample_ranking_eval.json` (chỉ tham khảo shape offline).