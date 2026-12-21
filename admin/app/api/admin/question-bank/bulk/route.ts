import { execute, query } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as any;
    const { questions } = body;

    if (!Array.isArray(questions) || questions.length === 0) {
      return NextResponse.json({ error: "No questions provided in bulk payload" }, { status: 400 });
    }

    let insertedCount = 0;
    const insertedIds: number[] = [];

    const CHUNK_SIZE = 50;
    for (let i = 0; i < questions.length; i += CHUNK_SIZE) {
      const chunk = questions.slice(i, i + CHUNK_SIZE).filter((q: any) => {
        if (q.question_text) return true;
        const optStr = typeof q.options_json === "string" ? q.options_json : JSON.stringify(q.options_json || {});
        return optStr.includes("group_code");
      });
      if (chunk.length === 0) continue;

      const placeholders: string[] = [];
      const params: any[] = [];

      for (const q of chunk) {
        const qType = q.question_type || "mcq";
        const isIntelligence = qType === "verbal_reasoning" || qType === "non_verbal";
        const courseId = isIntelligence ? null : (q.course_id ? Number(q.course_id) : null);
        const subjectId = isIntelligence ? null : (q.subject_id ? Number(q.subject_id) : null);
        const chapterId = isIntelligence ? null : (q.chapter_id ? Number(q.chapter_id) : null);
        const topic = q.topic || "General";
        const difficulty = q.difficulty || "medium";
        const marks = Number(q.marks) || 10;
        const optionsJson = typeof q.options_json === "string" ? q.options_json : JSON.stringify(q.options_json || {});
        const correctAnswer = typeof q.correct_answer === "string" ? q.correct_answer : JSON.stringify(q.correct_answer || "");
        const explanation = q.explanation || "";
        const explanationUr = q.explanation_ur || null;
        const questionTextUr = q.question_text_ur || null;
        const tags = q.tags || "";

        placeholders.push("(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1)");
        params.push(
          courseId,
          subjectId,
          chapterId,
          topic,
          difficulty,
          q.question_text,
          questionTextUr,
          qType,
          marks,
          optionsJson,
          correctAnswer,
          explanation,
          explanationUr,
          tags
        );
      }

      await execute(`
        INSERT INTO question_bank (
          course_id, subject_id, chapter_id, topic, difficulty, question_text, question_text_ur, question_type,
          marks, options_json, correct_answer, explanation, explanation_ur, tags, usage_count, created_by
        ) VALUES ${placeholders.join(", ")}
      `, params);

      insertedCount += chunk.length;
    }

    return NextResponse.json({
      success: true,
      count: insertedCount,
      insertedIds
    });
  } catch (err: any) {
    console.error("[API Question Bank Bulk Import Error]", err);
    return NextResponse.json({ error: err.message || "Failed to bulk import questions" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const body = (await req.json()) as any;
    const rawIds = Array.isArray(body?.ids) ? body.ids : [];
    const ids = rawIds
      .map((id: any) => Number(id))
      .filter((id: number) => Number.isInteger(id) && id > 0);

    if (ids.length === 0) {
      return NextResponse.json({ error: "No valid question IDs provided" }, { status: 400 });
    }

    let deletedCount = 0;
    const CHUNK_SIZE = 50;
    for (let i = 0; i < ids.length; i += CHUNK_SIZE) {
      const chunk = ids.slice(i, i + CHUNK_SIZE);
      const placeholders = chunk.map(() => "?").join(", ");
      const res = await execute(
        `DELETE FROM question_bank WHERE id IN (${placeholders})`,
        chunk
      );
      deletedCount += Number(res.changes || 0);
    }

    return NextResponse.json({ success: true, deletedCount });
  } catch (err: any) {
    console.error("[API Question Bank Bulk Delete Error]", err);
    return NextResponse.json({ error: err.message || "Failed to delete selected questions" }, { status: 500 });
  }
}
