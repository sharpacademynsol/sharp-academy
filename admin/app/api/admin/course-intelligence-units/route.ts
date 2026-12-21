import { execute, query } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const courseId = Number(searchParams.get("course_id"));

    const availableGroups = await query<any>(`
      SELECT g.direction_group_code, g.sub_type_code, g.curriculum_id, g.sort_order,
             g.title_en, g.title_ur, st.title_en AS sub_type_title_en, st.title_ur AS sub_type_title_ur
      FROM vl_direction_groups g
      LEFT JOIN vl_sub_types st ON g.sub_type_code = st.sub_type_code
      ORDER BY st.sort_order ASC, g.sort_order ASC
    `);

    if (!courseId) {
      return NextResponse.json({ success: true, availableGroups, units: [] });
    }

    const units = await query<any>(
      `SELECT u.*, g.curriculum_id, g.title_en, g.title_ur, g.directions_en, g.directions_ur,
              st.title_en AS sub_type_title_en, st.title_ur AS sub_type_title_ur
       FROM course_intelligence_units u
       LEFT JOIN vl_direction_groups g ON u.direction_group_code = g.direction_group_code
       LEFT JOIN vl_sub_types st ON u.sub_type_code = st.sub_type_code
       WHERE u.course_id = ?
       ORDER BY u.unit_order ASC, u.id ASC`,
      [courseId]
    );

    return NextResponse.json({ success: true, units, availableGroups });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load course units" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as any;
    const courseId = Number(body.course_id);
    if (!courseId) {
      return NextResponse.json({ error: "course_id is required" }, { status: 400 });
    }

    if (body.action === "seed_all_verbal") {
      const groups = await query<{ direction_group_code: string; sub_type_code: string; sort_order: number }>(
        `SELECT direction_group_code, sub_type_code, sort_order FROM vl_direction_groups ORDER BY sort_order ASC`
      );
      for (let i = 0; i < groups.length; i++) {
        const g = groups[i];
        await execute(
          `INSERT OR IGNORE INTO course_intelligence_units (
            course_id, sub_type_code, direction_group_code, unit_order, practice_question_count, mastery_threshold_pct, is_required
          ) VALUES (?, ?, ?, ?, ?, ?, 1)`,
          [
            courseId,
            g.sub_type_code,
            g.direction_group_code,
            g.sort_order || i + 1,
            Number(body.practice_question_count) || 10,
            Number(body.mastery_threshold_pct) || 70,
          ]
        );
      }
      return NextResponse.json({ success: true, count: groups.length });
    }

    const subTypeCode = String(body.sub_type_code || "").trim();
    const groupCode = String(body.direction_group_code || "").trim();
    if (!subTypeCode || !groupCode) {
      return NextResponse.json({ error: "sub_type_code and direction_group_code are required" }, { status: 400 });
    }

    const unitOrder = Number(body.unit_order) || 1;
    const practiceCount = Math.max(1, Number(body.practice_question_count) || 10);
    const masteryPct = Math.min(100, Math.max(1, Number(body.mastery_threshold_pct) || 70));

    await execute(
      `INSERT INTO course_intelligence_units (
        course_id, sub_type_code, direction_group_code, unit_order, practice_question_count, mastery_threshold_pct, is_required
      ) VALUES (?, ?, ?, ?, ?, ?, 1)
      ON CONFLICT(course_id, direction_group_code) DO UPDATE SET
        unit_order = excluded.unit_order,
        practice_question_count = excluded.practice_question_count,
        mastery_threshold_pct = excluded.mastery_threshold_pct`,
      [courseId, subTypeCode, groupCode, unitOrder, practiceCount, masteryPct]
    );

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to save course intelligence unit" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ error: "Unit id is required" }, { status: 400 });
    }
    await execute(`DELETE FROM course_intelligence_units WHERE id = ?`, [id]);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to delete unit" }, { status: 500 });
  }
}
