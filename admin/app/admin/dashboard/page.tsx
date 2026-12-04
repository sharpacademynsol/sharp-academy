import Link from "next/link";
import {
  GraduationCap,
  Users,
  CalendarDays,
  Receipt,
  PlusCircle,
  ArrowUpRight,
  Database,
  FileQuestion,
  BookOpen,
  Layers
} from "lucide-react";
import { query } from "@/lib/db";
import { DoughnutChartCard, HorizontalBarChartCard } from "./DashboardCharts";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  // 1. Users & Academics
  const studentsCount = await query("SELECT COUNT(*) as c FROM users WHERE role = 'student'");
  const instructorsCount = await query("SELECT COUNT(*) as c FROM users WHERE role = 'instructor'");
  const coursesCount = await query("SELECT COUNT(*) as c FROM courses WHERE is_active = 1");
  const batchesCount = await query("SELECT COUNT(*) as c FROM batches WHERE status IN ('enrolling', 'active', 'upcoming')");

  let subjectsCount = 0;
  let chaptersCount = 0;
  let subjectBreakdown: any[] = [];
  try {
    const sc = await query("SELECT COUNT(*) as c FROM subjects WHERE is_active = 1");
    const cc = await query("SELECT COUNT(*) as c FROM subject_chapters");
    subjectsCount = Number(sc[0]?.c || 0);
    chaptersCount = Number(cc[0]?.c || 0);
    subjectBreakdown = await query(`
      SELECT s.name, s.code,
        (SELECT COUNT(*) FROM subject_chapters ch WHERE ch.subject_id = s.id) as chapters_count,
        (SELECT COUNT(*) FROM question_bank qb WHERE qb.subject_id = s.id) as questions_count
      FROM subjects s
      WHERE s.is_active = 1
      ORDER BY questions_count DESC, s.name ASC
      LIMIT 8
    `);
  } catch {}

  // 2. Finance & Admissions
  const regStatusRows = await query(`
    SELECT status, COUNT(*) as count, COALESCE(SUM(net_payable_pkr), 0) as total_pkr
    FROM registrations
    GROUP BY status
  `);
  const regMap = new Map<string, { count: number; pkr: number }>();
  (Array.isArray(regStatusRows) ? regStatusRows : []).forEach((r: any) => {
    regMap.set(String(r.status), { count: Number(r.count) || 0, pkr: Number(r.total_pkr) || 0 });
  });

  const approvedRegs = regMap.get("approved")?.count || 0;
  const pendingRegs = regMap.get("pending")?.count || 0;
  const rejectedRegs = (regMap.get("rejected")?.count || 0) + (regMap.get("cancelled")?.count || 0);

  let totalInvoicedPkr = 0;
  let totalCollectedPkr = 0;
  try {
    const inv = await query("SELECT COALESCE(SUM(amount_pkr), 0) as s FROM fee_invoices");
    const paid = await query("SELECT COALESCE(SUM(amount_pkr), 0) as s FROM payment_transactions WHERE status = 'verified'");
    totalInvoicedPkr = Number(inv[0]?.s || 0);
    totalCollectedPkr = Number(paid[0]?.s || 0);
  } catch {}
  if (totalInvoicedPkr === 0) {
    const feeSum = await query("SELECT COALESCE(SUM(total_fee_pkr), 0) as s FROM registrations");
    totalInvoicedPkr = Number(feeSum[0]?.s || 0);
  }

  // 3. Question Bank Analytics
  const qbStatsRaw = await query(`
    SELECT 
      COUNT(*) as total,
      SUM(CASE WHEN difficulty = 'easy' THEN 1 ELSE 0 END) as easy_count,
      SUM(CASE WHEN difficulty = 'medium' THEN 1 ELSE 0 END) as medium_count,
      SUM(CASE WHEN difficulty = 'hard' THEN 1 ELSE 0 END) as hard_count,
      SUM(CASE WHEN question_type = 'verbal_reasoning' THEN 1 ELSE 0 END) as verbal_count,
      SUM(CASE WHEN question_type = 'non_verbal' THEN 1 ELSE 0 END) as non_verbal_count,
      SUM(CASE WHEN question_type = 'mcq' THEN 1 ELSE 0 END) as mcq_count,
      SUM(CASE WHEN question_type NOT IN ('verbal_reasoning', 'non_verbal', 'mcq') THEN 1 ELSE 0 END) as other_academic_count
    FROM question_bank
  `);
  const qb = qbStatsRaw[0] || {
    total: 0, easy_count: 0, medium_count: 0, hard_count: 0,
    verbal_count: 0, non_verbal_count: 0, mcq_count: 0, other_academic_count: 0
  };

  const verbalSubtypeRows = await query(`
    SELECT 
      COALESCE(qs.label, json_extract(qb.options_json, '$.sub_type')) as label,
      COUNT(*) as count
    FROM question_bank qb
    LEFT JOIN question_subtypes qs ON LOWER(qs.code) = LOWER(json_extract(qb.options_json, '$.sub_type'))
    WHERE qb.question_type = 'verbal_reasoning'
    GROUP BY json_extract(qb.options_json, '$.sub_type')
    ORDER BY count DESC
    LIMIT 8
  `);

  // 4. Exams & Submissions
  const examsStatsRaw = await query(`
    SELECT 
      COUNT(*) as total_exams,
      SUM(CASE WHEN is_published = 1 THEN 1 ELSE 0 END) as published_exams
    FROM exams
  `);
  const subStatsRaw = await query(`
    SELECT COUNT(*) as total_submissions, COALESCE(AVG(score_obtained), 0) as avg_score
    FROM exam_submissions
    WHERE status IN ('submitted', 'evaluated')
  `);

  const recentExams = await query(`
    SELECT e.id, e.title, e.exam_type, e.total_marks, e.is_published, c.code as course_code,
      (SELECT COUNT(*) FROM exam_questions eq WHERE eq.exam_id = e.id) as question_count,
      (SELECT COUNT(*) FROM exam_submissions es WHERE es.exam_id = e.id) as submission_count
    FROM exams e
    LEFT JOIN courses c ON e.course_id = c.id
    ORDER BY e.id DESC
    LIMIT 6
  `);

  // 5. Recent Admissions & Active Batches
  const recentAdmissions = await query(`
    SELECT r.id, r.registration_no, r.status, r.total_fee_pkr, r.created_at,
           u.full_name, c.title as course_title, b.name as batch_name
    FROM registrations r
    JOIN users u ON r.student_id = u.id
    JOIN batches b ON r.batch_id = b.id
    JOIN courses c ON b.course_id = c.id
    ORDER BY r.id DESC
    LIMIT 6
  `);

  const activeBatches = await query(`
    SELECT b.id, b.name, b.batch_code, b.mode, b.max_capacity, b.start_date, c.title as course_title, u.full_name as instructor_name,
           (SELECT COUNT(*) FROM registrations WHERE batch_id = b.id AND status = 'approved') as enrolled_count
    FROM batches b
    JOIN courses c ON b.course_id = c.id
    LEFT JOIN users u ON b.instructor_id = u.id
    ORDER BY b.id DESC
    LIMIT 6
  `);

  // KPI Strip
  const kpis = [
    {
      label: "Students & Faculty",
      value: Number(studentsCount[0]?.c || 0).toLocaleString(),
      sub: `${instructorsCount[0]?.c || 0} Instructors`,
      href: "/admin/students",
      icon: Users,
      color: "text-blue-600",
      bg: "bg-blue-50"
    },
    {
      label: "Courses & Subjects",
      value: Number(coursesCount[0]?.c || 0).toLocaleString(),
      sub: `${subjectsCount} Subjects • ${chaptersCount} Units`,
      href: "/admin/subjects",
      icon: BookOpen,
      color: "text-indigo-600",
      bg: "bg-indigo-50"
    },
    {
      label: "Running Batches",
      value: Number(batchesCount[0]?.c || 0).toLocaleString(),
      sub: `${approvedRegs} Approved Enrollments`,
      href: "/admin/batches",
      icon: CalendarDays,
      color: "text-purple-600",
      bg: "bg-purple-50"
    },
    {
      label: "Question Bank",
      value: Number(qb.total || 0).toLocaleString(),
      sub: `${Number(qb.verbal_count || 0).toLocaleString()} Verbal • ${Number(qb.non_verbal_count || 0).toLocaleString()} NV`,
      href: "/admin/question-bank",
      icon: Database,
      color: "text-teal-600",
      bg: "bg-teal-50"
    },
    {
      label: "Exams & Attempts",
      value: Number(examsStatsRaw[0]?.total_exams || 0).toLocaleString(),
      sub: `${subStatsRaw[0]?.total_submissions || 0} Submissions (Avg ${Math.round(Number(subStatsRaw[0]?.avg_score || 0))})`,
      href: "/admin/exams",
      icon: FileQuestion,
      color: "text-orange-600",
      bg: "bg-orange-50"
    },
    {
      label: "Tuition Invoiced",
      value: `Rs ${totalInvoicedPkr.toLocaleString()}`,
      sub: `Rs ${totalCollectedPkr.toLocaleString()} Collected`,
      href: "/admin/finance",
      icon: Receipt,
      color: "text-emerald-600",
      bg: "bg-emerald-50"
    }
  ];

  const subjectPalette = ["#2563eb", "#4f46e5", "#059669", "#d97706", "#7c3aed", "#0d9488", "#db2777", "#475569"];
  const subtypePalette = ["#0d9488", "#0284c7", "#7c3aed", "#d97706", "#059669", "#e11d48", "#4f46e5", "#64748b"];

  return (
    <div className="space-y-5 w-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 font-heading">
            Academy Analytics &amp; Operations Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Live telemetry across Students, Subjects, Question Bank, CBT Exams, and Fee Ledger.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <Link
            href="/admin/question-bank"
            className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold px-4 py-2.5 rounded-xl shadow-xs transition"
          >
            <Database className="w-4 h-4 text-blue-400" />
            <span>Question Bank</span>
          </Link>
          <Link
            href="/admin/courses"
            className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold px-4 py-2.5 rounded-xl shadow-xs transition"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Courses</span>
          </Link>
          <Link
            href="/admin/registrations"
            className="flex items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-bold px-4 py-2.5 rounded-xl transition"
          >
            <Users className="w-4 h-4" />
            <span>Admissions</span>
          </Link>
        </div>
      </div>

      {/* 1. Executive KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <Link
              key={k.label}
              href={k.href}
              className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs hover:border-blue-300 hover:shadow-sm transition flex flex-col justify-between group"
            >
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-bold text-slate-500 group-hover:text-slate-800">{k.label}</span>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${k.bg} ${k.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div>
                <div className="text-2xl font-black text-slate-900 font-heading leading-tight">{k.value}</div>
                <span className="text-[11px] font-semibold text-slate-500 mt-1 block truncate">{k.sub}</span>
              </div>
            </Link>
          );
        })}
      </div>

      {/* 2. Doughnut Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <DoughnutChartCard
          title="Question Bank by Difficulty"
          subtitle="Balanced coverage across difficulty tiers"
          centerLabel="Questions"
          centerValue={Number(qb.total || 0).toLocaleString()}
          segments={[
            { label: "Easy (Fundamentals)", value: Number(qb.easy_count || 0), color: "#10b981" },
            { label: "Medium (Standard)", value: Number(qb.medium_count || 0), color: "#f59e0b" },
            { label: "Hard (Advanced)", value: Number(qb.hard_count || 0), color: "#f43f5e" }
          ]}
        />

        <DoughnutChartCard
          title="Question Bank Composition"
          subtitle="Intelligence Banks vs Academic Subject Types"
          centerLabel="Total Assets"
          centerValue={Number(qb.total || 0).toLocaleString()}
          segments={[
            { label: "Verbal Reasoning", value: Number(qb.verbal_count || 0), color: "#0d9488" },
            { label: "Non-Verbal Shapes", value: Number(qb.non_verbal_count || 0), color: "#f97316" },
            { label: "Multiple Choice (MCQ)", value: Number(qb.mcq_count || 0), color: "#2563eb" },
            { label: "Other Academic Types", value: Number(qb.other_academic_count || 0), color: "#8b5cf6" }
          ]}
        />

        <DoughnutChartCard
          title="Admissions & Enrollment"
          subtitle="Student registration pipeline breakdown"
          centerLabel="Applications"
          centerValue={approvedRegs + pendingRegs + rejectedRegs}
          segments={[
            { label: "Approved Enrolled", value: approvedRegs, color: "#10b981" },
            { label: "Pending Review", value: pendingRegs, color: "#f59e0b" },
            { label: "Rejected / Cancelled", value: rejectedRegs, color: "#94a3b8" }
          ]}
        />
      </div>

      {/* 3. Bar Graphs Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <HorizontalBarChartCard
          title="Verbal Reasoning Syllabus Distribution"
          subtitle="Top active verbal subtypes in the isolated intelligence bank"
          items={(Array.isArray(verbalSubtypeRows) ? verbalSubtypeRows : []).map((row: any, idx: number) => ({
            label: String(row.label || "Other"),
            value: Number(row.count || 0),
            color: subtypePalette[idx % subtypePalette.length]
          }))}
          emptyText="No verbal reasoning questions found."
        />

        <HorizontalBarChartCard
          title="Academic Subjects & Units Coverage"
          subtitle="Questions & chapters indexed per subject"
          items={subjectBreakdown.map((s: any, idx: number) => ({
            label: `${s.code}: ${s.name}`,
            value: Number(s.questions_count || 0),
            meta: `${s.chapters_count || 0} Units`,
            color: subjectPalette[idx % subjectPalette.length]
          }))}
          emptyText="No academic subjects configured yet."
        />
      </div>

      {/* 4. Batch Utilization & Recent Exams Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <HorizontalBarChartCard
          title="Batch Seat Capacity & Enrollment"
          subtitle="Approved students vs maximum batch seats"
          items={activeBatches.map((b: any) => ({
            label: `${b.batch_code} — ${b.name}`,
            value: Number(b.enrolled_count || 0),
            maxValue: Number(b.max_capacity || 35),
            meta: b.course_title,
            color: "#4f46e5"
          }))}
          emptyText="No active batches scheduled."
        />

        {/* Exams & CBT Overview */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-black text-slate-900 font-heading">Recent CBT Exams &amp; Quizzes</h3>
              <p className="text-xs text-slate-500 mt-0.5">Published papers, question counts, and student attempts</p>
            </div>
            <Link href="/admin/exams" className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1">
              <span>All Exams</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {recentExams.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">No exams created yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-sm">
              {recentExams.map((ex: any) => (
                <div key={ex.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {ex.course_code && (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px] font-bold">
                          {ex.course_code}
                        </span>
                      )}
                      <strong className="text-slate-900 truncate">{ex.title}</strong>
                    </div>
                    <span className="text-xs text-slate-500">
                      {ex.question_count} Questions • {ex.total_marks} Marks • {ex.submission_count} Attempts
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-lg font-bold text-xs uppercase shrink-0 ${
                      ex.is_published ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {ex.is_published ? "Live" : "Draft"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 5. Recent Admissions & Active Batches */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-black text-slate-900 font-heading">Recent Admissions Pipeline</h2>
            <Link href="/admin/registrations" className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1">
              <span>View all</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {recentAdmissions.length === 0 ? (
            <p className="text-sm text-slate-400 py-6 text-center">No admissions yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 text-sm">
              {recentAdmissions.map((r: any) => (
                <div key={r.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <strong className="text-slate-900 truncate">{r.full_name}</strong>
                      <span className="text-xs font-mono text-slate-400">({r.registration_no})</span>
                    </div>
                    <span className="text-slate-500 text-xs">{r.course_title} • Rs {Number(r.total_fee_pkr).toLocaleString()}</span>
                  </div>
                  <span className={`px-2.5 py-1 rounded-lg font-bold text-xs uppercase shrink-0 ${
                    r.status === 'approved' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'
                  }`}>
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-black text-slate-900 font-heading">Active Classes &amp; Batches</h2>
            <Link href="/admin/batches" className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1">
              <span>Manage batches</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100 text-sm">
            {activeBatches.map((b: any) => (
              <div key={b.id} className="py-2.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <strong className="text-slate-900 block truncate">{b.course_title}</strong>
                  <span className="text-xs text-slate-500">{b.name} ({b.batch_code}) • {b.instructor_name || 'Faculty'}</span>
                </div>
                <div className="text-right shrink-0">
                  <span className="px-2.5 py-0.5 rounded-md font-bold text-xs bg-blue-50 text-blue-700 uppercase">
                    {b.mode}
                  </span>
                  <span className="block text-xs text-slate-500 mt-1">{b.enrolled_count}/{b.max_capacity || 35} Enrolled</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
