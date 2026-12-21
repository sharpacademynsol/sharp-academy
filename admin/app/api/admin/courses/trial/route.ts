import { execute, query } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const courseId = Number(searchParams.get("course_id"));
    if (!courseId) {
      return NextResponse.json({ error: "course_id is required" }, { status: 400 });
    }

    const courses = await query<any>(
      `SELECT id, title, code, trial_enabled, trial_days, trial_lessons_limit, trial_chapters_limit, trial_topics_limit, trial_allowed_topics_json
       FROM courses WHERE id = ? LIMIT 1`,
      [courseId]
    );
    if (!courses[0]) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }

    const subjects = await query<any>(
      `SELECT s.id, s.code, s.name
       FROM course_subjects cs
       JOIN subjects s ON cs.subject_id = s.id
       WHERE cs.course_id = ? AND s.is_active = 1
       ORDER BY cs.sort_order ASC, s.name ASC`,
      [courseId]
    );

    const chapters = await query<any>(
      `SELECT sc.id, sc.subject_id, sc.chapter_number, sc.title
       FROM subject_chapters sc
       JOIN course_subjects cs ON sc.subject_id = cs.subject_id
       WHERE cs.course_id = ?
       ORDER BY sc.chapter_number ASC, sc.sort_order ASC`,
      [courseId]
    );

    let topics: any[] = [];
    try {
      topics = await query<any>(
        `SELECT st.id, st.chapter_id, st.topic_number, st.title, st.direction_group_code
         FROM subject_topics st
         JOIN subject_chapters sc ON st.chapter_id = sc.id
         JOIN course_subjects cs ON sc.subject_id = cs.subject_id
         WHERE cs.course_id = ?
         ORDER BY st.topic_number ASC, st.sort_order ASC`,
        [courseId]
      );
    } catch {}

    const tpByCh = new Map<number, any[]>();
    topics.forEach((t) => {
      const cid = Number(t.chapter_id);
      if (!tpByCh.has(cid)) tpByCh.set(cid, []);
      tpByCh.get(cid)!.push(t);
    });

    const chBySubj = new Map<number, any[]>();
    chapters.forEach((c) => {
      const sid = Number(c.subject_id);
      if (!chBySubj.has(sid)) chBySubj.set(sid, []);
      chBySubj.get(sid)!.push({ ...c, topics: tpByCh.get(Number(c.id)) || [] });
    });

    const hierarchy = subjects.map((s) => ({
      ...s,
      chapters: chBySubj.get(Number(s.id)) || [],
    }));

    return NextResponse.json({
      success: true,
      course: courses[0],
      hierarchy,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to load trial config" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as any;
    const courseId = Number(body.course_id);
    if (!courseId) {
      return NextResponse.json({ error: "course_id is required" }, { status: 400 });
    }

    const trialEnabled = body.trial_enabled ? 1 : 0;
    const trialDays = Math.max(1, Number(body.trial_days || 7));
    const trialLessonsLimit = Math.max(0, Number(body.trial_lessons_limit ?? 1));
    const trialChaptersLimit = Math.max(0, Number(body.trial_chapters_limit ?? 1));
    const trialTopicsLimit = Math.max(0, Number(body.trial_topics_limit ?? 2));
    const allowedTopics = Array.isArray(body.trial_allowed_topic_ids)
      ? body.trial_allowed_topic_ids.map(Number).filter(Boolean)
      : [];

    await execute(
      `UPDATE courses
       SET trial_enabled = ?, trial_days = ?, trial_lessons_limit = ?,
           trial_chapters_limit = ?, trial_topics_limit = ?, trial_allowed_topics_json = ?
       WHERE id = ?`,
      [
        trialEnabled,
        trialDays,
        trialLessonsLimit,
        trialChaptersLimit,
        trialTopicsLimit,
        allowedTopics.length > 0 ? JSON.stringify(allowedTopics) : null,
        courseId,
      ]
    );

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to save trial config" }, { status: 500 });
  }
}
