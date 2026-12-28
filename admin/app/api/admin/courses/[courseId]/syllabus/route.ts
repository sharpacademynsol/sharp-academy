import { execute, query } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

function makeSlug(title: string, suffix?: string | number) {
  const base = String(title || "lesson")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48) || "lesson";
  return suffix !== undefined ? `${base}-${suffix}` : `${base}-${Date.now()}`;
}

async function syncIntelligenceUnit(
  courseId: number,
  directionGroupCode: string | null | undefined,
  practiceCount = 10,
  masteryPct = 70,
  unitOrder = 1
) {
  const code = String(directionGroupCode || "").trim();
  if (!code) return;
  const vg = await query<{ sub_type_code: string }>(
    `SELECT sub_type_code FROM vl_direction_groups WHERE direction_group_code = ? LIMIT 1`,
    [code]
  );
  const qdg = vg.length
    ? vg[0]
    : (
        await query<{ sub_type_code: string }>(
          `SELECT subtype_code AS sub_type_code FROM question_direction_groups WHERE code = ? LIMIT 1`,
          [code]
        )
      )[0];
  const subTypeCode = qdg?.sub_type_code || "general";
  await execute(
    `INSERT INTO course_intelligence_units (
       course_id, sub_type_code, direction_group_code, unit_order,
       practice_question_count, mastery_threshold_pct, is_required
     ) VALUES (?, ?, ?, ?, ?, ?, 1)
     ON CONFLICT(course_id, direction_group_code) DO UPDATE SET
       practice_question_count = excluded.practice_question_count,
       mastery_threshold_pct = excluded.mastery_threshold_pct`,
    [courseId, subTypeCode, code, unitOrder, practiceCount, masteryPct]
  ).catch(() => {});
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ courseId: string }> }
) {
  try {
    const { courseId: rawId } = await context.params;
    const courseId = Number(rawId);
    if (!courseId) return NextResponse.json({ error: "Invalid courseId" }, { status: 400 });

    const courseRows = await query<any>(
      `SELECT c.*, cat.name AS category_name
       FROM courses c
       LEFT JOIN course_categories cat ON c.category_id = cat.id
       WHERE c.id = ? LIMIT 1`,
      [courseId]
    );
    if (!courseRows.length) return NextResponse.json({ error: "Course not found" }, { status: 404 });

    const modules = await query<any>(
      `SELECT * FROM course_modules WHERE course_id = ? ORDER BY sort_order ASC, id ASC`,
      [courseId]
    );

    const lessons = await query<any>(
      `SELECT l.*,
              vg.title_en AS dg_title_en, vg.title_ur AS dg_title_ur,
              vg.sub_type_code AS dg_sub_type_code, vg.curriculum_id AS dg_curriculum_id
       FROM lessons l
       JOIN course_modules m ON l.module_id = m.id
       LEFT JOIN vl_direction_groups vg ON l.direction_group_code = vg.direction_group_code
       WHERE m.course_id = ?
       ORDER BY l.sort_order ASC, l.id ASC`,
      [courseId]
    );

    const lessonsByMod = new Map<number, any[]>();
    lessons.forEach((l: any) => {
      const mid = Number(l.module_id);
      if (!lessonsByMod.has(mid)) lessonsByMod.set(mid, []);
      lessonsByMod.get(mid)!.push(l);
    });

    const modulesWithLessons = modules.map((m: any) => ({
      ...m,
      lessons: lessonsByMod.get(Number(m.id)) || [],
    }));

    // Build Material Library: Subjects -> Chapters -> Topics (with question & notes metadata)
    const subjects = await query<any>(
      `SELECT s.*,
              CASE WHEN cs.id IS NOT NULL THEN 1 ELSE 0 END AS is_assigned_to_course
       FROM subjects s
       LEFT JOIN course_subjects cs ON cs.subject_id = s.id AND cs.course_id = ?
       WHERE s.is_active = 1
       ORDER BY is_assigned_to_course DESC, s.name ASC`,
      [courseId]
    );

    const chapters = await query<any>(
      `SELECT * FROM subject_chapters ORDER BY subject_id ASC, chapter_number ASC, sort_order ASC, id ASC`
    );

    const topics = await query<any>(
      `SELECT st.*,
              CASE WHEN vg.direction_group_code IS NOT NULL THEN 1 ELSE 0 END AS has_vl_notes,
              vg.sub_type_code AS vl_sub_type_code,
              (SELECT COUNT(*) FROM vl_examples ex WHERE ex.direction_group_code = st.direction_group_code) AS example_count
       FROM subject_topics st
       LEFT JOIN vl_direction_groups vg ON st.direction_group_code = vg.direction_group_code
       ORDER BY st.chapter_id ASC, st.topic_number ASC, st.sort_order ASC, st.id ASC`
    );

    const qCountsRaw = await query<any>(
      `SELECT json_extract(options_json, '$.group_code') AS group_code, COUNT(*) AS cnt
       FROM question_bank
       WHERE json_extract(options_json, '$.group_code') IS NOT NULL
       GROUP BY group_code`
    ).catch(() => []);
    const qCountMap = new Map<string, number>();
    (qCountsRaw || []).forEach((r: any) => {
      if (r.group_code) qCountMap.set(String(r.group_code), Number(r.cnt || 0));
    });

    const topicsByCh = new Map<number, any[]>();
    topics.forEach((tp: any) => {
      const cid = Number(tp.chapter_id);
      if (!topicsByCh.has(cid)) topicsByCh.set(cid, []);
      topicsByCh.get(cid)!.push({
        ...tp,
        question_count: tp.direction_group_code ? qCountMap.get(String(tp.direction_group_code)) || 0 : 0,
      });
    });

    const chBySubj = new Map<number, any[]>();
    chapters.forEach((ch: any) => {
      const sid = Number(ch.subject_id);
      if (!chBySubj.has(sid)) chBySubj.set(sid, []);
      chBySubj.get(sid)!.push({
        ...ch,
        topics: topicsByCh.get(Number(ch.id)) || [],
      });
    });

    const library = subjects.map((s: any) => ({
      ...s,
      chapters: chBySubj.get(Number(s.id)) || [],
    }));

    return NextResponse.json({
      success: true,
      course: courseRows[0],
      modules: modulesWithLessons,
      library,
    });
  } catch (err: any) {
    console.error("[Syllabus GET Error]", err);
    return NextResponse.json({ error: err?.message || "Failed to load syllabus" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ courseId: string }> }
) {
  try {
    const { courseId: rawId } = await context.params;
    const courseId = Number(rawId);
    const body = (await req.json()) as any;
    const action = String(body?.action || "");

    if (action === "create_module") {
      const title = String(body.title || "").trim();
      const summary = String(body.summary || "").trim();
      if (!title) return NextResponse.json({ error: "Module title is required" }, { status: 400 });

      const maxRow = await query<{ m: number }>(
        `SELECT COALESCE(MAX(sort_order), 0) AS m FROM course_modules WHERE course_id = ?`,
        [courseId]
      );
      const nextSort = Number(maxRow[0]?.m || 0) + 1;
      const res = await execute(
        `INSERT INTO course_modules (course_id, title, summary, sort_order) VALUES (?, ?, ?, ?)`,
        [courseId, title, summary || null, nextSort]
      );
      return NextResponse.json({ success: true, module_id: res.lastInsertRowid });
    }

    if (action === "create_lesson") {
      const moduleId = Number(body.module_id);
      const title = String(body.title || "").trim();
      const lessonType = ["video", "document", "live_stream", "quiz"].includes(String(body.lesson_type))
        ? String(body.lesson_type)
        : "document";
      const duration = Math.max(1, Number(body.duration_minutes || 30));
      const videoUrl = String(body.video_url || "").trim() || null;
      const contentMd = String(body.content_markdown || "").trim() || null;
      const isPreview = body.is_preview_allowed ? 1 : 0;
      const dgCode = String(body.direction_group_code || "").trim() || null;
      const topicId = body.subject_topic_id ? Number(body.subject_topic_id) : null;
      const practiceCount = Math.max(1, Number(body.practice_question_count || 10));
      const masteryPct = Math.min(100, Math.max(10, Number(body.mastery_threshold_pct || 70)));

      if (!moduleId || !title) {
        return NextResponse.json({ error: "module_id and title are required" }, { status: 400 });
      }

      const maxRow = await query<{ m: number }>(
        `SELECT COALESCE(MAX(sort_order), 0) AS m FROM lessons WHERE module_id = ?`,
        [moduleId]
      );
      const nextSort = Number(maxRow[0]?.m || 0) + 1;
      const slug = makeSlug(title, `${moduleId}-${nextSort}-${Date.now()}`);

      const res = await execute(
        `INSERT INTO lessons (
           module_id, title, slug, lesson_type, content_markdown, video_url,
           duration_minutes, is_preview_allowed, sort_order,
           direction_group_code, subject_topic_id, practice_question_count, mastery_threshold_pct, is_published
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [moduleId, title, slug, lessonType, contentMd, videoUrl, duration, isPreview, nextSort, dgCode, topicId, practiceCount, masteryPct]
      );

      if (dgCode) {
        await syncIntelligenceUnit(courseId, dgCode, practiceCount, masteryPct, nextSort);
      }

      return NextResponse.json({ success: true, lesson_id: res.lastInsertRowid });
    }

    if (action === "import_topics") {
      let moduleId = Number(body.module_id || 0);
      const topics = Array.isArray(body.topics) ? body.topics : [];
      if (!topics.length) return NextResponse.json({ error: "No topics selected" }, { status: 400 });

      if (!moduleId) {
        const modTitle = String(body.new_module_title || "Imported Curriculum Module").trim();
        const maxRow = await query<{ m: number }>(
          `SELECT COALESCE(MAX(sort_order), 0) AS m FROM course_modules WHERE course_id = ?`,
          [courseId]
        );
        const modRes = await execute(
          `INSERT INTO course_modules (course_id, title, summary, sort_order) VALUES (?, ?, ?, ?)`,
          [courseId, modTitle, null, Number(maxRow[0]?.m || 0) + 1]
        );
        moduleId = Number(modRes.lastInsertRowid);
      }

      const maxL = await query<{ m: number }>(
        `SELECT COALESCE(MAX(sort_order), 0) AS m FROM lessons WHERE module_id = ?`,
        [moduleId]
      );
      let nextSort = Number(maxL[0]?.m || 0) + 1;

      for (const tp of topics) {
        const title = String(tp.title || "").trim();
        if (!title) continue;
        const dgCode = String(tp.direction_group_code || "").trim() || null;
        const topicId = tp.id ? Number(tp.id) : null;
        const summary = String(tp.summary || "").trim() || null;
        const slug = makeSlug(title, `${moduleId}-${nextSort}-${Date.now()}`);

        await execute(
          `INSERT INTO lessons (
             module_id, title, slug, lesson_type, content_markdown,
             duration_minutes, is_preview_allowed, sort_order,
             direction_group_code, subject_topic_id, practice_question_count, mastery_threshold_pct, is_published
           ) VALUES (?, ?, ?, 'document', ?, 30, 0, ?, ?, ?, 10, 70, 1)`,
          [moduleId, title, slug, summary, nextSort, dgCode, topicId]
        );

        if (dgCode) {
          await syncIntelligenceUnit(courseId, dgCode, 10, 70, nextSort);
        }
        nextSort++;
      }

      return NextResponse.json({ success: true, module_id: moduleId, added: topics.length });
    }

    if (action === "import_chapter_as_module") {
      const chapterId = Number(body.chapter_id);
      if (!chapterId) return NextResponse.json({ error: "chapter_id is required" }, { status: 400 });

      const chRows = await query<any>(`SELECT * FROM subject_chapters WHERE id = ? LIMIT 1`, [chapterId]);
      if (!chRows.length) return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
      const ch = chRows[0];

      const maxRow = await query<{ m: number }>(
        `SELECT COALESCE(MAX(sort_order), 0) AS m FROM course_modules WHERE course_id = ?`,
        [courseId]
      );
      const modRes = await execute(
        `INSERT INTO course_modules (course_id, title, summary, sort_order) VALUES (?, ?, ?, ?)`,
        [courseId, ch.title, ch.summary || null, Number(maxRow[0]?.m || 0) + 1]
      );
      const moduleId = Number(modRes.lastInsertRowid);

      const chTopics = await query<any>(
        `SELECT * FROM subject_topics WHERE chapter_id = ? ORDER BY topic_number ASC, sort_order ASC, id ASC`,
        [chapterId]
      );

      let sortIdx = 1;
      for (const tp of chTopics) {
        const dgCode = String(tp.direction_group_code || "").trim() || null;
        const slug = makeSlug(tp.title, `${moduleId}-${sortIdx}-${Date.now()}`);
        await execute(
          `INSERT INTO lessons (
             module_id, title, slug, lesson_type, content_markdown,
             duration_minutes, is_preview_allowed, sort_order,
             direction_group_code, subject_topic_id, practice_question_count, mastery_threshold_pct, is_published
           ) VALUES (?, ?, ?, 'document', ?, 30, 0, ?, ?, ?, 10, 70, 1)`,
          [moduleId, tp.title, slug, tp.summary || null, sortIdx, dgCode, tp.id]
        );
        if (dgCode) {
          await syncIntelligenceUnit(courseId, dgCode, 10, 70, sortIdx);
        }
        sortIdx++;
      }

      return NextResponse.json({ success: true, module_id: moduleId, added: chTopics.length });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: any) {
    console.error("[Syllabus POST Error]", err);
    return NextResponse.json({ error: err?.message || "Operation failed" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ courseId: string }> }
) {
  try {
    const { courseId: rawId } = await context.params;
    const courseId = Number(rawId);
    const body = (await req.json()) as any;
    const action = String(body?.action || "");

    if (action === "update_module") {
      const moduleId = Number(body.module_id);
      const title = String(body.title || "").trim();
      const summary = String(body.summary || "").trim() || null;
      if (!moduleId || !title) return NextResponse.json({ error: "module_id and title required" }, { status: 400 });
      await execute(`UPDATE course_modules SET title = ?, summary = ? WHERE id = ? AND course_id = ?`, [
        title,
        summary,
        moduleId,
        courseId,
      ]);
      return NextResponse.json({ success: true });
    }

    if (action === "reorder_module") {
      const moduleId = Number(body.module_id);
      const dir = body.direction === "up" ? -1 : 1;
      const mods = await query<any>(
        `SELECT id, sort_order FROM course_modules WHERE course_id = ? ORDER BY sort_order ASC, id ASC`,
        [courseId]
      );
      const idx = mods.findIndex((m: any) => Number(m.id) === moduleId);
      const swapIdx = idx + dir;
      if (idx >= 0 && swapIdx >= 0 && swapIdx < mods.length) {
        const a = mods[idx];
        const b = mods[swapIdx];
        await execute(`UPDATE course_modules SET sort_order = ? WHERE id = ?`, [swapIdx + 1, a.id]);
        await execute(`UPDATE course_modules SET sort_order = ? WHERE id = ?`, [idx + 1, b.id]);
      }
      return NextResponse.json({ success: true });
    }

    if (action === "update_lesson") {
      const lessonId = Number(body.lesson_id);
      const title = String(body.title || "").trim();
      if (!lessonId || !title) return NextResponse.json({ error: "lesson_id and title required" }, { status: 400 });
      const lessonType = ["video", "document", "live_stream", "quiz"].includes(String(body.lesson_type))
        ? String(body.lesson_type)
        : "document";
      const duration = Math.max(1, Number(body.duration_minutes || 30));
      const videoUrl = String(body.video_url || "").trim() || null;
      const contentMd = String(body.content_markdown || "").trim() || null;
      const isPreview = body.is_preview_allowed ? 1 : 0;
      const isPublished = body.is_published === false || body.is_published === 0 ? 0 : 1;
      const dgCode = String(body.direction_group_code || "").trim() || null;
      const practiceCount = Math.max(1, Number(body.practice_question_count || 10));
      const masteryPct = Math.min(100, Math.max(10, Number(body.mastery_threshold_pct || 70)));

      await execute(
        `UPDATE lessons
         SET title = ?, lesson_type = ?, duration_minutes = ?, video_url = ?, content_markdown = ?,
             is_preview_allowed = ?, is_published = ?, direction_group_code = ?,
             practice_question_count = ?, mastery_threshold_pct = ?
         WHERE id = ?`,
        [title, lessonType, duration, videoUrl, contentMd, isPreview, isPublished, dgCode, practiceCount, masteryPct, lessonId]
      );

      if (dgCode) {
        await syncIntelligenceUnit(courseId, dgCode, practiceCount, masteryPct, 1);
      }

      return NextResponse.json({ success: true });
    }

    if (action === "reorder_lesson") {
      const lessonId = Number(body.lesson_id);
      const dir = body.direction === "up" ? -1 : 1;
      const lRows = await query<any>(`SELECT module_id FROM lessons WHERE id = ? LIMIT 1`, [lessonId]);
      if (!lRows.length) return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
      const moduleId = Number(lRows[0].module_id);
      const list = await query<any>(
        `SELECT id, sort_order FROM lessons WHERE module_id = ? ORDER BY sort_order ASC, id ASC`,
        [moduleId]
      );
      const idx = list.findIndex((l: any) => Number(l.id) === lessonId);
      const swapIdx = idx + dir;
      if (idx >= 0 && swapIdx >= 0 && swapIdx < list.length) {
        const a = list[idx];
        const b = list[swapIdx];
        await execute(`UPDATE lessons SET sort_order = ? WHERE id = ?`, [swapIdx + 1, a.id]);
        await execute(`UPDATE lessons SET sort_order = ? WHERE id = ?`, [idx + 1, b.id]);
      }
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: any) {
    console.error("[Syllabus PUT Error]", err);
    return NextResponse.json({ error: err?.message || "Update failed" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ courseId: string }> }
) {
  try {
    const { courseId: rawId } = await context.params;
    const courseId = Number(rawId);
    const body = (await req.json()) as any;
    const action = String(body?.action || "");

    if (action === "delete_module") {
      const moduleId = Number(body.module_id);
      await execute(`DELETE FROM lessons WHERE module_id = ?`, [moduleId]);
      await execute(`DELETE FROM course_modules WHERE id = ? AND course_id = ?`, [moduleId, courseId]);
      return NextResponse.json({ success: true });
    }

    if (action === "delete_lesson") {
      const lessonId = Number(body.lesson_id);
      await execute(`DELETE FROM lessons WHERE id = ?`, [lessonId]);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err: any) {
    console.error("[Syllabus DELETE Error]", err);
    return NextResponse.json({ error: err?.message || "Delete failed" }, { status: 500 });
  }
}
