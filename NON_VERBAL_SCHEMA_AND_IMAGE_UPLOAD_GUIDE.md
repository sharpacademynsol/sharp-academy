# Non-Verbal Questions: Database Schema, Bulk Import & Image Upload Scheme

This document describes the exact database schema, `options_json` structure, Excel/JSON bulk import format, and image storage/upload scheme used for **`non_verbal`** questions in Sharp Academy.

---

## 1. Database Schema (`question_bank`)

Non-verbal questions are stored in the `question_bank` table (Course-Independent Intelligence Bank: `course_id = NULL`, `subject_id = NULL`, `chapter_id = NULL`):

| Column | Type | Required | Notes |
| :--- | :--- | :---: | :--- |
| `id` | `INTEGER` | Auto | Primary key (`#QB-<id>`) |
| `course_id` | `INTEGER` | `NULL` | Always `NULL` for `non_verbal` |
| `subject_id` | `INTEGER` | `NULL` | Always `NULL` for `non_verbal` |
| `chapter_id` | `INTEGER` | `NULL` | Always `NULL` for `non_verbal` |
| `topic` | `TEXT` | Yes | Topic label (e.g., `"Non-Verbal - Series Rotations"`) |
| `difficulty` | `TEXT` | Yes | `"easy"` \| `"medium"` \| `"hard"` (default `"medium"`) |
| `question_text` | `TEXT` | Yes | English question stem (can rely on Direction Group if stemless) |
| `question_text_ur` | `TEXT` | Optional | Urdu question stem (Jameel Noori Nastaleeq RTL) |
| `question_type` | `TEXT` | Yes | Must be `"non_verbal"` |
| `marks` | `INTEGER` | Yes | Default `10` |
| `options_json` | `TEXT` | Yes | JSON string containing `sub_type`, `group_code`, `problem_images`, `options`, etc. |
| `correct_answer` | `TEXT` | Yes | `"1"`..`"5"` (1-based option `id` matching `options[i].id`) |
| `explanation` | `TEXT` | Optional | English solution explanation |
| `explanation_ur` | `TEXT` | Optional | Urdu solution explanation |
| `tags` | `TEXT` | Optional | Comma-separated tags / question IDs |

---

## 2. `options_json` Structure for `non_verbal`

```json
{
  "sub_type": "completion_of_series",
  "group_code": "nonver-series1",
  "problem_images": [
    "/uploads/shapes/fig1.png",
    "/uploads/shapes/fig2.png",
    "/uploads/shapes/fig3.png"
  ],
  "target_placeholder": "?",
  "target_slot": 3,
  "matrix_grid": "2x2",
  "options": [
    {
      "id": "1",
      "label": "A",
      "image_url": "/uploads/shapes/optA.png",
      "text": "Option A"
    },
    {
      "id": "2",
      "label": "B",
      "image_url": "/uploads/shapes/optB.png",
      "text": "Option B"
    },
    {
      "id": "3",
      "label": "C",
      "image_url": "/uploads/shapes/optC.png",
      "text": "Option C"
    },
    {
      "id": "4",
      "label": "D",
      "image_url": "/uploads/shapes/optD.png",
      "text": "Option D"
    }
  ]
}
```

### Field Rules
- **`sub_type`**: Must match one of the registered `non_verbal` codes in `question_subtypes` (see Section 3).
- **`group_code`**: Optional, recommended. Links the question to its Direction Group in `question_direction_groups` (directions, rules, and worked example).
- **`problem_images`**: Array of image URLs/paths, inline `<svg>` strings, or `data:image/...` URIs.
  - Note: For `classification` (`odd_one_out`) questions where only choices A–E are shown, `problem_images` can be `[]` (empty array).
  - Supports 1 to 8 problem figures in Excel (`Problem Figure 1` through `Problem Figure 8`) or any number in JSON.
- **`target_placeholder`** / **`target_slot`**: Optional `"?"` marker and 0-based index for series/sequence questions.
- **`matrix_grid`**: Optional (`"2x2"` or `"3x3"`), used when `sub_type` is `"matrix"`.
- **`options`**: Array of 2 to 5 option objects (`A`–`E`), each with `id` (`"1"`..`"5"`), `label` (`"A"`..`"E"`), `image_url`, and `text`.

---

## 3. Registered Non-Verbal Subtypes & Direction Groups

### Subtypes (`question_subtypes` where `parent_type = 'non_verbal'`)

| `code` | English Label | Urdu Label |
| :--- | :--- | :--- |
| `completion_of_series` | Completion of Series | پیٹرن یا اشکال کا تسلسل |
| `analogy` | Analogy | اشکال کی باہمی تشبیہ |
| `classification` | Classification (Odd One Out) | غیر متعلق شکل کی درجہ بندی / مختلف شکل |
| `lateral_inversion` | Lateral Inversion (Mirror & Water Reflection) | شکل کا الٹاؤ / آئینہ دار عکس |
| `similar_pattern` | Discerning the Similar Pattern | مشابہ / یکساں پیٹرن کی تلاش |
| `paper_folding` | Problem based on Paper Folding | کاغذ کو موڑنا اور پنچ کر کے کھولنا |
| `embedded_figure` | Spotting out the Embedded Figure | پوشیدہ / دبی ہوئی شکل کی تلاش |
| `matching_figure` | Figure Completion | شکل کی تکمیل |

### Existing Direction Groups (`question_direction_groups` where `parent_type = 'non_verbal'`)

