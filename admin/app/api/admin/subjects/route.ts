import { execute, query } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  try {
    const [
      subjectsRaw,
      chaptersRaw,
      topicsRaw,
      subjCountsRaw,
      chapCountsRaw,
      topicCountsRaw,
      intelCountsRaw,
    ] = await Promise.all([
      query(`
        SELECT s.*, (SELECT COUNT(*) FROM course_subjects cs WHERE cs.subject_id = s.id) as course_count
        FROM subjects s
        ORDER BY s.name ASC
      `),
      query(`
        SELECT sc.*
        FROM subject_chapters sc
        ORDER BY sc.subject_id ASC, sc.chapter_number ASC, sc.sort_order ASC, sc.id ASC
      `),
      query(`
        SELECT st.*
        FROM subject_topics st
        ORDER BY st.chapter_id ASC, st.topic_number ASC, st.sort_order ASC, st.id ASC
      `).catch(() => []),
      query(`
        SELECT subject_id, COUNT(*) as cnt
        FROM question_bank
        WHERE subject_id IS NOT NULL
        GROUP BY subject_id
      `),
      query(`
        SELECT chapter_id, COUNT(*) as cnt
        FROM question_bank
        WHERE chapter_id IS NOT NULL
        GROUP BY chapter_id
      `),
      query(`
        SELECT chapter_id, LOWER(TRIM(topic)) as topic_key, COUNT(*) as cnt
        FROM question_bank
        WHERE chapter_id IS NOT NULL AND topic IS NOT NULL AND TRIM(topic) != ''
        GROUP BY chapter_id, LOWER(TRIM(topic))
      `),
      query(`
        SELECT
          question_type,
          json_extract(options_json, '$.sub_type') as sub_type,
          json_extract(options_json, '$.group_code') as group_code,
          COUNT(*) as cnt
        FROM question_bank
        WHERE question_type IN ('verbal_reasoning', 'non_verbal')
        GROUP BY question_type, sub_type, group_code
      `),
    ]);

    const subjCountMap = new Map<number, number>();
    (subjCountsRaw || []).forEach((r: any) => subjCountMap.set(Number(r.subject_id), Number(r.cnt)));

    const chapCountMap = new Map<number, number>();
    (chapCountsRaw || []).forEach((r: any) => chapCountMap.set(Number(r.chapter_id), Number(r.cnt)));

    const topicCountMap = new Map<string, number>();
    (topicCountsRaw || []).forEach((r: any) => {
      topicCountMap.set(`${Number(r.chapter_id)}:${String(r.topic_key || "")}`, Number(r.cnt));
    });

    const typeCountMap = new Map<string, number>();
    const subtypeCountMap = new Map<string, number>();
    const groupCountMap = new Map<string, number>();
    (intelCountsRaw || []).forEach((r: any) => {
      const cnt = Number(r.cnt);
      const qt = String(r.question_type || "");
      typeCountMap.set(qt, (typeCountMap.get(qt) || 0) + cnt);
      if (r.sub_type) {
        const key = `${qt}:${r.sub_type}`;
        subtypeCountMap.set(key, (subtypeCountMap.get(key) || 0) + cnt);
      }
      if (r.group_code) {
        const gKey = `${qt}:${r.group_code}`;
        groupCountMap.set(gKey, (groupCountMap.get(gKey) || 0) + cnt);
      }
    });

    const subjectCodeById = new Map<number, string>();
    (subjectsRaw || []).forEach((s: any) => subjectCodeById.set(Number(s.id), String(s.code || "")));

    const chapterQtById = new Map<number, string>();
    (chaptersRaw || []).forEach((ch: any) => {
      const sCode = subjectCodeById.get(Number(ch.subject_id));
      if (sCode === "VR") chapterQtById.set(Number(ch.id), "verbal_reasoning");
      else if (sCode === "NVR") chapterQtById.set(Number(ch.id), "non_verbal");
    });

    const topicsByChapter = new Map<number, any[]>();
    for (const t of topicsRaw || []) {
      const cid = Number(t.chapter_id);
      const qt = chapterQtById.get(cid);
      const qCount =
        qt && t.direction_group_code
          ? groupCountMap.get(`${qt}:${t.direction_group_code}`) || 0
          : topicCountMap.get(`${cid}:${String(t.title || "").trim().toLowerCase()}`) || 0;
      if (!topicsByChapter.has(cid)) topicsByChapter.set(cid, []);
      topicsByChapter.get(cid)!.push({ ...t, question_count: qCount });
    }

    const chaptersBySubject = new Map<number, any[]>();
    for (const ch of chaptersRaw || []) {
      const sid = Number(ch.subject_id);
      const sCode = subjectCodeById.get(sid);
      const qt = sCode === "VR" ? "verbal_reasoning" : sCode === "NVR" ? "non_verbal" : null;
      let qCount = chapCountMap.get(Number(ch.id)) || 0;
      if (qt && ch.subtype_code) {
        qCount += subtypeCountMap.get(`${qt}:${ch.subtype_code}`) || 0;
      } else if (qt && ch.direction_group_code) {
        qCount += groupCountMap.get(`${qt}:${ch.direction_group_code}`) || 0;
      }
      if (!chaptersBySubject.has(sid)) chaptersBySubject.set(sid, []);
      chaptersBySubject.get(sid)!.push({
        ...ch,
        question_count: qCount,
        topics: topicsByChapter.get(Number(ch.id)) || [],
      });
    }

    const enriched = (subjectsRaw || []).map((s: any) => {
      let qCount = subjCountMap.get(Number(s.id)) || 0;
      if (s.code === "VR") qCount += typeCountMap.get("verbal_reasoning") || 0;
      else if (s.code === "NVR") qCount += typeCountMap.get("non_verbal") || 0;
      return {
        ...s,
        question_count: qCount,
        chapters: chaptersBySubject.get(Number(s.id)) || [],
      };
    });

    return NextResponse.json({ success: true, subjects: enriched });
  } catch (err: any) {
    console.error("[API Subjects GET Error]", err);
    return NextResponse.json({ error: err.message || "Failed to fetch subjects" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as any;
    const name = String(body.name || "").trim();
    const code = String(body.code || "").trim().toUpperCase();
    const description = String(body.description || "").trim();
    const color = String(body.color || "blue").trim();

    if (!name || !code) {
      return NextResponse.json({ error: "Subject name and code are required" }, { status: 400 });
    }

    const res = await execute(
      `INSERT INTO subjects (name, code, description, color, is_active) VALUES (?, ?, ?, ?, 1)`,
      [name, code, description || null, color]
    );

    return NextResponse.json({ success: true, id: res.lastInsertRowid });
  } catch (err: any) {
    console.error("[API Subjects POST Error]", err);
    return NextResponse.json({ error: err.message || "Failed to create subject" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as any;
    const id = Number(body.id);
    if (!id) {
      return NextResponse.json({ error: "Subject id is required" }, { status: 400 });
    }

    const name = String(body.name || "").trim();
    const code = String(body.code || "").trim().toUpperCase();
    const description = String(body.description || "").trim();
    const color = String(body.color || "blue").trim();
    const isActive = body.is_active !== undefined ? Number(body.is_active) : 1;

    await execute(
      `UPDATE subjects SET name = ?, code = ?, description = ?, color = ?, is_active = ? WHERE id = ?`,
      [name, code, description || null, color, isActive, id]
    );

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[API Subjects PATCH Error]", err);
    return NextResponse.json({ error: err.message || "Failed to update subject" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ error: "Subject id is required" }, { status: 400 });
    }

    await execute(`DELETE FROM subjects WHERE id = ?`, [id]);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("[API Subjects DELETE Error]", err);
    return NextResponse.json({ error: err.message || "Failed to delete subject" }, { status: 500 });
  }
}
