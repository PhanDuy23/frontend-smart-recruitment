Đã cập nhật `GET /api/v1/ai/gemini-usage/summary`: ngoài tổng hợp vẫn trả **chi tiết từng lần xử lý CV** trong `items` (có phân trang).

### Query
- `page` (mặc định `1`)
- `page_size` (mặc định `20`, tối đa `100`)

### Cấu trúc response (rút gọn)

```json
{
  "success": true,
  "data": {
    "model": "gemini-2.5-flash",
    "cv_files_with_usage": 42,
    "total_prompt_tokens": 120000,
    "total_candidates_tokens": 8000,
    "total_tokens": 128000,
    "total_duration_ms": 95000.5,
    "estimated_cost_usd": 0.023,
    "items": [
      {
        "cv_file_id": "...",
        "cv_id": "...",
        "file_name": "nguyen-cv.pdf",
        "processing_status": "completed",
        "model": "gemini-2.5-flash",
        "recorded_at": "2026-03-15T10:00:00+00:00",
        "calls": [
          {
            "operation": "cv_profile",
            "duration_ms": 1200.0,
            "prompt_tokens": 5000,
            "candidates_tokens": 800,
            "total_tokens": 5800
          },
          {
            "operation": "cv_depth",
            "duration_ms": 900.0,
            "prompt_tokens": 3000,
            "candidates_tokens": 400,
            "total_tokens": 3400
          }
        ],
        "totals": { "duration_ms": 2100.0, "total_tokens": 9200, "estimated_cost_usd": 0.001 },
        "timing": { "parse_ms": 500.0, "persist_ms": 80.0 }
      }
    ],
    "pagination": {
      "total": 42,
      "page": 1,
      "page_size": 20,
      "skip": 0
    }
  }
}
```

- **`items`**: mỗi phần tử = một `cv_file` đã có block `llm` trong `extraction_report`, kèm từng bước Gemini (`cv_profile`, `cv_depth`, …), tổng file và `timing` pipeline.
- Số liệu **tổng** (`total_*`, `estimated_cost_usd`) tính trên **toàn bộ** file có usage, không chỉ trang hiện tại.
- `items` sắp theo `recorded_at` mới nhất trước.

Endpoint từng file `GET .../cv-files/{cv_file_id}` cũng có thêm `file_name` và `processing_status` cho đồng bộ với danh sách.