import { execute, query } from "@/lib/db";
import { ensureSubtypesTable } from "@/app/api/admin/question-subtypes/route";
import { ensureDirectionGroupsTable } from "@/app/api/admin/question-groups/route";
import { NextRequest, NextResponse } from "next/server";

export const DEFAULT_QUESTION_TYPES = [
  { code: "mcq", label: "Multiple Choice (MCQ)", label_ur: "کثیر الانتخابی سوالات", category: "academic", description: "Single-choice objective questions with 4+ options.", has_subtypes: 0, is_system: 1, sort_order: 1 },
  { code: "multi_select", label: "Multi-Select", label_ur: "ایک سے زائد درست جوابات", category: "academic", description: "Multiple correct answers selectable via checkboxes.", has_subtypes: 0, is_system: 1, sort_order: 2 },
  { code: "true_false", label: "True / False", label_ur: "صحیح یا غلط", category: "academic", description: "Binary factual verification statements.", has_subtypes: 0, is_system: 1, sort_order: 3 },
  { code: "fill_blank", label: "Fill in Blanks", label_ur: "خالی جگہ پر کریں", category: "academic", description: "Exact or alternative accepted text completion.", has_subtypes: 0, is_system: 1, sort_order: 4 },
  { code: "column_mapping", label: "Column Mapping", label_ur: "کالم ملائیں", category: "academic", description: "Left-to-right pair matching questions.", has_subtypes: 0, is_system: 1, sort_order: 5 },
  { code: "numerical", label: "Numerical Calculation", label_ur: "عددی حسابی سوالات", category: "academic", description: "Numeric answers with tolerance and physical units.", has_subtypes: 0, is_system: 1, sort_order: 6 },
  { code: "short_answer", label: "Short Answer", label_ur: "مختصر جوابات", category: "academic", description: "Concise subjective responses with keyword rubrics.", has_subtypes: 0, is_system: 1, sort_order: 7 },
  { code: "long_answer", label: "Long Essay / Proof", label_ur: "تفصیلی مضمون / ثبوت", category: "academic", description: "Detailed derivations, essays, and structured rubrics.", has_subtypes: 0, is_system: 1, sort_order: 8 },
  { code: "verbal_reasoning", label: "Verbal Reasoning", label_ur: "لفظی ذہانت کے سوالات", category: "intelligence", description: "Course-independent verbal intelligence & logic syllabus.", has_subtypes: 1, is_system: 1, sort_order: 9 },
  { code: "non_verbal", label: "Non-Verbal Intelligence", label_ur: "غیر لفظی اشکال کے سوالات", category: "intelligence", description: "Course-independent visual pattern & geometric reasoning.", has_subtypes: 1, is_system: 1, sort_order: 10 },
];

export async function ensureQuestionTypesTable() {
  await execute(`
    CREATE TABLE IF NOT EXISTS question_types (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      label_ur TEXT,
      category TEXT NOT NULL DEFAULT 'academic',
      description TEXT,
      has_subtypes INTEGER NOT NULL DEFAULT 0,
      is_system INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const existing = await query<{ count: number }>(`SELECT COUNT(*) as count FROM question_types`);
  if ((existing[0]?.count || 0) === 0) {
    for (const item of DEFAULT_QUESTION_TYPES) {
      await execute(
        `INSERT OR IGNORE INTO question_types (code, label, label_ur, category, description, has_subtypes, is_system, is_active, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        [item.code, item.label, item.label_ur, item.category, item.description, item.has_subtypes, item.is_system, item.sort_order]
      );
    }
  }
}

