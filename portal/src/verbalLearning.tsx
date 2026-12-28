import type { Hono } from 'hono';
import { Layout } from './Layout';
import { getSessionStudent, getCourseAccessState } from './auth';

function safeJsonArray(raw: any): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map(String);
  try {
    const parsed = JSON.parse(String(raw));
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function normalizeOptionKey(raw: any): string {
  const s = String(raw || '').trim().toUpperCase();
  if (/^[1-5]$/.test(s)) return String.fromCharCode(64 + Number(s));
  if (/^[A-E]$/.test(s)) return s;
  return s;
}

export function registerVerbalLearningRoutes(app: Hono<any>) {
  // ============================================================================
  // 1. STUDENT PROGRESSIVE VERBAL INTELLIGENCE TRAINING PAGE
  // ============================================================================
  app.get('/portal/lms/course/:courseId/verbal/:groupCode', async (c) => {
    const courseId = Number(c.req.param('courseId'));
    const groupCode = c.req.param('groupCode');
    const db = c.env.DB;
    const student = await getSessionStudent(c);
    if (!student) return c.redirect('/portal/login?error=auth');
    const studentId = Number(student.id);

    const accessState = await getCourseAccessState(db, studentId, courseId);
    if (accessState.accessLevel === 'locked' || accessState.accessLevel === 'expired_trial' || accessState.accessLevel === 'rejected') {
      return c.redirect(`/portal/lms/course/${courseId}`);
    }

    const course: any = await db.prepare('SELECT * FROM courses WHERE id = ?').bind(courseId).first();
    if (!course) return c.text('Course not found', 404);

    const group: any = await db
      .prepare(
        `SELECT g.*, st.title_en AS sub_title_en, st.title_ur AS sub_title_ur
         FROM vl_direction_groups g
         LEFT JOIN vl_sub_types st ON g.sub_type_code = st.sub_type_code
         WHERE g.direction_group_code = ?`
      )
      .bind(groupCode)
      .first();
    if (!group) return c.text('Learning group not found', 404);

    // Fetch ordered syllabus units + progress for sidebar navigation
    const { results: units } = await db
      .prepare(
        `SELECT u.*, g.curriculum_id, g.title_en, g.title_ur, p.lesson_status, p.best_score_pct
         FROM course_intelligence_units u
         JOIN vl_direction_groups g ON u.direction_group_code = g.direction_group_code
         LEFT JOIN learner_group_progress p
           ON p.student_id = ? AND p.course_id = u.course_id AND p.direction_group_code = u.direction_group_code
         WHERE u.course_id = ?
         ORDER BY u.unit_order ASC, u.id ASC`
      )
      .bind(studentId, courseId)
      .all();

    const currentIdx = (units || []).findIndex((u: any) => u.direction_group_code === groupCode);
    if (accessState.accessLevel === 'trial') {
      let allowedTopicIds: number[] = [];
      try {
        const parsed = JSON.parse(course.trial_allowed_topics_json || '[]');
        if (Array.isArray(parsed)) allowedTopicIds = parsed.map(Number).filter(Boolean);
      } catch {}

      if (allowedTopicIds.length > 0) {
        const matchTopic: any = await db
          .prepare(`SELECT id FROM subject_topics WHERE direction_group_code = ? LIMIT 1`)
          .bind(groupCode)
          .first();
        if (!matchTopic || !allowedTopicIds.includes(Number(matchTopic.id))) {
          return c.redirect(`/portal/lms/course/${courseId}`);
        }
      } else {
        const limit = Number(course.trial_topics_limit ?? 2);
        if (currentIdx >= limit) {
          return c.redirect(`/portal/lms/course/${courseId}`);
        }
      }
    }

    const currentUnit: any =
      (units || []).find((u: any) => u.direction_group_code === groupCode) || {
        practice_question_count: 10,
        mastery_threshold_pct: 70,
        lesson_status: 'not_started',
        best_score_pct: 0,
      };

    const currentIndex = (units || []).findIndex((u: any) => u.direction_group_code === groupCode);
    const prevUnit: any = currentIndex > 0 ? units[currentIndex - 1] : null;
    const nextUnit: any = currentIndex >= 0 && currentIndex < (units || []).length - 1 ? units[currentIndex + 1] : null;

    // Fetch shared reference assets (e.g., pyramid_1_100_v1, alphabet_a_z_v1)
    const { results: refs } = await db
      .prepare(
        `SELECT ra.*
         FROM vl_group_references gr
         JOIN vl_reference_assets ra ON gr.reference_id = ra.reference_id
         WHERE gr.direction_group_code = ?
         ORDER BY gr.sort_order ASC`
      )
      .bind(groupCode)
      .all();

    // Fetch guided examples WITHOUT solutions (server-side answer security)
    const { results: examples } = await db
      .prepare(
        `SELECT e.example_id, e.example_kind, e.relationship_code, e.stimulus_en, e.stimulus_ur, e.payload_json
         FROM vl_examples e
         WHERE e.direction_group_code = ?
         ORDER BY e.sort_order ASC`
      )
      .bind(groupCode)
      .all();

    const examplesWithOptions = await Promise.all(
      (examples || []).map(async (ex: any) => {
        const { results: opts } = await db
          .prepare(
            `SELECT option_id, option_key, label_en, label_ur, value_json
             FROM vl_example_options
             WHERE example_id = ?
             ORDER BY sort_order ASC`
          )
          .bind(ex.example_id)
          .all();
        return { ...ex, options: opts || [] };
      })
    );

    // Fetch practice questions from question_bank WITHOUT correct_answer or explanation
    const drillLimit = Math.max(1, Math.min(25, Number(currentUnit.practice_question_count) || 10));
    const { results: bankRows } = await db
      .prepare(
        `SELECT id, topic, difficulty, marks, question_text, question_text_ur, options_json
         FROM question_bank
         WHERE question_type IN ('verbal_reasoning', 'non_verbal')
           AND json_extract(options_json, '$.group_code') = ?
         ORDER BY RANDOM()
         LIMIT ?`
      )
      .bind(groupCode, drillLimit)
      .all();

    const practiceQuestions = (bankRows || []).map((row: any) => {
      let parsed: any = {};
      try {
        parsed = JSON.parse(row.options_json || '{}');
      } catch {}
      const rawOpts = Array.isArray(parsed.options) ? parsed.options : [];
      const cleanOptions = rawOpts.map((o: any, oIdx: number) => ({
        option_key: String(o?.label || String.fromCharCode(65 + oIdx)).toUpperCase(),
        text: typeof o === 'string' ? o : String(o?.text ?? o?.label ?? ''),
        image_url: typeof o === 'object' && o?.image_url ? String(o.image_url) : '',
      }));
      const problemImages = Array.isArray(parsed.problem_images) ? parsed.problem_images : [];
      const targetSlot = typeof parsed.target_slot === 'number' ? parsed.target_slot : undefined;
      return {
        id: row.id,
        difficulty: row.difficulty || 'medium',
        marks: row.marks || 10,
        question_text: row.question_text || '',
        question_text_ur: row.question_text_ur || '',
        problem_images: problemImages,
        target_slot: targetSlot,
        options: cleanOptions,
      };
    });

    const rulesEn = safeJsonArray(group.rules_json_en);
    const rulesUr = safeJsonArray(group.rules_json_ur);
    const objEn = safeJsonArray(group.objectives_json_en);
    const objUr = safeJsonArray(group.objectives_json_ur);
    const pitEn = safeJsonArray(group.pitfalls_json_en);
    const pitUr = safeJsonArray(group.pitfalls_json_ur);

    const statusBadge =
      currentUnit.lesson_status === 'mastered'
        ? { label: 'Mastered', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30' }
        : currentUnit.lesson_status === 'notes_viewed' || currentUnit.lesson_status === 'examples_done'
        ? { label: 'In Progress', cls: 'bg-amber-500/20 text-amber-300 border-amber-400/30' }
        : { label: 'Not Started', cls: 'bg-slate-700 text-slate-300 border-slate-600' };

    return c.html(
      <Layout title={`${group.curriculum_id || ''} ${group.title_en} | Sharp Academy LMS`}>
        {/* Top Training Header */}
        <div class="bg-slate-900 text-white py-4 px-6 border-b border-slate-800">
          <div class="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div class="flex flex-wrap items-center gap-3">
              <a
                href={`/portal/lms/course/${courseId}`}
                class="text-xs font-bold text-slate-400 hover:text-white transition"
              >
                &larr; Back to {course.code}
              </a>
              <span class="text-slate-600">|</span>
              <span class="px-2 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-400/30 text-[11px] font-mono font-bold">
                {group.curriculum_id || group.direction_group_code}
              </span>
              <h1 class="text-sm sm:text-base font-extrabold text-white">{group.title_en}</h1>
              {group.title_ur && (
                <span dir="rtl" class="font-urdu text-lg text-teal-300">
                  ({group.title_ur})
                </span>
              )}
            </div>

            <div class="flex items-center gap-2.5 text-xs">
              <span class={`px-2.5 py-1 rounded-full border font-bold ${statusBadge.cls}`}>
                {statusBadge.label}
                {Number(currentUnit.best_score_pct || 0) > 0 ? ` (${Math.round(currentUnit.best_score_pct)}%)` : ''}
              </span>
              {prevUnit && (
                <a
                  href={`/portal/lms/course/${courseId}/verbal/${prevUnit.direction_group_code}`}
                  class="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold transition"
                >
                  &larr; Prev
                </a>
              )}
              {nextUnit && (
                <a
                  href={`/portal/lms/course/${courseId}/verbal/${nextUnit.direction_group_code}`}
                  class="px-3 py-1 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-bold transition"
                >
                  Next Unit &rarr;
                </a>
              )}
            </div>
          </div>
        </div>

        <div class="max-w-7xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Main 3-Stage Training Content */}
          <div class="lg:col-span-3 space-y-6">
            {/* STAGE 1: CONCEPT NOTES, DIRECTIONS & SHARED REFERENCE */}
            <section class="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 space-y-5">
              <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span class="text-[10px] font-black uppercase tracking-wider text-teal-700 bg-teal-50 px-2.5 py-1 rounded-md border border-teal-200">
                    Stage 1 • Concept Notes &amp; Rules
                  </span>
                  <h2 class="text-xl font-black text-slate-900 mt-2 font-heading">
                    {group.title_en}
                  </h2>
                </div>
                <button
                  type="button"
                  id="btn-mark-notes"
                  class="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition cursor-pointer"
                >
                  ✓ Mark Notes Studied
                </button>
              </div>

              {/* Directions */}
              <div class="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 space-y-2">
                <div class="text-xs font-extrabold uppercase tracking-wider text-indigo-800">Directions / ہدایات</div>
                <p class="text-sm text-indigo-950 font-medium leading-relaxed">{group.directions_en}</p>
                {group.directions_ur && (
                  <p dir="rtl" class="font-urdu text-xl text-indigo-950 leading-loose">
                    {group.directions_ur}
                  </p>
                )}
              </div>

              {/* Rules & Pitfalls */}
              {(rulesEn.length > 0 || pitEn.length > 0 || objEn.length > 0) && (
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {rulesEn.length > 0 && (
                    <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                      <h3 class="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                        Key Rules &amp; Steps
                      </h3>
                      <ul class="list-disc pl-4 space-y-1 text-xs sm:text-sm text-slate-700">
                        {rulesEn.map((r) => (
                          <li>{r}</li>
                        ))}
                      </ul>
                      {rulesUr.length > 0 && (
                        <ul dir="rtl" class="list-disc pr-4 space-y-1 font-urdu text-base text-slate-800 pt-2 border-t border-slate-200">
                          {rulesUr.map((r) => (
                            <li>{r}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {(pitEn.length > 0 || objEn.length > 0) && (
                    <div class="space-y-3">
                      {objEn.length > 0 && (
                        <div class="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-1.5">
                          <h3 class="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                            Learning Objective
                          </h3>
                          {objEn.map((o) => (
                            <p class="text-xs sm:text-sm text-emerald-950">{o}</p>
                          ))}
                          {objUr.map((o) => (
                            <p dir="rtl" class="font-urdu text-base text-emerald-900">
                              {o}
                            </p>
                          ))}
                        </div>
                      )}
                      {pitEn.length > 0 && (
                        <div class="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                          <h3 class="text-xs font-extrabold uppercase tracking-wider text-amber-800">
                            Common Pitfall to Avoid
                          </h3>
                          {pitEn.map((p) => (
                            <p class="text-xs sm:text-sm text-amber-950">{p}</p>
                          ))}
                          {pitUr.map((p) => (
                            <p dir="rtl" class="font-urdu text-base text-amber-900">
                              {p}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Shared Reference Assets (e.g., 1-100 Number Pyramid / Alphabet Chart) */}
              {(refs || []).map((ref: any) => {
                let payload: any = {};
                try {
                  payload = JSON.parse(ref.payload_json || '{}');
                } catch {}
                const rows = Array.isArray(payload.rows) ? payload.rows : [];
                return (
                  <div class="p-4 rounded-2xl bg-slate-900 text-white space-y-3">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span class="text-[10px] font-black uppercase tracking-wider text-amber-400">
                          Shared Reference Chart
                        </span>
                        <h3 class="text-sm font-bold text-white">{ref.title_en}</h3>
                      </div>
                      {ref.title_ur && (
                        <span dir="rtl" class="font-urdu text-lg text-amber-300">
                          {ref.title_ur}
                        </span>
                      )}
                    </div>
                    {rows.length > 0 ? (
                      <div dir="ltr" class="overflow-x-auto pb-2">
                        <div class="flex flex-col items-center gap-1 min-w-max mx-auto">
                          {rows.map((row: any[]) => (
                            <div class="flex items-center justify-center gap-1">
                              {row.map((cell) => (
                                <span class="w-8 h-7 rounded bg-slate-800 border border-slate-700 text-[11px] font-mono font-bold text-slate-100 flex items-center justify-center">
                                  {String(cell)}
                                </span>
                              ))}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div dir="ltr" class="overflow-x-auto text-xs font-mono text-slate-200 bg-slate-800 p-3 rounded-xl">
                        {JSON.stringify(payload)}
                      </div>
                    )}
                  </div>
                );
              })}
            </section>

            {/* STAGE 2: GUIDED WORKED EXAMPLES */}
            <section class="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 space-y-4">
              <div class="border-b border-slate-100 pb-3">
                <span class="text-[10px] font-black uppercase tracking-wider text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-md border border-indigo-200">
                  Stage 2 • Guided Worked Examples ({examplesWithOptions.length})
                </span>
                <h2 class="text-lg font-black text-slate-900 mt-2 font-heading">
                  Try the Examples Before Practicing
                </h2>
                <p class="text-xs text-slate-500">
                  Select an option and click Check Answer to reveal the step-by-step bilingual explanation.
                </p>
              </div>

              <div class="space-y-4">
                {examplesWithOptions.map((ex: any, exIdx: number) => {
                  let exPayload: any = {};
                  try { exPayload = JSON.parse(ex.payload_json || '{}'); } catch {}
                  const exImgs: string[] = Array.isArray(exPayload?.problem_images) ? exPayload.problem_images : [];
                  return (
                  <div
                    class="p-4 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-3"
                    data-example-card={ex.example_id}
                  >
                    <div class="flex items-center justify-between">
                      <span class="text-xs font-extrabold text-indigo-700">
                        Example {exIdx + 1} ({ex.example_kind === 'bank_reference' ? 'Bank Reference' : 'Guided Example'})
                      </span>
                      {group.prompt_en && (
                        <span class="text-[11px] font-semibold text-slate-500">{group.prompt_en}</span>
                      )}
                    </div>

                    <div class="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
                      <div dir="ltr" class="text-base font-bold text-slate-900 font-mono bg-white p-3 rounded-xl border border-slate-200">
                        {ex.stimulus_en || group.prompt_en}
                      </div>
                      {(ex.stimulus_ur || group.prompt_ur) && (
                        <div
                          dir={/[\u0600-\u06FF]/.test(ex.stimulus_ur || group.prompt_ur) ? 'rtl' : 'ltr'}
                          class="font-urdu text-lg text-slate-900 bg-white p-3 rounded-xl border border-slate-200"
                        >
                          {ex.stimulus_ur || group.prompt_ur}
                        </div>
                      )}
                    </div>

                    {exImgs.length > 0 && (
                      <div class="flex flex-wrap items-center gap-3">
                        {exImgs.map((imgUrl, idx) => (
                          <>
                            {typeof exPayload?.target_slot === 'number' && exPayload.target_slot === idx && (
                              <div class="w-20 h-20 rounded-xl border-2 border-dashed border-indigo-400 bg-indigo-50/70 flex items-center justify-center text-2xl font-black text-indigo-600">
                                ?
                              </div>
                            )}
                            <div class="bg-white border border-slate-200 rounded-xl p-2 max-w-xl">
                              <img src={imgUrl} alt={`Example ${exIdx + 1}`} class="max-h-64 w-auto object-contain rounded-lg" />
                            </div>
                          </>
                        ))}
                        {typeof exPayload?.target_slot === 'number' && exPayload.target_slot >= exImgs.length && (
                          <div class="w-20 h-20 rounded-xl border-2 border-dashed border-indigo-400 bg-indigo-50/70 flex items-center justify-center text-2xl font-black text-indigo-600">
                            ?
                          </div>
                        )}
                      </div>
                    )}

                    <div class={`grid gap-2 ${ex.options.some((o: any) => { try { return Boolean(JSON.parse(o.value_json || '{}')?.image_url); } catch { return false; } }) ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-1 sm:grid-cols-2'}`}>
                      {ex.options.map((opt: any) => {
                        let optVal: any = {};
                        try { optVal = JSON.parse(opt.value_json || '{}'); } catch {}
                        const optImg = optVal?.image_url || '';
                        return (
                        <label class={`flex ${optImg ? 'flex-col items-center justify-center text-center' : 'items-center'} gap-2 p-2.5 rounded-xl bg-white border border-slate-200 hover:border-indigo-300 cursor-pointer text-xs font-semibold`}>
                          <div class="flex items-center gap-2">
                            <input
                              type="radio"
                              name={`ex_${ex.example_id}`}
                              value={opt.option_key}
                              class="w-4 h-4 text-indigo-600"
                            />
                            <span dir="ltr" class="w-6 h-6 rounded-full bg-slate-100 text-slate-700 font-black flex items-center justify-center shrink-0">
                              {opt.option_key}
                            </span>
                          </div>
                          {optImg ? (
                            <img src={optImg} alt={`Option ${opt.option_key}`} class="max-h-24 w-auto object-contain rounded" />
                          ) : (
                            <span dir="ltr" class="text-slate-800">{opt.label_en}</span>
                          )}
                        </label>
                      ); })}
                    </div>

                    <div class="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        data-check-example={ex.example_id}
                        class="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition cursor-pointer"
                      >
                        Check Answer
                      </button>
                    </div>

                    <div
                      id={`ex-feedback-${ex.example_id}`}
                      class="hidden p-3 rounded-xl border text-xs space-y-1.5"
                    />
                  </div>
                ); })}
              </div>
            </section>

            {/* STAGE 3: LIVE QUESTION BANK PRACTICE DRILL */}
            <section class="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 space-y-4">
              <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span class="text-[10px] font-black uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                    Stage 3 • Question Bank Practice Drill ({practiceQuestions.length} Questions)
                  </span>
                  <h2 class="text-lg font-black text-slate-900 mt-2 font-heading">
                    Mastery Practice ({currentUnit.mastery_threshold_pct || 70}% required to master)
                  </h2>
                </div>
                <a
                  href={`/portal/lms/course/${courseId}/verbal/${groupCode}`}
                  class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
                >
                  ↻ Load New Set
                </a>
              </div>

              {practiceQuestions.length === 0 ? (
                <div class="p-8 text-center text-xs text-slate-500 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                  No practice questions in the Question Bank yet for group <code class="font-mono">{groupCode}</code>.
                </div>
              ) : (
                <div class="space-y-4" id="practice-drill-container">
                  {practiceQuestions.map((pq: any, qIdx: number) => (
                    <div
                      class="p-4 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-3"
                      data-practice-qid={String(pq.id)}
                    >
                      <div class="flex items-center justify-between text-xs">
                        <span class="font-extrabold text-slate-700">
                          Question {qIdx + 1} of {practiceQuestions.length}
                        </span>
                        <span class="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold uppercase text-slate-500">
                          {pq.difficulty}
                        </span>
                      </div>

                      {group.prompt_en && (
                        <p class="text-xs text-indigo-700 font-semibold">{group.prompt_en}</p>
                      )}

                      <div class="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
                        <div dir="ltr" class="text-sm sm:text-base font-bold text-slate-900 bg-white p-3 rounded-xl border border-slate-200">
                          {pq.question_text}
                        </div>
                        {pq.question_text_ur && (
                          <div
                            dir={/[\u0600-\u06FF]/.test(pq.question_text_ur) ? 'rtl' : 'ltr'}
                            class="font-urdu text-lg text-slate-900 bg-white p-3 rounded-xl border border-slate-200"
                          >
                            {pq.question_text_ur}
                          </div>
                        )}
                      </div>

                      {Array.isArray(pq.problem_images) && pq.problem_images.length > 0 && (
                        <div class="flex flex-wrap items-center gap-3">
                          {pq.problem_images.map((imgUrl: string, idx: number) => (
                            <>
                              {typeof pq.target_slot === 'number' && pq.target_slot === idx && (
                                <div class="w-24 h-28 rounded-xl border-2 border-dashed border-emerald-400 bg-emerald-50/70 flex items-center justify-center text-2xl font-black text-emerald-700">
                                  ?
                                </div>
                              )}
                              <div class={`bg-white border border-slate-200 rounded-xl p-2 flex items-center justify-center ${pq.problem_images.length === 1 ? 'min-w-[160px] max-w-2xl' : 'min-w-[100px] max-w-xs'}`}>
                                <img src={imgUrl} alt={`Question ${qIdx + 1} Fig ${idx + 1}`} class={`w-auto object-contain rounded-lg ${pq.problem_images.length === 1 ? 'max-h-72' : 'h-28 sm:h-36'}`} />
                              </div>
                            </>
                          ))}
                          {typeof pq.target_slot === 'number' && pq.target_slot >= pq.problem_images.length && (
                            <div class="w-24 h-28 rounded-xl border-2 border-dashed border-emerald-400 bg-emerald-50/70 flex items-center justify-center text-2xl font-black text-emerald-700">
                              ?
                            </div>
                          )}
                        </div>
                      )}

                      <div class={`grid gap-2 ${pq.options.some((o: any) => Boolean(o.image_url)) ? 'grid-cols-2 sm:grid-cols-5' : 'grid-cols-1 sm:grid-cols-2'}`}>
                        {pq.options.map((opt: any) => (
                          <label class={`flex ${opt.image_url ? 'flex-col items-center justify-center text-center' : 'items-center'} gap-2 p-2.5 rounded-xl bg-white border border-slate-200 hover:border-emerald-300 cursor-pointer text-xs font-semibold`}>
                            <div class="flex items-center gap-2">
                              <input
                                type="radio"
                                name={`pq_${pq.id}`}
                                value={opt.option_key}
                                class="w-4 h-4 text-emerald-600"
                              />
                              <span dir="ltr" class="w-6 h-6 rounded-full bg-slate-100 text-slate-700 font-black flex items-center justify-center shrink-0">
                                {opt.option_key}
                              </span>
                            </div>
                            {opt.image_url ? (
                              <img src={opt.image_url} alt={`Option ${opt.option_key}`} class="min-h-[72px] max-h-28 w-auto object-contain rounded" />
                            ) : (
                              <span dir="ltr" class="text-slate-800">{opt.text}</span>
                            )}
                          </label>
                        ))}
                      </div>

                      <div id={`pq-feedback-${pq.id}`} class="hidden p-3 rounded-xl border text-xs space-y-1" />
                    </div>
                  ))}

                  <div class="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <div id="practice-summary" class="hidden text-sm font-extrabold" />
                    <button
                      type="button"
                      id="btn-submit-practice"
                      class="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md transition cursor-pointer ml-auto"
                    >
                      Submit Practice Drill &amp; Check Mastery
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>

          {/* Right Sidebar: Ordered 22-Unit Syllabus Roadmap */}
          <aside class="space-y-4">
            <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden sticky top-6">
              <div class="p-4 bg-slate-50 border-b border-slate-200">
                <h3 class="font-bold text-slate-900 text-sm font-heading">Verbal Intelligence Roadmap</h3>
                <p class="text-[11px] text-slate-500">{(units || []).length} Progressive Training Units</p>
              </div>
              <div class="divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
                {(units || []).map((u: any) => {
                  const isCurrent = u.direction_group_code === groupCode;
                  const isMastered = u.lesson_status === 'mastered';
                  return (
                    <a
                      href={`/portal/lms/course/${courseId}/verbal/${u.direction_group_code}`}
                      class={`block p-3 text-xs transition ${
                        isCurrent
                          ? 'bg-teal-600 text-white font-bold'
                          : 'text-slate-700 hover:bg-slate-50 font-semibold'
                      }`}
                    >
                      <div class="flex items-center justify-between gap-2">
                        <span class="truncate">
                          <span class="font-mono text-[10px] opacity-80 mr-1">{u.curriculum_id || u.unit_order}</span>
                          {u.title_en}
                        </span>
                        {isMastered && (
                          <span class={`text-[10px] px-1.5 py-0.5 rounded font-black ${isCurrent ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-700'}`}>
                            ✓
                          </span>
                        )}
                      </div>
                    </a>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>

        <script
          dangerouslySetInnerHTML={{
            __html: `
            (function() {
              var courseId = ${courseId};
              var groupCode = ${JSON.stringify(groupCode)};

              var btnNotes = document.getElementById('btn-mark-notes');
              if (btnNotes) {
                btnNotes.addEventListener('click', function() {
                  fetch('/api/student/learning/progress', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ course_id: courseId, direction_group_code: groupCode, lesson_status: 'notes_viewed' })
                  }).then(function() {
                    btnNotes.textContent = '✓ Notes Completed';
                    btnNotes.classList.add('bg-emerald-600');
                  });
                });
              }

              document.querySelectorAll('[data-check-example]').forEach(function(btn) {
                btn.addEventListener('click', function() {
                  var exId = btn.getAttribute('data-check-example');
                  var checked = document.querySelector('input[name="ex_' + exId + '"]:checked');
                  if (!checked) { alert('Please select an option first.'); return; }
                  fetch('/api/student/learning/check-example', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      course_id: courseId,
                      direction_group_code: groupCode,
                      example_id: exId,
                      selected_option_key: checked.value
                    })
                  })
                  .then(function(r) { return r.json(); })
                  .then(function(res) {
                    var box = document.getElementById('ex-feedback-' + exId);
                    if (!box) return;
                    box.classList.remove('hidden', 'bg-emerald-50', 'border-emerald-300', 'bg-rose-50', 'border-rose-300');
                    if (res.is_correct) {
                      box.classList.add('bg-emerald-50', 'border-emerald-300', 'text-emerald-900');
                    } else {
                      box.classList.add('bg-rose-50', 'border-rose-300', 'text-rose-900');
                    }
                    box.innerHTML = '<div><strong>' + (res.is_correct ? '✓ Correct!' : '✗ Incorrect. Correct Option: ' + res.correct_option_key) + '</strong></div>' +
                      (res.explanation_en ? '<div>' + res.explanation_en + '</div>' : '') +
                      (res.explanation_ur ? '<div dir="rtl" class="font-urdu text-base pt-1">' + res.explanation_ur + '</div>' : '');
                  });
                });
              });

              var btnPractice = document.getElementById('btn-submit-practice');
              if (btnPractice) {
                btnPractice.addEventListener('click', function() {
                  var cards = document.querySelectorAll('[data-practice-qid]');
                  var answers = [];
                  cards.forEach(function(card) {
                    var qid = Number(card.getAttribute('data-practice-qid'));
                    var checked = card.querySelector('input[type="radio"]:checked');
                    if (checked) {
                      answers.push({ question_bank_id: qid, selected_option_key: checked.value });
                    }
                  });
                  if (answers.length === 0) { alert('Please answer at least one question before submitting.'); return; }
                  btnPractice.disabled = true;
                  btnPractice.textContent = 'Grading...';
                  fetch('/api/student/learning/submit-practice', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ course_id: courseId, direction_group_code: groupCode, answers: answers })
                  })
                  .then(function(r) { return r.json(); })
                  .then(function(data) {
                    btnPractice.disabled = false;
                    btnPractice.textContent = 'Submit Practice Drill & Check Mastery';
                    var summary = document.getElementById('practice-summary');
                    if (summary) {
                      summary.classList.remove('hidden');
                      summary.className = 'text-sm font-extrabold ' + (data.mastered ? 'text-emerald-700' : 'text-amber-700');
                      summary.textContent = 'Score: ' + data.correctCount + '/' + data.totalCount + ' (' + Math.round(data.scorePct) + '%) — ' + (data.mastered ? 'Unit Mastered!' : 'Keep practicing to reach mastery!');
                    }
                    (data.results || []).forEach(function(item) {
                      var fb = document.getElementById('pq-feedback-' + item.question_bank_id);
                      if (!fb) return;
                      fb.classList.remove('hidden', 'bg-emerald-50', 'border-emerald-300', 'bg-rose-50', 'border-rose-300');
                      fb.classList.add(item.is_correct ? 'bg-emerald-50' : 'bg-rose-50', item.is_correct ? 'border-emerald-300' : 'border-rose-300');
                      fb.innerHTML = '<div><strong>' + (item.is_correct ? '✓ Correct' : '✗ Incorrect • Correct: Option ' + item.correct_option_key) + '</strong></div>' +
                        (item.explanation ? '<div class="text-slate-700">' + item.explanation + '</div>' : '') +
                        (item.explanation_ur ? '<div dir="rtl" class="font-urdu text-base text-slate-800">' + item.explanation_ur + '</div>' : '');
                    });
                  })
                  .catch(function() {
                    btnPractice.disabled = false;
                    btnPractice.textContent = 'Submit Practice Drill & Check Mastery';
                  });
                });
              }
            })();
            `,
          }}
        />
      </Layout>
    );
  });

  // ============================================================================
  // 2. LEARNING PROGRESS & GRADING APIs (SERVER-SIDE ANSWER SECURITY)
  // ============================================================================
  app.post('/api/student/learning/progress', async (c) => {
    try {
      const body = (await c.req.json()) as any;
      const db = c.env.DB;
      const student = await getSessionStudent(c);
      if (!student) return c.json({ error: 'Unauthorized' }, 401);
      const studentId = Number(student.id);
      const courseId = Number(body.course_id);
      const groupCode = String(body.direction_group_code || '');
      const status = String(body.lesson_status || 'notes_viewed');

      await db
        .prepare(
          `INSERT INTO learner_group_progress (student_id, course_id, direction_group_code, lesson_status, last_attempt_at)
           VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
           ON CONFLICT(student_id, course_id, direction_group_code) DO UPDATE SET
             lesson_status = CASE WHEN learner_group_progress.lesson_status = 'mastered' THEN 'mastered' ELSE excluded.lesson_status END,
             last_attempt_at = CURRENT_TIMESTAMP`
        )
        .bind(studentId, courseId, groupCode, status)
        .run();

      return c.json({ success: true });
    } catch (err: any) {
      return c.json({ error: err?.message || 'Failed to update progress' }, 500);
    }
  });

  app.post('/api/student/learning/check-example', async (c) => {
    try {
      const body = (await c.req.json()) as any;
      const db = c.env.DB;
      const student = await getSessionStudent(c);
      if (!student) return c.json({ error: 'Unauthorized' }, 401);
      const studentId = Number(student.id);
      const courseId = Number(body.course_id);
      const groupCode = String(body.direction_group_code || '');
      const exampleId = String(body.example_id || '');
      const selectedKey = normalizeOptionKey(body.selected_option_key);

      const sol: any = await db
        .prepare('SELECT * FROM vl_example_solutions WHERE example_id = ?')
        .bind(exampleId)
        .first();
      if (!sol) return c.json({ error: 'Solution not found' }, 404);

      const correctKey = normalizeOptionKey(sol.correct_option_key);
      const isCorrect = selectedKey === correctKey ? 1 : 0;

      await db
        .prepare(
          `INSERT INTO learner_practice_attempts (
            student_id, course_id, direction_group_code, example_id, selected_option_key, is_correct, mode
          ) VALUES (?, ?, ?, ?, ?, ?, 'guided_example')`
        )
        .bind(studentId, courseId, groupCode, exampleId, selectedKey, isCorrect)
        .run();

      return c.json({
        success: true,
        is_correct: Boolean(isCorrect),
        correct_option_key: correctKey,
        explanation_en: sol.explanation_en || '',
        explanation_ur: sol.explanation_ur || '',
      });
    } catch (err: any) {
      return c.json({ error: err?.message || 'Failed to check example' }, 500);
    }
  });

  app.post('/api/student/learning/submit-practice', async (c) => {
    try {
      const body = (await c.req.json()) as any;
      const db = c.env.DB;
      const student = await getSessionStudent(c);
      if (!student) return c.json({ error: 'Unauthorized' }, 401);
      const studentId = Number(student.id);
      const courseId = Number(body.course_id);
      const groupCode = String(body.direction_group_code || '');
      const answers = Array.isArray(body.answers) ? body.answers : [];

      const unit: any = await db
        .prepare(
          'SELECT mastery_threshold_pct FROM course_intelligence_units WHERE course_id = ? AND direction_group_code = ?'
        )
        .bind(courseId, groupCode)
        .first();
      const threshold = Number(unit?.mastery_threshold_pct || 70);

      let correctCount = 0;
      const results: any[] = [];

      for (const ans of answers) {
        const qid = Number(ans.question_bank_id);
        const selectedKey = normalizeOptionKey(ans.selected_option_key);
        const row: any = await db
          .prepare('SELECT id, correct_answer, explanation, explanation_ur FROM question_bank WHERE id = ?')
          .bind(qid)
          .first();
        if (!row) continue;

        const correctKey = normalizeOptionKey(row.correct_answer);
        const isCorrect = selectedKey === correctKey ? 1 : 0;
        if (isCorrect) correctCount++;

        await db
          .prepare(
            `INSERT INTO learner_practice_attempts (
              student_id, course_id, direction_group_code, question_bank_id, selected_option_key, is_correct, mode
            ) VALUES (?, ?, ?, ?, ?, ?, 'practice')`
          )
          .bind(studentId, courseId, groupCode, qid, selectedKey, isCorrect)
          .run();

        results.push({
          question_bank_id: qid,
          is_correct: Boolean(isCorrect),
          correct_option_key: correctKey,
          explanation: row.explanation || '',
          explanation_ur: row.explanation_ur || '',
        });
      }

      const totalCount = results.length;
      const scorePct = totalCount > 0 ? (correctCount / totalCount) * 100 : 0;
      const mastered = scorePct >= threshold;

      await db
        .prepare(
          `INSERT INTO learner_group_progress (
            student_id, course_id, direction_group_code, lesson_status, attempted_count, correct_count, best_score_pct, last_attempt_at, completed_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CASE WHEN ? THEN CURRENT_TIMESTAMP ELSE NULL END)
          ON CONFLICT(student_id, course_id, direction_group_code) DO UPDATE SET
            lesson_status = CASE
              WHEN learner_group_progress.lesson_status = 'mastered' OR excluded.lesson_status = 'mastered' THEN 'mastered'
              ELSE 'examples_done'
            END,
            attempted_count = learner_group_progress.attempted_count + excluded.attempted_count,
            correct_count = learner_group_progress.correct_count + excluded.correct_count,
            best_score_pct = MAX(learner_group_progress.best_score_pct, excluded.best_score_pct),
            last_attempt_at = CURRENT_TIMESTAMP,
            completed_at = COALESCE(learner_group_progress.completed_at, excluded.completed_at)`
        )
        .bind(
          studentId,
          courseId,
          groupCode,
          mastered ? 'mastered' : 'examples_done',
          totalCount,
          correctCount,
          scorePct,
          mastered ? 1 : 0
        )
        .run();

      return c.json({
        success: true,
        correctCount,
        totalCount,
        scorePct,
        mastered,
        results,
      });
    } catch (err: any) {
      return c.json({ error: err?.message || 'Failed to submit practice drill' }, 500);
    }
  });
}
