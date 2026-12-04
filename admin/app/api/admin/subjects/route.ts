import { execute, query } from "@/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  try {
    const subjects = await query(`
      SELECT 
        s.*,
        (SELECT COUNT(*) FROM question_bank qb WHERE qb.subject_id = s.id) as question_count,
        (SELECT COUNT(*) FROM course_subjects cs WHERE cs.subject_id = s.id) as course_count
      FROM subjects s
      ORDER BY s.name ASC
    `);

    const chapters = await query(`
      SELECT 
        sc.*,
        (SELECT COUNT(*) FROM question_bank qb WHERE qb.chapter_id = sc.id) as question_count
      FROM subject_chapters sc
      ORDER BY sc.subject_id ASC, sc.chapter_number ASC, sc.sort_order ASC, sc.id ASC
    `);

    const chaptersBySubject = new Map<number, any[]>();
    for (const ch of chapters) {
      const sid = Number(ch.subject_id);
      if (!chaptersBySubject.has(sid)) chaptersBySubject.set(sid, []);
      chaptersBySubject.get(sid)!.push(ch);
    }

    const enriched = subjects.map((s: any) => ({
      ...s,
      chapters: chaptersBySubject.get(Number(s.id)) || []
    }));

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
