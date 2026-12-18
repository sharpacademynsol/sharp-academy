import { execute, query } from "@/lib/db";
import { BUILTIN_DIRECTION_GROUPS, QuestionDirectionGroup } from "@/lib/dynamicSubtypes";
import { NextRequest, NextResponse } from "next/server";

export async function ensureDirectionGroupsTable() {
  await execute(`
    CREATE TABLE IF NOT EXISTS question_direction_groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      parent_type TEXT NOT NULL,
      subtype_code TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      title_ur TEXT,
      directions_en TEXT NOT NULL,
      directions_ur TEXT,
      hint_en TEXT,
      hint_ur TEXT,
      example_json TEXT,
      requires_stem INTEGER NOT NULL DEFAULT 1,
      is_system INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await execute(`
    CREATE TABLE IF NOT EXISTS question_direction_groups_deleted (
      code TEXT PRIMARY KEY,
      deleted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const existingRows = await query<{ code: string }>(`SELECT code FROM question_direction_groups`);
  const existingCodes = new Set(existingRows.map((r) => String(r.code).toLowerCase()));

  const deletedRows = await query<{ code: string }>(`SELECT code FROM question_direction_groups_deleted`);
  const deletedCodes = new Set(deletedRows.map((r) => String(r.code).toLowerCase()));

  for (let idx = 0; idx < BUILTIN_DIRECTION_GROUPS.length; idx++) {
    const g = BUILTIN_DIRECTION_GROUPS[idx];
    const codeLower = g.code.toLowerCase();
    if (!existingCodes.has(codeLower) && !deletedCodes.has(codeLower)) {
      await execute(
        `INSERT OR IGNORE INTO question_direction_groups (
          parent_type, subtype_code, code, title, title_ur,
          directions_en, directions_ur, hint_en, hint_ur,
          example_json, requires_stem, is_system, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        [
          g.parent_type,
          g.subtype_code,
          g.code,
          g.title,
          g.title_ur || "",
          g.directions_en,
          g.directions_ur || "",
          g.hint_en || "",
          g.hint_ur || "",
          g.example_json || "",
          g.requires_stem ?? 1,
          idx + 1,
        ]
      );
    }
  }
}

export async function GET(req: NextRequest) {
  try {
    await ensureDirectionGroupsTable();

    const { searchParams } = new URL(req.url);
    const parentType = searchParams.get("parent_type");
    const subtypeCode = searchParams.get("subtype_code");

    let sql = `SELECT * FROM question_direction_groups`;
    const conditions: string[] = [];
    const params: any[] = [];

    if (parentType) {
      conditions.push(`parent_type = ?`);
      params.push(parentType);
    }
    if (subtypeCode) {
      conditions.push(`subtype_code = ?`);
      params.push(subtypeCode);
    }
    if (conditions.length > 0) {
      sql += ` WHERE ${conditions.join(" AND ")}`;
    }
    sql += ` ORDER BY sort_order ASC, id ASC`;

    const groups = await query<QuestionDirectionGroup>(sql, params);

    const counts = await query<{ group_code: string; count: number }>(`
      SELECT
        json_extract(options_json, '$.group_code') as group_code,
        COUNT(*) as count
      FROM question_bank
      WHERE options_json IS NOT NULL
      GROUP BY json_extract(options_json, '$.group_code')
    `);

    const countMap = new Map<string, number>();
    counts.forEach((c) => {
      if (c.group_code) {
        countMap.set(String(c.group_code).toLowerCase(), Number(c.count) || 0);
      }
    });

    const enriched = groups.map((g) => ({
      ...g,
      question_count: countMap.get(String(g.code).toLowerCase()) || 0,
    }));

    return NextResponse.json({ success: true, groups: enriched });
  } catch (err: any) {
    console.error("[Question Groups GET Error]", err);
    return NextResponse.json({ error: err.message || "Failed to fetch direction groups" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureDirectionGroupsTable();

    const body = (await req.json()) as any;
    const parentType = body.parent_type === "non_verbal" ? "non_verbal" : "verbal_reasoning";
    const subtypeCode = String(body.subtype_code || "").trim();
    const title = String(body.title || "").trim();
    const titleUr = String(body.title_ur || "").trim();
    const directionsEn = String(body.directions_en || "").trim();
    const directionsUr = String(body.directions_ur || "").trim();
    const hintEn = String(body.hint_en || "").trim();
    const hintUr = String(body.hint_ur || "").trim();
    const exampleJson = typeof body.example_json === "string"
      ? body.example_json
      : body.example ? JSON.stringify(body.example) : "";
    const requiresStem = body.requires_stem === 0 || body.requires_stem === false ? 0 : 1;

    if (!subtypeCode || !title || !directionsEn) {
      return NextResponse.json(
        { error: "subtype_code, title, and directions_en are required." },
        { status: 400 }
      );
    }

    const cleanCode = String(body.code || `${subtypeCode}_${title}`)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_-]/g, "_")
      .replace(/_+/g, "_")
      .slice(0, 48);

    const existing = await query(`SELECT id FROM question_direction_groups WHERE code = ?`, [cleanCode]);
    if (existing.length > 0) {
      return NextResponse.json(
        { error: `A direction group with code '${cleanCode}' already exists.` },
        { status: 400 }
      );
    }

    const maxRes = await query<{ max_order: number }>(
      `SELECT MAX(sort_order) as max_order FROM question_direction_groups WHERE subtype_code = ?`,
      [subtypeCode]
    );
    const nextOrder = (maxRes[0]?.max_order || 0) + 1;

    const res = await execute(
      `INSERT INTO question_direction_groups (
        parent_type, subtype_code, code, title, title_ur,
        directions_en, directions_ur, hint_en, hint_ur,
        example_json, requires_stem, is_system, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
      [
        parentType,
        subtypeCode,
        cleanCode,
        title,
        titleUr,
        directionsEn,
        directionsUr,
        hintEn,
        hintUr,
        exampleJson,
        requiresStem,
        nextOrder,
      ]
    );

    await execute(`DELETE FROM question_direction_groups_deleted WHERE LOWER(code) = LOWER(?)`, [cleanCode]);

    const created = await query(`SELECT * FROM question_direction_groups WHERE id = ?`, [res.lastInsertRowid]);
    return NextResponse.json({ success: true, group: created[0] });
  } catch (err: any) {
    console.error("[Question Groups POST Error]", err);
    return NextResponse.json({ error: err.message || "Failed to create direction group" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await ensureDirectionGroupsTable();

    const body = (await req.json()) as any;
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ error: "Direction group id is required" }, { status: 400 });
    }

    const currentRows = await query<any>(`SELECT * FROM question_direction_groups WHERE id = ?`, [id]);
    const current = currentRows[0];
    if (!current) {
      return NextResponse.json({ error: "Direction group not found" }, { status: 404 });
    }

    const rawCode = body.code !== undefined ? String(body.code || "").trim() : current.code;
    const nextCode = rawCode
      ? rawCode.toLowerCase().replace(/\s+/g, "_").replace(/[^a-z0-9_-]/g, "_").replace(/_+/g, "_").slice(0, 48)
      : current.code;

    const title = String(body.title || "").trim();
    const titleUr = String(body.title_ur || "").trim();
    const directionsEn = String(body.directions_en || "").trim();
    const directionsUr = String(body.directions_ur || "").trim();
    const hintEn = String(body.hint_en || "").trim();
    const hintUr = String(body.hint_ur || "").trim();
    const exampleJson = typeof body.example_json === "string"
      ? body.example_json
      : body.example ? JSON.stringify(body.example) : "";
    const requiresStem = body.requires_stem === 0 || body.requires_stem === false ? 0 : 1;
    const sortOrder = body.sort_order !== undefined ? Number(body.sort_order) : undefined;

    if (!title || !directionsEn) {
      return NextResponse.json({ error: "title and directions_en are required" }, { status: 400 });
    }

    if (nextCode !== current.code) {
      const dup = await query<{ id: number }>(
        `SELECT id FROM question_direction_groups WHERE LOWER(code) = LOWER(?) AND id != ?`,
        [nextCode, id]
      );
      if (dup.length > 0) {
        return NextResponse.json(
          { error: `Another direction group already uses code '${nextCode}'.` },
          { status: 400 }
        );
      }
    }

    await execute(
      `UPDATE question_direction_groups
       SET code = ?, title = ?, title_ur = ?, directions_en = ?, directions_ur = ?,
           hint_en = ?, hint_ur = ?, example_json = ?, requires_stem = ?,
           sort_order = COALESCE(?, sort_order)
       WHERE id = ?`,
      [
        nextCode,
        title,
        titleUr,
        directionsEn,
        directionsUr,
        hintEn,
        hintUr,
        exampleJson,
        requiresStem,
        sortOrder ?? null,
        id,
      ]
    );

    if (nextCode !== current.code) {
      await execute(
        `UPDATE question_bank
         SET options_json = json_set(options_json, '$.group_code', ?)
         WHERE json_extract(options_json, '$.group_code') = ?`,
        [nextCode, current.code]
      );
      if (current.is_system === 1 && current.code) {
        await execute(
          `INSERT OR IGNORE INTO question_direction_groups_deleted (code) VALUES (?)`,
          [String(current.code)]
        );
      }
      await execute(`DELETE FROM question_direction_groups_deleted WHERE LOWER(code) = LOWER(?)`, [nextCode]);
    }

    const updated = await query(`SELECT * FROM question_direction_groups WHERE id = ?`, [id]);
    return NextResponse.json({ success: true, group: updated[0] });
  } catch (err: any) {
    console.error("[Question Groups PATCH Error]", err);
    return NextResponse.json({ error: err.message || "Failed to update direction group" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await ensureDirectionGroupsTable();

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Direction group id is required" }, { status: 400 });
    }

    const rows = await query<any>(`SELECT * FROM question_direction_groups WHERE id = ?`, [Number(id)]);
    const target = rows[0];
    if (!target) {
      return NextResponse.json({ error: "Direction group not found" }, { status: 404 });
    }

    if (target.is_system === 1 && target.code) {
      await execute(
        `INSERT OR IGNORE INTO question_direction_groups_deleted (code) VALUES (?)`,
        [String(target.code)]
      );
    }

    await execute(`DELETE FROM question_direction_groups WHERE id = ?`, [target.id]);
    return NextResponse.json({ success: true, message: `Direction group '${target.title}' deleted.` });
  } catch (err: any) {
    console.error("[Question Groups DELETE Error]", err);
    return NextResponse.json({ error: err.message || "Failed to delete direction group" }, { status: 500 });
  }
}
