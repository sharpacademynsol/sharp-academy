import { query } from "@/lib/db";
import SubjectsManager from "./SubjectsManager";

export const dynamic = "force-dynamic";

export default async function SubjectsPage() {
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

  // Load learning syllabus metadata keyed by direction_group_code (if vl_* tables exist)
  const learningMap: Record<string, any> = {};
  try {
    const vlGroups = await query<any>(`
      SELECT g.*, st.title_en AS sub_title_en, st.title_ur AS sub_title_ur
      FROM vl_direction_groups g
      LEFT JOIN vl_sub_types st ON g.sub_type_code = st.sub_type_code
    `);
    const vlExamples = await query<any>(`
      SELECT e.*, s.correct_option_key, s.explanation_en, s.explanation_ur
      FROM vl_examples e
      LEFT JOIN vl_example_solutions s ON e.example_id = s.example_id
      ORDER BY e.sort_order ASC
    `);
    const vlOptions = await query<any>(`
      SELECT * FROM vl_example_options ORDER BY sort_order ASC
    `);
    const vlRefs = await query<any>(`
      SELECT gr.direction_group_code, ra.*
      FROM vl_group_references gr
      JOIN vl_reference_assets ra ON gr.reference_id = ra.reference_id
      ORDER BY gr.sort_order ASC
    `);
    const vlTopics = await query<any>(`
      SELECT * FROM vl_teaching_topics ORDER BY sort_order ASC
    `);
    const vlCheckpoints = await query<any>(`
      SELECT * FROM vl_checkpoints
    `);

    const optsByEx = new Map<string, any[]>();
    vlOptions.forEach((o: any) => {
      if (!optsByEx.has(o.example_id)) optsByEx.set(o.example_id, []);
      optsByEx.get(o.example_id)!.push(o);
    });

    const exByGroup = new Map<string, any[]>();
    vlExamples.forEach((ex: any) => {
      if (!exByGroup.has(ex.direction_group_code)) exByGroup.set(ex.direction_group_code, []);
      exByGroup.get(ex.direction_group_code)!.push({
        ...ex,
        options: optsByEx.get(ex.example_id) || [],
      });
    });

    const refsByGroup = new Map<string, any[]>();
    vlRefs.forEach((r: any) => {
      if (!refsByGroup.has(r.direction_group_code)) refsByGroup.set(r.direction_group_code, []);
      refsByGroup.get(r.direction_group_code)!.push(r);
    });

    const topicsByGroup = new Map<string, any[]>();
    vlTopics.forEach((t: any) => {
      if (!topicsByGroup.has(t.direction_group_code)) topicsByGroup.set(t.direction_group_code, []);
      topicsByGroup.get(t.direction_group_code)!.push(t);
    });

    const cpByGroup = new Map<string, any>();
    vlCheckpoints.forEach((cp: any) => {
      cpByGroup.set(cp.direction_group_code, cp);
    });

    vlGroups.forEach((g: any) => {
      learningMap[g.direction_group_code] = {
        ...g,
        examples: exByGroup.get(g.direction_group_code) || [],
        references: refsByGroup.get(g.direction_group_code) || [],
        topics: topicsByGroup.get(g.direction_group_code) || [],
        checkpoint: cpByGroup.get(g.direction_group_code) || null,
      };
    });
  } catch {}

  const subjectCodeById = new Map<number, string>();
  (Array.isArray(subjectsRaw) ? subjectsRaw : []).forEach((s: any) => {
    subjectCodeById.set(Number(s.id), String(s.code || ""));
  });

  const chapterQtById = new Map<number, string>();
  (Array.isArray(chaptersRaw) ? chaptersRaw : []).forEach((ch: any) => {
    const sCode = subjectCodeById.get(Number(ch.subject_id));
    if (sCode === "VR") chapterQtById.set(Number(ch.id), "verbal_reasoning");
    else if (sCode === "NVR") chapterQtById.set(Number(ch.id), "non_verbal");
  });

  const topicsByChapter = new Map<number, any[]>();
  (Array.isArray(topicsRaw) ? topicsRaw : []).forEach((t: any) => {
    const cid = Number(t.chapter_id);
    const qt = chapterQtById.get(cid);
    const qCount =
      qt && t.direction_group_code
        ? groupCountMap.get(`${qt}:${t.direction_group_code}`) || 0
        : topicCountMap.get(`${cid}:${String(t.title || "").trim().toLowerCase()}`) || 0;
    if (!topicsByChapter.has(cid)) topicsByChapter.set(cid, []);
    topicsByChapter.get(cid)!.push({
      ...t,
      question_count: qCount,
    });
  });

  const chaptersBySubject = new Map<number, any[]>();
  (Array.isArray(chaptersRaw) ? chaptersRaw : []).forEach((ch: any) => {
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
  });

  const subjects = (Array.isArray(subjectsRaw) ? subjectsRaw : []).map((s: any) => {
    let qCount = subjCountMap.get(Number(s.id)) || 0;
    if (s.code === "VR") qCount += typeCountMap.get("verbal_reasoning") || 0;
    else if (s.code === "NVR") qCount += typeCountMap.get("non_verbal") || 0;
    return {
      ...s,
      question_count: qCount,
      chapters: chaptersBySubject.get(Number(s.id)) || [],
    };
  });

  return (
    <div className="w-full max-w-[1400px] mx-auto space-y-6">
      <SubjectsManager initialSubjects={subjects} learningMap={learningMap} />
    </div>
  );
}
