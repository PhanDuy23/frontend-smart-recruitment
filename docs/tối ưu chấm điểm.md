## Backend — còn cần sửa gì?

Phần **bắt buộc cho chấm điểm đúng** đã nối: migrate, model, HM create/update/auto-fill, orchestrator scoring. **Không thêm endpoint mới**; contract JSON mở rộng nhẹ.

### Không bắt buộc (nhưng nên làm)

| Việc | Lý do |
|------|--------|
| **Re-score CV** đã có trong phiên (JD cũ vẫn `skill_or_groups = []`) | Điểm chỉ đổi sau khi chấm lại; heuristic backend stack giúp JD flat nhưng không thay HR chỉnh OR rõ ràng. |
| **Cập nhật docs** `docs/jd-v2/schemas.md`, `hm-api.md`, `docs/socring/rule scoring.md` | Mô tả `skill_or_groups`, penalty tỷ lệ, `weights_used` thực tế. |
| **Validation HR** (`hr_service._validate_completeness`) | Hiện chỉ bắt `must_have_skills`; JD chỉ có kỹ năng trong `skill_or_groups` (must rỗng) vẫn lọt — hiếm nếu auto-fill đúng. Có thể thêm: *phải có ≥1 must **hoặc** ≥1 or_group*. |
| **Embedding JD** (`jd_embed_input`, text SKILLS) | Chưa đưa `skill_or_groups` vào chunk — semantic search skill không đổi; có thể bổ sung sau. |
| **Script backfill** JD cũ → `skill_or_groups` | Giảm phụ thuộc heuristic khi HM không sửa tay. |
| **Test API** (`test_jd_api_v2.py`) | Thêm 1 case gửi/nhận `skill_or_groups` (field optional `[]` nên test cũ vẫn pass). |

### Không cần sửa

- HR API (HR không patch `skills_config` qua service hiện tại).
- Schema `score` / `score_detail` trên CV (**không đổi tên field**).
- Gmail import, list CV, sort `final_score`.

### Hành vi API thay đổi (FE nên biết, không breaking)

- `score.weights_used` có thể **khác** `jd.scoring_weights` khi JD không yêu cầu học vấn / lang+cert (phân bổ động).
- `penalty.missing_must_have_skills` có thể chứa nhãn dạng `or:Backend Stack` thay vì `java`, `golang`, …
- `reasons.tech` có thể có mục `or:…` trong tỷ lệ proven.

---

## Frontend — cần sửa gì?

### Bắt buộc nếu muốn HM **chỉnh** OR (khuyến nghị cho auto-fill mới)

1. **Type / OpenAPI** — mở rộng `SkillsConfig`:
   ```ts
   skill_or_groups?: {
     group_name: string;
     min_match: number;  // thường 1
     options: string[][];  // mỗi phần tử = 1 nhánh OR, canonical
   }[];
   ```
2. **Màn JD (HM)** — `GET/POST/PATCH` JD và **`POST …/auto-fill`**:
   - Hiển thị `skill_or_groups` sau auto-fill (read-only cũng được).
   - Gửi lại field khi **create/update** (default `[]` nếu không có UI).
3. **Copy UX** — giải thích: *“Chỉ cần đạt **một** nhánh trong nhóm”* vs must-have (bắt buộc tất cả).

**Nếu FE bỏ qua field:** backend vẫn chạy (`[]` + heuristic trên JD flat cũ). Chất lượng OR phụ thuộc extract LLM + HM không “dẹp” must-have sai.

### Nên sửa trên màn CV / scoring (không đổi route)

| Chỗ | Thay đổi |
|-----|----------|
| **Breakdown điểm** | Hiển thị **`score.weights_used`** (trọng số thực), không chỉ preset JD. |
| **Penalty / tech reason** | Hiểu `or:Backend Stack` = thiếu cả nhóm stack, không phải từng ngôn ngữ. |
| **Thang điểm** | `final_score` có thể **cao hơn và spread hơn**; tooltip/legend cập nhật, không hard-code band cũ (1–33). |
| **`has_unevaluated_items`** | Vẫn dùng để cảnh báo; ít xảy ra hơn sau fix depth. |

### Không cần sửa

- Sort/filter theo `final_score`.
- Form JD nếu chỉ xem must/nice và **chấp nhận** heuristic backend (tạm).
- Session list, JD approval HR (không đụng skills).

---

## Tóm lại

- **Backend production:** migrate + **re-score** (và tùy chọn docs/validation/embed/backfill).
- **Frontend:** **tối thiểu** mở rộng type + truyền `skill_or_groups` trong `skills_config`; **nên** UI nhóm OR + hiển thị `weights_used` / penalty mới trên CV detail.

Nếu bạn có repo FE trong workspace, có thể chỉ file/component cần đổi theo route JD/CV cụ thể.