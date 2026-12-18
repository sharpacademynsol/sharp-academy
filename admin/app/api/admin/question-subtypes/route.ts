import { execute, query } from "@/lib/db";
import { 
  BUILTIN_NON_VERBAL_SUBTYPES, 
  BUILTIN_VERBAL_SUBTYPES, 
  QuestionSubtype 
} from "@/lib/dynamicSubtypes";
import { NextRequest, NextResponse } from "next/server";

export interface QuestionSubtypeRecord extends QuestionSubtype {
  id: number;
  is_system: number;
  sort_order: number;
  created_at?: string;
  question_count?: number;
}

// Master combined list of built-in subtypes
export const ALL_DEFAULT_SUBTYPES = [
  ...BUILTIN_NON_VERBAL_SUBTYPES.map((s, idx) => ({ ...s, is_system: 1, sort_order: idx + 1 })),
  ...BUILTIN_VERBAL_SUBTYPES.map((s, idx) => ({ ...s, is_system: 1, sort_order: idx + 1 }))
];

// Helper to ensure table exists and is seeded
export async function ensureSubtypesTable() {
  await execute(`
    CREATE TABLE IF NOT EXISTS question_subtypes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parent_type TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE,
      label TEXT NOT NULL,
      label_ur TEXT,
      description TEXT,
      icon TEXT,
      is_system INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await execute(`
    CREATE TABLE IF NOT EXISTS question_subtypes_deleted (
      code TEXT PRIMARY KEY,
      deleted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  // Ensure all built-in subtypes exist without overwriting user-edited or deleted/renamed rows
  const existingRows = await query<{ code: string }>(`SELECT code FROM question_subtypes`);
  const existingCodes = new Set(existingRows.map((r) => String(r.code).toLowerCase()));

  const deletedRows = await query<{ code: string }>(`SELECT code FROM question_subtypes_deleted`);
  const deletedCodes = new Set(deletedRows.map((r) => String(r.code).toLowerCase()));

  for (const item of ALL_DEFAULT_SUBTYPES) {
    const codeLower = item.code.toLowerCase();
    if (!existingCodes.has(codeLower) && !deletedCodes.has(codeLower)) {
      await execute(`
        INSERT OR IGNORE INTO question_subtypes (
          parent_type, code, label, label_ur, description, icon, is_system, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        item.parent_type,
        item.code,
        item.label,
        item.label_ur,
        item.description,
        item.icon,
        item.is_system,
        item.sort_order
      ]);
    }
  }
}

// GET: List Sub-Types with Question Usage Counts
export async function GET(req: NextRequest) {
  try {
    await ensureSubtypesTable();

    const { searchParams } = new URL(req.url);
    const parentType = searchParams.get("parent_type"); // 'non_verbal' | 'verbal_reasoning'

    let sql = `SELECT * FROM question_subtypes`;
    const params: any[] = [];

    if (parentType) {
      sql += ` WHERE parent_type = ?`;
      params.push(parentType);
    }

    sql += ` ORDER BY sort_order ASC, id ASC`;

    const subtypes = await query<QuestionSubtypeRecord>(sql, params);

    // Calculate live question count per subtype from question_bank
    const counts = await query<{ sub_type: string; count: number }>(`
      SELECT 
        json_extract(options_json, '$.sub_type') as sub_type,
        count(*) as count
      FROM question_bank
      WHERE options_json IS NOT NULL
      GROUP BY json_extract(options_json, '$.sub_type')
    `);

    const countMap = new Map<string, number>();
    counts.forEach((c) => {
      if (c.sub_type) {
        countMap.set(String(c.sub_type).toLowerCase(), Number(c.count) || 0);
      }
    });

    const enriched = subtypes.map((st) => ({
      ...st,
      question_count: countMap.get(st.code.toLowerCase()) || 0
    }));

    return NextResponse.json({
      success: true,
      subtypes: enriched
    });
  } catch (err: any) {
    console.error("[Question Subtypes GET Error]", err);
    return NextResponse.json({ error: err.message || "Failed to fetch question subtypes" }, { status: 500 });
  }
}

// POST: Add New User-Defined Sub-Type
export async function POST(req: NextRequest) {
  try {
    await ensureSubtypesTable();

    const body = (await req.json()) as any;
    const { parent_type, code, label, label_ur, description, icon } = body;

    if (!parent_type || !label) {
      return NextResponse.json(
        { error: "parent_type ('non_verbal' or 'verbal_reasoning') and label are required." },
        { status: 400 }
      );
    }

    // Auto-generate safe code slug if not provided
    const cleanCode = (code || label)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_-]/g, "_")
      .replace(/_+/g, "_")
      .slice(0, 40);

    // Check if code exists
    const existing = await query(`SELECT id FROM question_subtypes WHERE code = ?`, [cleanCode]);
    if (existing.length > 0) {
      return NextResponse.json(
        { error: `A question sub-type with code '${cleanCode}' already exists.` },
        { status: 400 }
      );
    }

    // Get max sort order
    const maxOrderRes = await query<{ max_order: number }>(`
      SELECT MAX(sort_order) as max_order FROM question_subtypes WHERE parent_type = ?
    `, [parent_type]);
    const nextOrder = (maxOrderRes[0]?.max_order || 0) + 1;

    const res = await execute(`
      INSERT INTO question_subtypes (
        parent_type, code, label, label_ur, description, icon, is_system, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, 0, ?)
    `, [
      parent_type,
      cleanCode,
      label.trim(),
      label_ur?.trim() || "",
      description?.trim() || "",
      icon || "Sparkles",
      nextOrder
    ]);

    const created = await query(`SELECT * FROM question_subtypes WHERE id = ?`, [res.lastInsertRowid]);

    return NextResponse.json({
      success: true,
      subtype: created[0]
    });
  } catch (err: any) {
    console.error("[Question Subtypes POST Error]", err);
    return NextResponse.json({ error: err.message || "Failed to create question subtype" }, { status: 500 });
  }
}

// PATCH: Update a Sub-Type (label, label_ur, description, icon, sort_order)
export async function PATCH(req: NextRequest) {
  try {
    await ensureSubtypesTable();
    const body = (await req.json()) as any;
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ error: "Subtype id is required" }, { status: 400 });
    }

    const currentRows = await query<any>(`SELECT * FROM question_subtypes WHERE id = ?`, [id]);
    const current = currentRows[0];
    if (!current) {
      return NextResponse.json({ error: "Subtype not found" }, { status: 404 });
    }

    const label = String(body.label || "").trim();
    const labelUr = String(body.label_ur || "").trim();
    const description = String(body.description || "").trim();
    const icon = String(body.icon || "Sparkles").trim();
    const sortOrder = body.sort_order !== undefined ? Number(body.sort_order) : undefined;
    const rawCode = body.code !== undefined ? String(body.code || "").trim() : current.code;
    const nextCode = rawCode
      ? rawCode.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_-]/g, "_").replace(/_+/g, "_").slice(0, 48)
      : current.code;

    if (!label) {
      return NextResponse.json({ error: "Subtype label is required" }, { status: 400 });
    }

    if (nextCode !== current.code) {
      const dup = await query<{ id: number }>(
        `SELECT id FROM question_subtypes WHERE LOWER(code) = LOWER(?) AND id != ?`,
        [nextCode, id]
      );
      if (dup.length > 0) {
        return NextResponse.json(
          { error: `Another sub-type already uses code '${nextCode}'.` },
          { status: 400 }
        );
      }
    }

    await execute(
      `UPDATE question_subtypes
       SET code = ?, label = ?, label_ur = ?, description = ?, icon = ?, sort_order = COALESCE(?, sort_order)
       WHERE id = ?`,
      [nextCode, label, labelUr, description, icon, sortOrder ?? null, id]
    );

    if (nextCode !== current.code) {
      await execute(
        `UPDATE question_direction_groups SET subtype_code = ? WHERE subtype_code = ?`,
        [nextCode, current.code]
      );
      await execute(
        `UPDATE question_bank
         SET options_json = json_set(options_json, '$.sub_type', ?)
         WHERE question_type = ? AND json_extract(options_json, '$.sub_type') = ?`,
        [nextCode, current.parent_type, current.code]
      );
      if (current.is_system === 1 && current.code) {
        await execute(
          `INSERT OR IGNORE INTO question_subtypes_deleted (code) VALUES (?)`,
          [String(current.code)]
        );
      }
      await execute(`DELETE FROM question_subtypes_deleted WHERE LOWER(code) = LOWER(?)`, [nextCode]);
    }

    const updated = await query(`SELECT * FROM question_subtypes WHERE id = ?`, [id]);
    return NextResponse.json({ success: true, subtype: updated[0] });
  } catch (err: any) {
    console.error("[Question Subtypes PATCH Error]", err);
    return NextResponse.json({ error: err.message || "Failed to update question subtype" }, { status: 500 });
  }
}

// DELETE: Delete a Custom User-Defined Sub-Type
export async function DELETE(req: NextRequest) {
  try {
    await ensureSubtypesTable();

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    const code = searchParams.get("code");

    if (!id && !code) {
      return NextResponse.json({ error: "Subtype id or code is required to delete." }, { status: 400 });
    }

    let target: any = null;
    if (id) {
      const rows = await query(`SELECT * FROM question_subtypes WHERE id = ?`, [Number(id)]);
      target = rows[0];
    } else if (code) {
      const rows = await query(`SELECT * FROM question_subtypes WHERE code = ?`, [code]);
      target = rows[0];
    }

    if (!target) {
      return NextResponse.json({ error: "Subtype not found." }, { status: 404 });
    }

    if (target.is_system === 1) {
      return NextResponse.json(
        { error: `Subtype '${target.label}' is a core system subtype and cannot be removed.` },
        { status: 400 }
      );
    }

    await execute(`DELETE FROM question_subtypes WHERE id = ?`, [target.id]);

    return NextResponse.json({
      success: true,
      message: `Subtype '${target.label}' deleted successfully.`
    });
  } catch (err: any) {
    console.error("[Question Subtypes DELETE Error]", err);
    return NextResponse.json({ error: err.message || "Failed to delete question subtype" }, { status: 500 });
  }
}
