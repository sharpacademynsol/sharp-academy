import { execute, query } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const bankMode = searchParams.get("bank_mode"); // 'academic' | 'intelligence' | null
    const subjectId = searchParams.get("subject_id");
    const chapterId = searchParams.get("chapter_id");
    const courseId = searchParams.get("course_id");
    const qType = searchParams.get("type");
    const subType = searchParams.get("sub_type");
    const groupCode = searchParams.get("group_code");
    const difficulty = searchParams.get("difficulty");
    const search = searchParams.get("search");
    const limitParam = searchParams.get("limit");
    const limit = limitParam === "all" ? 100000 : Math.min(Number(limitParam) || 100, 100000);
    const offset = Number(searchParams.get("offset")) || 0;

    const conditions: string[] = [];
    const params: any[] = [];
    const typeCountConditions: string[] = [];
    const typeCountParams: any[] = [];

    const addCondition = (clause: string, ...vals: any[]) => {
      conditions.push(clause);
      params.push(...vals);
      typeCountConditions.push(clause);
      typeCountParams.push(...vals);
    };

    if (bankMode === "academic") {
      addCondition("qb.question_type NOT IN ('verbal_reasoning', 'non_verbal')");
    } else if (bankMode === "intelligence") {
      addCondition("qb.question_type IN ('verbal_reasoning', 'non_verbal')");
    }

    if (subjectId && subjectId !== "all") {
      addCondition("qb.subject_id = ?", Number(subjectId));
    }

    if (chapterId && chapterId !== "all") {
      addCondition("qb.chapter_id = ?", Number(chapterId));
    }

    if (courseId && courseId !== "all") {
      if (courseId === "none") {
        addCondition("qb.course_id IS NULL");
      } else {
        addCondition("qb.course_id = ?", Number(courseId));
      }
    }

    if (qType && qType !== "all") {
      conditions.push("qb.question_type = ?");
      params.push(qType);
    }

    if (subType && subType !== "all") {
      addCondition("(qb.options_json LIKE ? OR qb.options_json LIKE ?)", `%"sub_type":"${subType}"%`, `%"sub_type": "${subType}"%`);
    }

    if (groupCode && groupCode !== "all") {
      addCondition("json_extract(qb.options_json, '$.group_code') = ?", groupCode);
    }

    if (difficulty && difficulty !== "all") {
      addCondition("qb.difficulty = ?", difficulty);
    }

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      addCondition("(qb.question_text LIKE ? OR qb.topic LIKE ? OR qb.tags LIKE ?)", term, term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
    const typeCountWhereClause = typeCountConditions.length > 0 ? `WHERE ${typeCountConditions.join(" AND ")}` : "";

    const countRows = await query<{ total: number }>(`
      SELECT COUNT(*) as total 
      FROM question_bank qb
      ${whereClause}
    `, params);
    const total = countRows[0]?.total || 0;

    const typeCountRows = await query<{ question_type: string; cnt: number }>(`
      SELECT qb.question_type, COUNT(*) as cnt
      FROM question_bank qb
      ${typeCountWhereClause}
      GROUP BY qb.question_type
    `, typeCountParams);
    const typeCounts: Record<string, number> = {};
    for (const row of typeCountRows) {
      typeCounts[row.question_type] = Number(row.cnt) || 0;
    }

    const questions = await query(`
      SELECT 
        qb.*,
        c.title as course_title,
        c.code as course_code,
        s.name as subject_name,
        s.code as subject_code,
        sc.title as chapter_title,
        sc.chapter_number as chapter_number
      FROM question_bank qb
      LEFT JOIN courses c ON qb.course_id = c.id
      LEFT JOIN subjects s ON qb.subject_id = s.id
      LEFT JOIN subject_chapters sc ON qb.chapter_id = sc.id
      ${whereClause}
      ORDER BY qb.id DESC
      LIMIT ? OFFSET ?
    `, [...params, limit, offset]);

    return NextResponse.json({
      success: true,
      total,
      limit,
      offset,
      typeCounts,
      questions
    });
  } catch (err: any) {
    console.error("[API Question Bank GET Error]", err);
    return NextResponse.json({ error: err.message || "Failed to fetch question bank" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as any;
    const {
      course_id,
      subject_id,
      chapter_id,
      topic,
      difficulty,
      question_text,
      question_text_ur,
      question_type,
      marks,
      options_json,
      correct_answer,
      explanation,
      explanation_ur,
      tags
    } = body;

    const parsedOpts = typeof options_json === "string"
      ? (() => { try { return JSON.parse(options_json); } catch { return {}; } })()
      : (options_json || {});

    if (!question_type || (!question_text && !parsedOpts?.group_code)) {
      return NextResponse.json({ error: "question_type and question_text (or a stemless direction group) are required" }, { status: 400 });
    }

    const isIntelligence = question_type === "verbal_reasoning" || question_type === "non_verbal";
    const resolvedCourseId = isIntelligence ? null : (course_id ? Number(course_id) : null);
    const resolvedSubjectId = isIntelligence ? null : (subject_id ? Number(subject_id) : null);
    const resolvedChapterId = isIntelligence ? null : (chapter_id ? Number(chapter_id) : null);

    const optionsStr = typeof options_json === "string" ? options_json : JSON.stringify(options_json || {});
    const correctStr = typeof correct_answer === "string" ? correct_answer : JSON.stringify(correct_answer || "");

    const res = await execute(`
      INSERT INTO question_bank (
        course_id, subject_id, chapter_id, topic, difficulty, question_text, question_text_ur, question_type,
        marks, options_json, correct_answer, explanation, explanation_ur, tags, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `, [
      resolvedCourseId,
      resolvedSubjectId,
      resolvedChapterId,
      topic || "General",
      difficulty || "medium",
      question_text || "",
      question_text_ur || null,
      question_type,
      Number(marks) || 10,
      optionsStr,
      correctStr,
      explanation || "",
      explanation_ur || null,
      tags || ""
    ]);

    let id = res.lastInsertRowid;
    if (!id) {
      const latest = await query<{ id: number }>("SELECT id FROM question_bank ORDER BY id DESC LIMIT 1");
      id = latest[0]?.id;
    }

    return NextResponse.json({ success: true, id });
  } catch (err: any) {
    console.error("[API Question Bank POST Error]", err);
    return NextResponse.json({ error: err.message || "Failed to create question in bank" }, { status: 500 });
  }
}
