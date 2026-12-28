import { query, execute } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { PlusCircle, Trash2, CheckCircle2, XCircle, BookOpen } from "lucide-react";
import Link from "next/link";
import CourseTrialButton from "./CourseTrialButton";
import SubjectMultiSelect from "./SubjectMultiSelect";

export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const courses = await query(`
    SELECT c.*, cat.name as category_name,
      (SELECT COUNT(*) FROM course_modules WHERE course_id = c.id) as modules_count,
      (SELECT COUNT(*) FROM batches WHERE course_id = c.id) as batches_count,
      (SELECT COUNT(*) FROM registrations r JOIN batches b ON r.batch_id = b.id WHERE b.course_id = c.id) as total_enrolled
    FROM courses c
    JOIN course_categories cat ON c.category_id = cat.id
    ORDER BY c.id ASC
  `);

  const categories = await query("SELECT id, name FROM course_categories");
  const allSubjects = await query(`
    SELECT s.id, s.name, s.code,
      (SELECT COUNT(*) FROM subject_chapters sc WHERE sc.subject_id = s.id) as chapter_count,
      (SELECT COUNT(*) FROM subject_topics st JOIN subject_chapters sc ON st.chapter_id = sc.id WHERE sc.subject_id = s.id) as topic_count
    FROM subjects s
    WHERE s.is_active = 1
    ORDER BY s.name ASC
  `);
  const courseSubjectsRaw = await query(`
    SELECT cs.course_id, s.id as subject_id, s.name, s.code,
      (SELECT COUNT(*) FROM subject_chapters sc WHERE sc.subject_id = s.id) as chapter_count,
      (SELECT COUNT(*) FROM subject_topics st JOIN subject_chapters sc ON st.chapter_id = sc.id WHERE sc.subject_id = s.id) as topic_count
    FROM course_subjects cs
    JOIN subjects s ON cs.subject_id = s.id
    ORDER BY cs.sort_order ASC, s.name ASC
  `);

  const subjectsByCourse = new Map<number, Array<{ id: number; name: string; code: string; chapter_count: number; topic_count: number }>>();
  (Array.isArray(courseSubjectsRaw) ? courseSubjectsRaw : []).forEach((row: any) => {
    const cid = Number(row.course_id);
    if (!subjectsByCourse.has(cid)) subjectsByCourse.set(cid, []);
    subjectsByCourse.get(cid)!.push({
      id: Number(row.subject_id),
      name: row.name,
      code: row.code,
      chapter_count: Number(row.chapter_count || 0),
      topic_count: Number(row.topic_count || 0),
    });
  });

  // Server Action: Add Course
  async function addCourse(formData: FormData) {
    "use server";
    const title = formData.get("title");
    const code = formData.get("code");
    const slug = String(code).toLowerCase().replace(/[^a-z0-9]/g, '-');
    const categoryId = formData.get("category_id") || 1;
    const fee = formData.get("fee") || 25000;
    const duration = formData.get("duration") || 12;
    const level = formData.get("level") || "Beginner";
    const summary = formData.get("summary") || "Professional program curriculum.";
    const subjectIds = formData.getAll("subject_ids").map((v) => Number(v)).filter(Boolean);

    const selectedSubjs = subjectIds.length > 0
      ? await query<{ id: number; code: string }>(`SELECT id, code FROM subjects WHERE id IN (${subjectIds.map(() => '?').join(',')})`, subjectIds)
      : [];
    const includesVerbal = selectedSubjs.some((s) => s.code === "VR") ? 1 : 0;
    const includesNonVerbal = selectedSubjs.some((s) => s.code === "NVR") ? 1 : 0;

    if (title && code) {
      const res = await execute(`
        INSERT INTO courses (category_id, title, slug, code, summary, regular_fee_pkr, duration_weeks, level, includes_verbal, includes_non_verbal, is_active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      `, [categoryId, title, slug, code, summary, fee, duration, level, includesVerbal, includesNonVerbal]);

      let newCourseId = res.lastInsertRowid;
      if (!newCourseId) {
        const latest = await query<{ id: number }>("SELECT id FROM courses WHERE code = ? LIMIT 1", [code]);
        newCourseId = latest[0]?.id;
      }

      if (newCourseId && subjectIds.length > 0) {
        for (let i = 0; i < subjectIds.length; i++) {
          await execute(
            `INSERT OR IGNORE INTO course_subjects (course_id, subject_id, is_compulsory, sort_order) VALUES (?, ?, 1, ?)`,
            [newCourseId, subjectIds[i], i + 1]
          );
        }
      }

      if (newCourseId && includesVerbal === 1) {
        const vlGroups = await query<{ direction_group_code: string; sub_type_code: string; sort_order: number }>(
          `SELECT direction_group_code, sub_type_code, sort_order FROM vl_direction_groups ORDER BY sort_order ASC`
        );
        for (let i = 0; i < vlGroups.length; i++) {
          await execute(
            `INSERT OR IGNORE INTO course_intelligence_units (course_id, sub_type_code, direction_group_code, unit_order, practice_question_count, mastery_threshold_pct, is_required) VALUES (?, ?, ?, ?, 10, 70, 1)`,
            [newCourseId, vlGroups[i].sub_type_code, vlGroups[i].direction_group_code, vlGroups[i].sort_order || i + 1]
          );
        }
      }
    }
    revalidatePath("/admin/courses");
    revalidatePath("/admin/dashboard");
  }

  // Server Action: Assign Subject to Existing Course
  async function assignSubjectToCourse(formData: FormData) {
    "use server";
    const courseId = Number(formData.get("course_id"));
    const subjectId = Number(formData.get("subject_id"));
    if (courseId && subjectId) {
      await execute(
        `INSERT OR IGNORE INTO course_subjects (course_id, subject_id, is_compulsory, sort_order) VALUES (?, ?, 1, 1)`,
        [courseId, subjectId]
      );
      const subj = await query<{ code: string }>(`SELECT code FROM subjects WHERE id = ? LIMIT 1`, [subjectId]);
      if (subj[0]?.code === "VR") {
        await execute(`UPDATE courses SET includes_verbal = 1 WHERE id = ?`, [courseId]);
        const vlGroups = await query<{ direction_group_code: string; sub_type_code: string; sort_order: number }>(
          `SELECT direction_group_code, sub_type_code, sort_order FROM vl_direction_groups ORDER BY sort_order ASC`
        );
        for (let i = 0; i < vlGroups.length; i++) {
          await execute(
            `INSERT OR IGNORE INTO course_intelligence_units (course_id, sub_type_code, direction_group_code, unit_order, practice_question_count, mastery_threshold_pct, is_required) VALUES (?, ?, ?, ?, 10, 70, 1)`,
            [courseId, vlGroups[i].sub_type_code, vlGroups[i].direction_group_code, vlGroups[i].sort_order || i + 1]
          );
        }
      } else if (subj[0]?.code === "NVR") {
        await execute(`UPDATE courses SET includes_non_verbal = 1 WHERE id = ?`, [courseId]);
      }
    }
    revalidatePath("/admin/courses");
  }

  // Server Action: Remove Subject from Course
  async function removeSubjectFromCourse(formData: FormData) {
    "use server";
    const courseId = Number(formData.get("course_id"));
    const subjectId = Number(formData.get("subject_id"));
    if (courseId && subjectId) {
      await execute(`DELETE FROM course_subjects WHERE course_id = ? AND subject_id = ?`, [courseId, subjectId]);
      const subj = await query<{ code: string }>(`SELECT code FROM subjects WHERE id = ? LIMIT 1`, [subjectId]);
      if (subj[0]?.code === "VR") {
        await execute(`UPDATE courses SET includes_verbal = 0 WHERE id = ?`, [courseId]);
      } else if (subj[0]?.code === "NVR") {
        await execute(`UPDATE courses SET includes_non_verbal = 0 WHERE id = ?`, [courseId]);
      }
    }
    revalidatePath("/admin/courses");
  }

  // Server Action: Update Course Tuition Fee
  async function updateCourseFee(formData: FormData) {
    "use server";
    const id = Number(formData.get("id"));
    const fee = Math.max(0, Number(formData.get("regular_fee_pkr") || 0));
    if (id) {
      await execute("UPDATE courses SET regular_fee_pkr = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [fee, id]);
    }
    revalidatePath("/admin/courses");
  }

  // Server Action: Toggle Course Active Status
  async function toggleStatus(formData: FormData) {
    "use server";
    const id = formData.get("id");
    const current = formData.get("current_status");
    const nextStatus = current === "1" ? 0 : 1;
    if (id) {
      await execute("UPDATE courses SET is_active = ? WHERE id = ?", [nextStatus, id]);
    }
    revalidatePath("/admin/courses");
  }

  // Server Action: Delete Course
  async function deleteCourse(formData: FormData) {
    "use server";
    const id = formData.get("id");
    if (id) {
      await execute("DELETE FROM courses WHERE id = ?", [id]);
    }
    revalidatePath("/admin/courses");
    revalidatePath("/admin/dashboard");
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-slate-900 font-heading">Course Curriculum & Programs</h1>
          <p className="text-sm text-slate-500 mt-1">Manage academic courses, module chapters, tuition fees, and syllabi.</p>
        </div>
        <a href="http://localhost:8787/courses" target="_blank" rel="noreferrer" className="text-xs font-bold text-blue-600 bg-blue-50 px-3.5 py-2 rounded-xl hover:bg-blue-100 transition">
          View on Portal &rarr;
        </a>
      </div>

      {/* Add Course Form */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
        <h2 className="text-sm font-bold text-slate-900 font-heading flex items-center gap-2">
          <PlusCircle className="w-4 h-4 text-blue-600" />
          <span>Add New Academic Program</span>
        </h2>
        <form action={addCourse} className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input type="text" name="title" required placeholder="Course Title *" className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs md:col-span-2" />
          <input type="text" name="code" required placeholder="Course Code (e.g. AI-101) *" className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono" />
          <select name="category_id" className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white">
            {categories.map((cat: any) => (
              <option key={cat.id} value={cat.id}>{cat.name}</option>
            ))}
          </select>
          <input type="number" name="fee" defaultValue="30000" placeholder="Fee PKR" className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono" />
          <input type="number" name="duration" defaultValue="12" placeholder="Duration Weeks" className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs" />
          <select name="level" className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white">
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
          <SubjectMultiSelect subjects={allSubjects} />
          <input type="text" name="summary" placeholder="Summary sentence" className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs md:col-span-4" />

          <div className="md:col-span-4 flex justify-end">
            <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl transition shadow-sm">
              Save & Publish Course
            </button>
          </div>
        </form>
      </div>

      {/* Courses Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase font-bold tracking-wider">
              <th className="p-4">Code</th>
              <th className="p-4">Course Program</th>
              <th className="p-4">Category</th>
              <th className="p-4">Tuition Fee</th>
              <th className="p-4">Modules / Batches</th>
              <th className="p-4">Enrolled</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {courses.map((c: any) => (
              <tr key={c.id} className="hover:bg-slate-50/50">
                <td className="p-4 font-mono font-bold text-blue-600">{c.code}</td>
                <td className="p-4">
                  <strong className="text-slate-900 block text-sm">{c.title}</strong>
                  <span className="text-slate-400 text-[11px]">{c.duration_weeks} Weeks • {c.level || 'All Levels'}</span>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <CourseTrialButton
                      courseId={Number(c.id)}
                      courseCode={c.code}
                      courseTitle={c.title}
                      trialEnabled={Number(c.trial_enabled ?? 1)}
                      trialDays={Number(c.trial_days ?? 7)}
                      trialLessonsLimit={Number(c.trial_lessons_limit ?? 1)}
                      trialChaptersLimit={Number(c.trial_chapters_limit ?? 1)}
                      trialTopicsLimit={Number(c.trial_topics_limit ?? 2)}
                    />
                    <Link
                      href={`/admin/courses/${c.id}/syllabus`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white border border-indigo-200 text-[11px] font-bold transition mt-1"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Manage Syllabus &amp; Lessons</span>
                    </Link>
                  </div>
                  {/* Assigned Subjects (Symmetrical Hierarchy Chips) */}
                  <div className="flex flex-wrap items-center gap-1 mt-1.5">
                    {(subjectsByCourse.get(Number(c.id)) || []).map((subj) => (
                      <form key={subj.id} action={removeSubjectFromCourse} className="inline">
                        <input type="hidden" name="course_id" value={c.id} />
                        <input type="hidden" name="subject_id" value={subj.id} />
                        <button
                          type="submit"
                          title={`Click to remove ${subj.name} from ${c.code}`}
                          className="px-2 py-0.5 rounded-md bg-blue-50 hover:bg-rose-50 text-blue-700 hover:text-rose-700 border border-blue-200 text-[10px] font-bold transition cursor-pointer"
                        >
                          {subj.code}: {subj.name} ({subj.chapter_count} {subj.topic_count > 0 ? `Ch • ${subj.topic_count} Topics` : "Units"}) ×
                        </button>
                      </form>
                    ))}
                    <form action={assignSubjectToCourse} className="inline-flex items-center gap-1 ml-1">
                      <input type="hidden" name="course_id" value={c.id} />
                      <select name="subject_id" className="px-1.5 py-0.5 rounded border border-slate-200 bg-white text-[10px] font-semibold text-slate-600">
                        <option value="">+ Subject</option>
                        {allSubjects
                          .filter((s: any) => !(subjectsByCourse.get(Number(c.id)) || []).some((cs) => cs.id === Number(s.id)))
                          .map((s: any) => (
                            <option key={s.id} value={s.id}>
                              {s.code} - {s.name} ({Number(s.chapter_count || 0)} {Number(s.topic_count || 0) > 0 ? `Ch / ${s.topic_count} Topics` : "Units"})
                            </option>
                          ))}
                      </select>
                      <button type="submit" className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-blue-600 hover:text-white text-[10px] font-bold text-slate-600 transition cursor-pointer">
                        Add
                      </button>
                    </form>
                  </div>
                </td>
                <td className="p-4 text-slate-600 font-medium">{c.category_name}</td>
                <td className="p-4">
                  <form action={updateCourseFee} className="inline-flex items-center gap-1.5">
                    <input type="hidden" name="id" value={c.id} />
                    <span className="text-slate-400 font-bold text-[11px]">Rs</span>
                    <input
                      type="number"
                      name="regular_fee_pkr"
                      min={0}
                      step={100}
                      defaultValue={Number(c.regular_fee_pkr || 0)}
                      className="w-24 px-2 py-1 rounded-lg border border-slate-200 font-mono font-bold text-slate-900 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                    <button
                      type="submit"
                      className="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-600 text-blue-700 hover:text-white border border-blue-200 text-[10px] font-bold transition cursor-pointer"
                    >
                      Save
                    </button>
                  </form>
                </td>
                <td className="p-4 text-slate-600">
                  <span className="font-semibold">{c.modules_count} Modules</span> / {c.batches_count} Batches
                </td>
                <td className="p-4 font-bold text-blue-600">{c.total_enrolled} Students</td>
                <td className="p-4">
                  <span className={`px-2.5 py-1 rounded-md font-bold text-[10px] uppercase ${
                    c.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                  }`}>
                    {c.is_active ? 'Active' : 'Draft'}
                  </span>
                </td>
                <td className="p-4 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <form action={toggleStatus}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="current_status" value={c.is_active ? "1" : "0"} />
                      <button type="submit" className="text-[11px] font-bold text-slate-600 hover:text-slate-900 px-2 py-1 rounded border border-slate-200">
                        {c.is_active ? "Pause" : "Activate"}
                      </button>
                    </form>

                    <form action={deleteCourse}>
                      <input type="hidden" name="id" value={c.id} />
                      <button type="submit" className="p-1.5 text-slate-400 hover:text-red-600 transition" title="Delete Course">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
