import { query, execute } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { PlusCircle, Trash2, CheckCircle2, XCircle } from "lucide-react";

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
  const allSubjects = await query("SELECT id, name, code FROM subjects WHERE is_active = 1 ORDER BY name ASC");
  const courseSubjectsRaw = await query(`
    SELECT cs.course_id, s.id as subject_id, s.name, s.code
    FROM course_subjects cs
    JOIN subjects s ON cs.subject_id = s.id
    ORDER BY cs.sort_order ASC, s.name ASC
  `);

  const subjectsByCourse = new Map<number, Array<{ id: number; name: string; code: string }>>();
  (Array.isArray(courseSubjectsRaw) ? courseSubjectsRaw : []).forEach((row: any) => {
    const cid = Number(row.course_id);
    if (!subjectsByCourse.has(cid)) subjectsByCourse.set(cid, []);
    subjectsByCourse.get(cid)!.push({ id: Number(row.subject_id), name: row.name, code: row.code });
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
    const includesVerbal = formData.get("includes_verbal") ? 1 : 0;
    const includesNonVerbal = formData.get("includes_non_verbal") ? 1 : 0;
    const subjectIds = formData.getAll("subject_ids").map((v) => Number(v)).filter(Boolean);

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
          <input type="text" name="summary" placeholder="Summary sentence" className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs md:col-span-4" />

          {/* Assign Academic Subjects & Intelligence Modules */}
          <div className="md:col-span-4 bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 space-y-2.5">
            <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
              Assign Subjects &amp; Intelligence Banks to This Course:
            </span>
            <div className="flex flex-wrap gap-2">
              {allSubjects.map((s: any) => (
                <label key={s.id} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer hover:border-blue-300">
                  <input type="checkbox" name="subject_ids" value={s.id} className="accent-blue-600" />
                  <span className="font-mono text-[10px] font-bold text-blue-600">{s.code}</span>
                  <span>{s.name}</span>
                </label>
              ))}
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 border border-teal-200 text-xs font-bold text-teal-800 cursor-pointer">
                <input type="checkbox" name="includes_verbal" value="1" className="accent-teal-600" />
                <span>+ Verbal Reasoning Bank</span>
              </label>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 border border-orange-200 text-xs font-bold text-orange-800 cursor-pointer">
                <input type="checkbox" name="includes_non_verbal" value="1" className="accent-orange-600" />
                <span>+ Non-Verbal Intelligence Bank</span>
              </label>
            </div>
          </div>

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
                  {/* Assigned Subjects & Intelligence Badges */}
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
                          {subj.code}: {subj.name} ×
                        </button>
                      </form>
                    ))}
                    {Boolean(c.includes_verbal) && (
                      <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-bold">
                        Verbal Bank
                      </span>
                    )}
                    {Boolean(c.includes_non_verbal) && (
                      <span className="px-2 py-0.5 rounded-md bg-orange-50 text-orange-800 border border-orange-200 text-[10px] font-bold">
                        Non-Verbal Bank
                      </span>
                    )}
                    <form action={assignSubjectToCourse} className="inline-flex items-center gap-1 ml-1">
                      <input type="hidden" name="course_id" value={c.id} />
                      <select name="subject_id" className="px-1.5 py-0.5 rounded border border-slate-200 bg-white text-[10px] font-semibold text-slate-600">
                        <option value="">+ Subject</option>
                        {allSubjects
                          .filter((s: any) => !(subjectsByCourse.get(Number(c.id)) || []).some((cs) => cs.id === Number(s.id)))
                          .map((s: any) => (
                            <option key={s.id} value={s.id}>{s.code} - {s.name}</option>
                          ))}
                      </select>
                      <button type="submit" className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-blue-600 hover:text-white text-[10px] font-bold text-slate-600 transition cursor-pointer">
                        Add
                      </button>
                    </form>
                  </div>
                </td>
                <td className="p-4 text-slate-600 font-medium">{c.category_name}</td>
                <td className="p-4 font-bold text-slate-900 font-mono">Rs {Number(c.regular_fee_pkr).toLocaleString()}</td>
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