| `subtype_code` | `code` | Title |
| :--- | :--- | :--- |
| `completion_of_series` | `nonver-series1` | Type-I: Problems based on Four Figures |
| `analogy` | `anology_type1` | Type-1: Make a Pair |
| `classification` | `classification_relationship_classification_relat` | Relationship Classification (Relationship-Based Odd One Out) |
| `matching_figure` | `matching_figure_pattern_completion` | Pattern Completion |
| `matching_figure` | `matching_figure_missing_shape_completion` | Missing Shape Completion |
| `matching_figure` | `matching_figure_symmetrical_figure_completion` | Symmetrical Figure Completion |
| `matching_figure` | `matching_figure_figure_matrix_completion` | Figure Matrix Completion |
| `matching_figure` | `matching_figure_figure_assembly_figure_construct` | Figure Assembly / Figure Construction |

*(New Direction Groups can be added for `lateral_inversion`, `similar_pattern`, `paper_folding`, `embedded_figure`, etc. via **Question Types & Subtypes** or SQLite import.)*

---

## 4. Image Upload & Storage Scheme

### A. Static File Placement (Recommended for Bulk Packages)
Place extracted PNG/JPG/WEBP/SVG files inside the Next.js public uploads directory:

```text
admin/public/uploads/<folder>/...
```

For example:
- `admin/public/uploads/non-verbal/<subtype>/<filename>.png`  
  → Referenced in `problem_images` / `options[].image_url` / Excel cells as:  
  `/uploads/non-verbal/<subtype>/<filename>.png`
- `admin/public/uploads/shapes/<filename>.png`  
  → Referenced as `/uploads/shapes/<filename>.png`

### B. API Upload Endpoint (`POST /api/admin/shapes/upload`)
Used by the UI for single-image uploads:
- **Request**: `multipart/form-data` with:
  - `file`: `.svg`, `.png`, `.jpg`, `.jpeg`, or `.webp` (max **5 MB**)
  - `category` (optional): e.g. `"non_verbal"` or `"custom"`
  - `name` (optional): Display name
  - `tags` (optional): Comma-separated tags
- **Storage**:
  - Writes locally to `admin/public/uploads/shapes/<cleanBase>-<timestamp>.<ext>`
  - Also uploads to Cloudflare R2 (`shapes/custom/...`) if the `FILES` R2 binding is active
  - Inserts metadata into `custom_shapes`
- **Response**:
  ```json
  {
    "success": true,
    "shape": {
      "file_url": "/uploads/shapes/<cleanBase>-<timestamp>.<ext>"
    }
  }
  ```

### C. Built-in Shape Keys (SVG Library)
Instead of image URLs, Excel/JSON cells may also use built-in shape keys (e.g., `quad_tr`, `quad_br`, `quad_bl`, `quad_tl`, `half_top`), which `parseQuestionBankExcel()` automatically resolves to inline `<svg>` data via `getShapeSvg()`.

---

## 5. Bulk Import Formats

### A. Excel (`.xlsx`) Columns (`parseQuestionBankExcel`)
1. `Sub Type Code (e.g. completion_of_series / analogy / classification)`
2. `Direction Group Code (group_code)`
3. `Topic`
4. `Difficulty` (`easy` / `medium` / `hard`)
5. `Marks` (integer, default `10`)
6. `Question Statement (English)`
7. `Question Statement (Urdu - Optional)`
8. `Problem Figure 1 (Shape Key or URL)` *(optional: `Problem Figure 2` .. `Problem Figure 8`)*
9. `Target Slot (?) Placeholder`
10. `Option A (Shape Key or URL)`
11. `Option B (Shape Key or URL)`
12. `Option C (Shape Key or URL)`
13. `Option D (Shape Key or URL)`
14. *(Optional)* `Option E (Shape Key or URL)`
15. `Correct Option (A-D or 1-4)` *(also supports `A`–`E` / `1`–`5`)*
16. `Explanation (English)`
17. `Explanation (Urdu - Optional)`
18. `Tags`

> **Validation rules in `parseQuestionBankExcel`:**
> - Non-`odd_one_out` subtypes require at least **2** problem figures (unless `classification` / `odd_one_out`).
> - At least **2** candidate options (`Option A` and `Option B`) are required.

### B. JSON Array Format (or `{ "questions": [...] }`)
```json
[
  {
    "question_type": "non_verbal",
    "sub_type": "completion_of_series",
    "group_code": "nonver-series1",
    "question_text": "Examine the sequence below from left to right. Which figure replaces (?)?",
    "question_text_ur": "نیچے دی گئی شکلوں کے تسلسل پر غور کریں۔ سوالیہ نشان (؟) کی جگہ کون سی شکل آئے گی؟",
    "problem_images": [
      "/uploads/non-verbal/series/q1_fig1.png",
      "/uploads/non-verbal/series/q1_fig2.png",
      "/uploads/non-verbal/series/q1_fig3.png"
    ],
    "options": [
      { "id": "1", "label": "A", "image_url": "/uploads/non-verbal/series/q1_optA.png", "text": "Option A" },
      { "id": "2", "label": "B", "image_url": "/uploads/non-verbal/series/q1_optB.png", "text": "Option B" },
      { "id": "3", "label": "C", "image_url": "/uploads/non-verbal/series/q1_optC.png", "text": "Option C" },
      { "id": "4", "label": "D", "image_url": "/uploads/non-verbal/series/q1_optD.png", "text": "Option D" }
    ],
    "correct_answer": "1",
    "explanation": "Each figure rotates 45 degrees clockwise.",
    "explanation_ur": "ہر شکل گھڑی کی سمت 45 ڈگری گھومتی ہے۔",
    "difficulty": "medium",
    "marks": 10
  }
]
```

### C. Bulk Import API (`POST /api/admin/question-bank/bulk`)
Accepts `{ "questions": [...] }`, chunks inserts into batches of 50 into `question_bank`, and enforces `course_id = NULL`, `subject_id = NULL`, `chapter_id = NULL` for `non_verbal` and `verbal_reasoning`.
