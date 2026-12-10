import { query } from "@/lib/db";
import { ensureSubtypesTable } from "@/app/api/admin/question-subtypes/route";
import { ensureDirectionGroupsTable } from "@/app/api/admin/question-groups/route";
import QuestionBankManager from "./QuestionBankManager";

export const dynamic = "force-dynamic";

export default async function QuestionBankPage() {
  const coursesRaw = await query("SELECT id, title, code FROM courses WHERE is_active = 1 ORDER BY title ASC");
  const courses = Array.isArray(coursesRaw) ? coursesRaw : [];

  let subjects: any[] = [];
  try {
    const subjectsRaw = await query(`
      SELECT s.*, (SELECT COUNT(*) FROM question_bank qb WHERE qb.subject_id = s.id) as question_count
      FROM subjects s
      WHERE s.is_active = 1
      ORDER BY s.name ASC
    `);
    const chaptersRaw = await query(`
      SELECT sc.*, (SELECT COUNT(*) FROM question_bank qb WHERE qb.chapter_id = sc.id) as question_count
      FROM subject_chapters sc
      ORDER BY sc.subject_id ASC, sc.chapter_number ASC, sc.sort_order ASC, sc.id ASC
    `);
    const chaptersMap = new Map<number, any[]>();
    (Array.isArray(chaptersRaw) ? chaptersRaw : []).forEach((ch: any) => {
      const sid = Number(ch.subject_id);
      if (!chaptersMap.has(sid)) chaptersMap.set(sid, []);
      chaptersMap.get(sid)!.push(ch);
    });
    subjects = (Array.isArray(subjectsRaw) ? subjectsRaw : []).map((s: any) => ({
      ...s,
      chapters: chaptersMap.get(Number(s.id)) || []
    }));
  } catch (e) {
    console.warn("[QuestionBankPage] Subjects table not available yet:", e);
  }

  const statsRaw = await query(`
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN difficulty = 'easy' THEN 1 ELSE 0 END) as easy_count,
      SUM(CASE WHEN difficulty = 'medium' THEN 1 ELSE 0 END) as medium_count,
      SUM(CASE WHEN difficulty = 'hard' THEN 1 ELSE 0 END) as hard_count,
      SUM(CASE WHEN question_type = 'mcq' THEN 1 ELSE 0 END) as mcq_count,
      SUM(CASE WHEN question_type = 'multi_select' THEN 1 ELSE 0 END) as multi_select_count,
      SUM(CASE WHEN question_type = 'true_false' THEN 1 ELSE 0 END) as true_false_count,
      SUM(CASE WHEN question_type = 'column_mapping' THEN 1 ELSE 0 END) as column_mapping_count,
      SUM(CASE WHEN question_type = 'short_answer' THEN 1 ELSE 0 END) as short_answer_count,
      SUM(CASE WHEN question_type = 'long_answer' THEN 1 ELSE 0 END) as long_answer_count,
      SUM(CASE WHEN question_type = 'non_verbal' THEN 1 ELSE 0 END) as non_verbal_count,
      SUM(CASE WHEN question_type = 'verbal_reasoning' THEN 1 ELSE 0 END) as verbal_count,
      SUM(CASE WHEN question_type = 'verbal_reasoning' THEN 1 ELSE 0 END) as verbal_reasoning_count,
      SUM(CASE WHEN question_type = 'fill_blank' THEN 1 ELSE 0 END) as blank_count,
      SUM(CASE WHEN question_type = 'fill_blank' THEN 1 ELSE 0 END) as fill_blank_count,
      SUM(CASE WHEN question_type = 'numerical' THEN 1 ELSE 0 END) as num_count,
      SUM(CASE WHEN question_type = 'numerical' THEN 1 ELSE 0 END) as numerical_count,
      SUM(CASE WHEN question_type NOT IN ('verbal_reasoning', 'non_verbal') THEN 1 ELSE 0 END) as academic_count,
      SUM(CASE WHEN question_type IN ('verbal_reasoning', 'non_verbal') THEN 1 ELSE 0 END) as intelligence_count,
      SUM(usage_count) as total_usages
    FROM question_bank
  `);
  const stats = statsRaw[0] || {
    total: 0,
    easy_count: 0,
    medium_count: 0,
    hard_count: 0,
    mcq_count: 0,
    non_verbal_count: 0,
    verbal_count: 0,
    verbal_reasoning_count: 0,
    blank_count: 0,
    fill_blank_count: 0,
    num_count: 0,
    numerical_count: 0,
    academic_count: 0,
    intelligence_count: 0,
    total_usages: 0
  };

  // By default, questions are not loaded on initial page load for instant performance
  // They are loaded on demand based on user-selected filter criteria
  const initialQuestions: any[] = [];

  // Load subtypes & direction groups with live counts on SSR so syllabus cards show real counts immediately
  let initialSubtypes: any[] = [];
  let initialDirectionGroups: any[] = [];
  try {
    await ensureSubtypesTable();
    await ensureDirectionGroupsTable();

    const [subRows, subCounts, grpRows, grpCounts] = await Promise.all([
      query<any>(`SELECT * FROM question_subtypes ORDER BY sort_order ASC, id ASC`),
      query<{ sub_type: string; count: number }>(`
        SELECT json_extract(options_json, '$.sub_type') as sub_type, COUNT(*) as count
        FROM question_bank
        WHERE options_json IS NOT NULL
        GROUP BY json_extract(options_json, '$.sub_type')
      `),
      query<any>(`SELECT * FROM question_direction_groups ORDER BY sort_order ASC, id ASC`),
      query<{ group_code: string; count: number }>(`
        SELECT json_extract(options_json, '$.group_code') as group_code, COUNT(*) as count
        FROM question_bank
        WHERE options_json IS NOT NULL
        GROUP BY json_extract(options_json, '$.group_code')
      `),
    ]);

    const subCountMap = new Map<string, number>();
    (Array.isArray(subCounts) ? subCounts : []).forEach((c) => {
      if (c.sub_type) {
        const key = String(c.sub_type).toLowerCase();
        subCountMap.set(key, (subCountMap.get(key) || 0) + (Number(c.count) || 0));
      }
    });

    const grpCountMap = new Map<string, number>();
    (Array.isArray(grpCounts) ? grpCounts : []).forEach((c) => {
      if (c.group_code) {
        const key = String(c.group_code).toLowerCase();
        grpCountMap.set(key, (grpCountMap.get(key) || 0) + (Number(c.count) || 0));
      }
    });

    initialSubtypes = (Array.isArray(subRows) ? subRows : []).map((st) => ({
      ...st,
      question_count: subCountMap.get(String(st.code).toLowerCase()) || 0,
    }));

    initialDirectionGroups = (Array.isArray(grpRows) ? grpRows : []).map((g) => ({
      ...g,
      question_count: grpCountMap.get(String(g.code).toLowerCase()) || 0,
    }));
  } catch (e) {
    console.warn("[QuestionBankPage] Failed to preload subtypes/groups:", e);
  }

  return (
    <div className="w-full space-y-4">
      <QuestionBankManager 
        courses={courses}
        subjects={subjects}
        stats={stats} 
        initialQuestions={initialQuestions}
        initialSubtypes={initialSubtypes}
        initialDirectionGroups={initialDirectionGroups}
      />
    </div>
  );
}
