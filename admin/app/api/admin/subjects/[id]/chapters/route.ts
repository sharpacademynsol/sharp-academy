import { execute, query } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const subjectId = Number(id);
    if (!subjectId) {
      return NextResponse.json({ error: "Invalid subject id" }, { status: 400 });
    }

    const chapters = await query(
      `SELECT sc.*, (SELECT COUNT(*) FROM question_bank qb WHERE qb.chapter_id = sc.id) as question_count
       FROM subject_chapters sc
       WHERE sc.subject_id = ?
       ORDER BY sc.chapter_number ASC, sc.sort_order ASC, sc.id ASC`,
      [subjectId]
    );

    return NextResponse.json({ success: true, chapters });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to load chapters" }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const subjectId = Number(id);
    const body = (await req.json()) as any;
    const title = String(body.title || "").trim();
    const chapterNumber = Number(body.chapter_number) || 1;
    const summary = String(body.summary || "").trim();

    if (!subjectId || !title) {
      return NextResponse.json({ error: "Subject id and chapter title are required" }, { status: 400 });
    }

    const res = await execute(
      `INSERT INTO subject_chapters (subject_id, chapter_number, title, summary, sort_order)
       VALUES (?, ?, ?, ?, ?)`,
      [subjectId, chapterNumber, title, summary || null, chapterNumber]
    );

    return NextResponse.json({ success: true, id: res.lastInsertRowid });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to create chapter" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const subjectId = Number(id);
    const body = (await req.json()) as any;
    const chapterId = Number(body.chapter_id);
    const title = String(body.title || "").trim();
    const chapterNumber = Number(body.chapter_number) || 1;
    const summary = String(body.summary || "").trim();

    if (!subjectId || !chapterId || !title) {
      return NextResponse.json({ error: "subjectId, chapter_id, and title are required" }, { status: 400 });
    }

    await execute(
      `UPDATE subject_chapters SET chapter_number = ?, title = ?, summary = ?, sort_order = ?
       WHERE id = ? AND subject_id = ?`,
      [chapterNumber, title, summary || null, chapterNumber, chapterId, subjectId]
    );

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to update chapter" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const subjectId = Number(id);
    const { searchParams } = new URL(req.url);
    const chapterId = Number(searchParams.get("chapter_id"));

    if (!subjectId || !chapterId) {
      return NextResponse.json({ error: "subjectId and chapter_id are required" }, { status: 400 });
    }

    await execute(`DELETE FROM subject_chapters WHERE id = ? AND subject_id = ?`, [chapterId, subjectId]);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to delete chapter" }, { status: 500 });
  }
}
