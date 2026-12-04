import { query } from "@/lib/db";
import SubjectsManager from "./SubjectsManager";

export const dynamic = "force-dynamic";

export default async function SubjectsPage() {
  const subjectsRaw = await query(`
    SELECT 
      s.*,
      (SELECT COUNT(*) FROM question_bank qb WHERE qb.subject_id = s.id) as question_count,
      (SELECT COUNT(*) FROM course_subjects cs WHERE cs.subject_id = s.id) as course_count
    FROM subjects s
    ORDER BY s.name ASC
  `);

  const chaptersRaw = await query(`
    SELECT 
      sc.*,
      (SELECT COUNT(*) FROM question_bank qb WHERE qb.chapter_id = sc.id) as question_count
    FROM subject_chapters sc
    ORDER BY sc.subject_id ASC, sc.chapter_number ASC, sc.sort_order ASC, sc.id ASC
  `);

  const chaptersBySubject = new Map<number, any[]>();
  (Array.isArray(chaptersRaw) ? chaptersRaw : []).forEach((ch: any) => {
    const sid = Number(ch.subject_id);
    if (!chaptersBySubject.has(sid)) chaptersBySubject.set(sid, []);
    chaptersBySubject.get(sid)!.push(ch);
  });

  const subjects = (Array.isArray(subjectsRaw) ? subjectsRaw : []).map((s: any) => ({
    ...s,
    chapters: chaptersBySubject.get(Number(s.id)) || []
  }));

  return (
    <div className="w-full max-w-[1400px] mx-auto space-y-6">
      <SubjectsManager initialSubjects={subjects} />
    </div>
  );
}