export async function GET() {
  try {
    await ensureQuestionTypesTable();
    await ensureSubtypesTable();
    await ensureDirectionGroupsTable();
    const types = await query(`SELECT * FROM question_types ORDER BY sort_order ASC, id ASC`);
    const typeCounts = await query<{ question_type: string; count: number }>(`
      SELECT question_type, COUNT(*) as count FROM question_bank GROUP BY question_type
    `);
    const typeCountMap = new Map<string, number>();
    typeCounts.forEach((r) => {
      if (r.question_type) typeCountMap.set(r.question_type, Number(r.count) || 0);
    });

    // Also fetch subtypes
    let subtypes: any[] = [];
    try {
      subtypes = await query(`SELECT * FROM question_subtypes ORDER BY sort_order ASC, id ASC`);
    } catch {}

    const subCounts = await query<{ sub_type: string; count: number }>(`
      SELECT json_extract(options_json, '$.sub_type') as sub_type, COUNT(*) as count
      FROM question_bank
      WHERE options_json IS NOT NULL
      GROUP BY json_extract(options_json, '$.sub_type')
    `);
    const subCountMap = new Map<string, number>();
    subCounts.forEach((r) => {
      if (r.sub_type) subCountMap.set(String(r.sub_type).toLowerCase(), Number(r.count) || 0);
    });

    // Also fetch direction groups
    let groups: any[] = [];
    try {
      groups = await query(`SELECT * FROM question_direction_groups ORDER BY sort_order ASC, id ASC`);
    } catch {}

    const groupCounts = await query<{ group_code: string; count: number }>(`
      SELECT json_extract(options_json, '$.group_code') as group_code, COUNT(*) as count
      FROM question_bank
      WHERE options_json IS NOT NULL
      GROUP BY json_extract(options_json, '$.group_code')
    `);
    const groupCountMap = new Map<string, number>();
    groupCounts.forEach((r) => {
      if (r.group_code) groupCountMap.set(String(r.group_code).toLowerCase(), Number(r.count) || 0);
    });

    const groupsBySubtype = new Map<string, any[]>();
    groups.forEach((g) => {
      const sc = String(g.subtype_code || "").toLowerCase();
      if (!groupsBySubtype.has(sc)) groupsBySubtype.set(sc, []);
      groupsBySubtype.get(sc)!.push({
        ...g,
        question_count: groupCountMap.get(String(g.code).toLowerCase()) || 0
      });
    });

    const subtypesByParent = new Map<string, any[]>();
    subtypes.forEach((st) => {
      const p = String(st.parent_type || "");
      if (!subtypesByParent.has(p)) subtypesByParent.set(p, []);
      subtypesByParent.get(p)!.push({
        ...st,
        question_count: subCountMap.get(String(st.code).toLowerCase()) || 0,
        direction_groups: groupsBySubtype.get(String(st.code).toLowerCase()) || []
      });
    });

    const enriched = types.map((t: any) => ({
      ...t,
      question_count: typeCountMap.get(t.code) || 0,
      subtypes: subtypesByParent.get(t.code) || []
    }));

    return NextResponse.json({ success: true, types: enriched });
  } catch (err: any) {
    console.error("[Question Types GET Error]", err);
    return NextResponse.json({ error: err.message || "Failed to fetch question types" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureQuestionTypesTable();
    const body = (await req.json()) as any;
    const label = String(body.label || "").trim();
    const labelUr = String(body.label_ur || "").trim();
    const category = body.category === "intelligence" ? "intelligence" : "academic";
    const description = String(body.description || "").trim();
    const hasSubtypes = body.has_subtypes ? 1 : 0;

    if (!label) {
      return NextResponse.json({ error: "Question type label is required" }, { status: 400 });
    }

    const cleanCode = String(body.code || label)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_-]/g, "_")
      .replace(/_+/g, "_")
      .slice(0, 40);

    const existing = await query(`SELECT id FROM question_types WHERE code = ?`, [cleanCode]);
    if (existing.length > 0) {
      return NextResponse.json({ error: `Code '${cleanCode}' already exists.` }, { status: 400 });
    }

    const maxRes = await query<{ max_order: number }>(`SELECT MAX(sort_order) as max_order FROM question_types`);
    const nextOrder = (maxRes[0]?.max_order || 0) + 1;

    const res = await execute(
      `INSERT INTO question_types (code, label, label_ur, category, description, has_subtypes, is_system, is_active, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, 0, 1, ?)`,
      [cleanCode, label, labelUr, category, description, hasSubtypes, nextOrder]
    );

    return NextResponse.json({ success: true, id: res.lastInsertRowid });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to create question type" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await ensureQuestionTypesTable();
    const body = (await req.json()) as any;
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ error: "Question type id is required" }, { status: 400 });
    }

    const label = String(body.label || "").trim();
    const labelUr = String(body.label_ur || "").trim();
    const category = body.category === "intelligence" ? "intelligence" : "academic";
    const description = String(body.description || "").trim();
    const hasSubtypes = body.has_subtypes !== undefined ? (body.has_subtypes ? 1 : 0) : 0;
    const isActive = body.is_active !== undefined ? (body.is_active ? 1 : 0) : 1;

    if (!label) {
      return NextResponse.json({ error: "Label is required" }, { status: 400 });
    }

    await execute(
      `UPDATE question_types
       SET label = ?, label_ur = ?, category = ?, description = ?, has_subtypes = ?, is_active = ?
       WHERE id = ?`,
      [label, labelUr, category, description, hasSubtypes, isActive, id]
    );

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to update question type" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await ensureQuestionTypesTable();
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    const rows = await query(`SELECT * FROM question_types WHERE id = ?`, [id]);
    if (!rows.length) {
      return NextResponse.json({ error: "Question type not found" }, { status: 404 });
    }
    if (rows[0].is_system === 1) {
      return NextResponse.json({ error: `Core system type '${rows[0].label}' cannot be deleted.` }, { status: 400 });
    }

    await execute(`DELETE FROM question_types WHERE id = ?`, [id]);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to delete question type" }, { status: 500 });
  }
}
