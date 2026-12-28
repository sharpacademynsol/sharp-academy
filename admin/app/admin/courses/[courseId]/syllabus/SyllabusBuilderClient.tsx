"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Edit3,
  FileText,
  FolderPlus,
  HelpCircle,
  Layers,
  Plus,
  Radio,
  Search,
  Sparkles,
  Trash2,
  Video,
  X,
} from "lucide-react";

type Lesson = {
  id: number;
  module_id: number;
  title: string;
  slug: string;
  lesson_type: "video" | "document" | "live_stream" | "quiz";
  content_markdown: string | null;
  video_url: string | null;
  duration_minutes: number;
  is_preview_allowed: number;
  is_published?: number;
  sort_order: number;
  direction_group_code: string | null;
  subject_topic_id: number | null;
  practice_question_count: number | null;
  mastery_threshold_pct: number | null;
  dg_title_en?: string | null;
  dg_title_ur?: string | null;
  dg_curriculum_id?: string | null;
};

type Module = {
  id: number;
  course_id: number;
  title: string;
  summary: string | null;
  sort_order: number;
  lessons: Lesson[];
};

export default function SyllabusBuilderClient({ courseId }: { courseId: number }) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ msg: string; type: "ok" | "err" } | null>(null);
  const [course, setCourse] = useState<any>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [library, setLibrary] = useState<any[]>([]);

  // Module creation / editing
  const [newModTitle, setNewModTitle] = useState("");
  const [newModSummary, setNewModSummary] = useState("");
  const [showNewMod, setShowNewMod] = useState(false);
  const [editingMod, setEditingMod] = useState<{ id: number; title: string; summary: string } | null>(null);

  // Lesson modal (create or edit)
  const [lessonModal, setLessonModal] = useState<{
    mode: "create" | "edit";
    module_id: number;
    lesson_id?: number;
    title: string;
    lesson_type: "video" | "document" | "live_stream" | "quiz";
    duration_minutes: number;
    video_url: string;
    content_markdown: string;
    is_preview_allowed: boolean;
    is_published: boolean;
    direction_group_code: string;
    practice_question_count: number;
    mastery_threshold_pct: number;
  } | null>(null);

  // Library browser state
  const [libSearch, setLibSearch] = useState("");
  const [libSubjFilter, setLibSubjFilter] = useState<string>("all");
  const [expandedSubj, setExpandedSubj] = useState<Record<number, boolean>>({});
  const [expandedCh, setExpandedCh] = useState<Record<number, boolean>>({});
  const [selectedTopics, setSelectedTopics] = useState<Record<number, any>>({});
  const [targetModuleId, setTargetModuleId] = useState<string>("new");
  const [importNewModTitle, setImportNewModTitle] = useState("");

  const flash = (msg: string, type: "ok" | "err" = "ok") => {
    setNotice({ msg, type });
    setTimeout(() => setNotice(null), 4000);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/courses/${courseId}/syllabus`);
      const data = (await res.json()) as any;
      if (data?.success) {
        setCourse(data.course);
        setModules(data.modules || []);
        setLibrary(data.library || []);
        if ((data.modules || []).length > 0 && targetModuleId === "new") {
          setTargetModuleId(String(data.modules[0].id));
        }
        // Auto-expand first assigned subject
        const firstSubj = (data.library || [])[0];
        if (firstSubj) {
          setExpandedSubj((prev) => (Object.keys(prev).length === 0 ? { [firstSubj.id]: true } : prev));
        }
      }
    } catch {
      flash("Failed to load syllabus data.", "err");
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const allDirectionGroups = useMemo(() => {
    const list: Array<{ code: string; title: string; subjCode: string }> = [];
    library.forEach((s) => {
      (s.chapters || []).forEach((ch: any) => {
        (ch.topics || []).forEach((tp: any) => {
          if (tp.direction_group_code) {
            list.push({ code: tp.direction_group_code, title: tp.title, subjCode: s.code });
          }
        });
      });
    });
    return list;
  }, [library]);

  const filteredLibrary = useMemo(() => {
    const q = libSearch.trim().toLowerCase();
    return library
      .filter((s) => libSubjFilter === "all" || (libSubjFilter === "assigned" ? s.is_assigned_to_course : String(s.id) === libSubjFilter))
      .map((s) => {
        if (!q) return s;
        const chapters = (s.chapters || [])
          .map((ch: any) => {
            const chMatches = String(ch.title || "").toLowerCase().includes(q);
            const matchingTopics = (ch.topics || []).filter(
              (tp: any) =>
                chMatches ||
                String(tp.title || "").toLowerCase().includes(q) ||
                String(tp.direction_group_code || "").toLowerCase().includes(q)
            );
            if (chMatches || matchingTopics.length > 0) {
              return { ...ch, topics: matchingTopics };
            }
            return null;
          })
          .filter(Boolean);
        if (chapters.length > 0 || String(s.name || "").toLowerCase().includes(q)) {
          return { ...s, chapters };
        }
        return null;
      })
      .filter(Boolean);
  }, [library, libSearch, libSubjFilter]);

  const apiCall = async (method: "POST" | "PUT" | "DELETE", body: any, okMsg?: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/courses/${courseId}/syllabus`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as any;
      if (!res.ok) throw new Error(data?.error || "Request failed");
      await loadData();
      if (okMsg) flash(okMsg);
      return data;
    } catch (err: any) {
      flash(err?.message || "Action failed", "err");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleCreateModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModTitle.trim()) return;
    const res = await apiCall("POST", { action: "create_module", title: newModTitle, summary: newModSummary }, "Module created.");
    if (res) {
      setNewModTitle("");
      setNewModSummary("");
      setShowNewMod(false);
      setTargetModuleId(String(res.module_id));
    }
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonModal) return;
    if (lessonModal.mode === "create") {
      const res = await apiCall("POST", { action: "create_lesson", ...lessonModal }, "Lesson added to module.");
      if (res) setLessonModal(null);
    } else {
      const res = await apiCall("PUT", { action: "update_lesson", ...lessonModal }, "Lesson updated.");
      if (res) setLessonModal(null);
    }
  };

  const handleImportSelectedTopics = async () => {
    const list = Object.values(selectedTopics);
    if (!list.length) return;
    const isNew = targetModuleId === "new" || !targetModuleId;
    const res = await apiCall(
      "POST",
      {
        action: "import_topics",
        module_id: isNew ? 0 : Number(targetModuleId),
        new_module_title: importNewModTitle.trim() || `Syllabus Module (${list.length} Lessons)`,
        topics: list,
      },
      `Added ${list.length} lessons to syllabus.`
    );
    if (res) {
      setSelectedTopics({});
      setImportNewModTitle("");
      if (res.module_id) setTargetModuleId(String(res.module_id));
    }
  };

  const totalLessons = modules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0);
  const linkedUnits = modules.reduce(
    (acc, m) => acc + (m.lessons || []).filter((l) => Boolean(l.direction_group_code)).length,
    0
  );
  const selectedCount = Object.keys(selectedTopics).length;

  const lessonIcon = (t: string) => {
    if (t === "video") return <Video className="w-3.5 h-3.5 text-rose-600" />;
    if (t === "live_stream") return <Radio className="w-3.5 h-3.5 text-amber-600" />;
    if (t === "quiz") return <HelpCircle className="w-3.5 h-3.5 text-purple-600" />;
    return <FileText className="w-3.5 h-3.5 text-blue-600" />;
  };

  if (loading && !course) {
    return <div className="p-8 text-sm font-bold text-slate-500">Loading Course Syllabus Studio...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs">
            <Link href="/admin/courses" className="text-slate-500 hover:text-blue-600 font-bold inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Courses</span>
            </Link>
            <span className="text-slate-300">/</span>
            <span className="font-mono font-black text-blue-600 bg-blue-50 px-2 py-0.5 rounded">{course?.code}</span>
            <span className="text-slate-400">{course?.category_name}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 font-heading">{course?.title} — Syllabus &amp; Lesson Studio</h1>
          <p className="text-xs text-slate-500">
            Organize modules, sequence lessons, and assign Verbal, Non-Verbal, or Academic topics directly into this course&apos;s candidate portal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs font-bold bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl">
            <span className="text-slate-700">{modules.length} Modules</span>
            <span className="text-slate-300">•</span>
            <span className="text-blue-700">{totalLessons} Lessons</span>
            <span className="text-slate-300">•</span>
            <span className="text-teal-700">{linkedUnits} Interactive Units</span>
          </div>
          <button
            type="button"
            onClick={() => setShowNewMod((v) => !v)}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <FolderPlus className="w-4 h-4" />
            <span>+ New Module</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`px-4 py-3 rounded-2xl border text-xs font-bold flex items-center justify-between ${
            notice.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span>{notice.msg}</span>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* New Module Form */}
      {showNewMod && (
        <form onSubmit={handleCreateModule} className="bg-blue-50/70 border border-blue-200 p-5 rounded-3xl grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Module Title *</label>
            <input
              type="text"
              required
              value={newModTitle}
              onChange={(e) => setNewModTitle(e.target.value)}
              placeholder="e.g. Module 1: Verbal Analogy Foundations"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">Module Summary (Optional)</label>
            <input
              type="text"
              value={newModSummary}
              onChange={(e) => setNewModSummary(e.target.value)}
              placeholder="Brief overview for candidates"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs"
            />
          </div>
          <div className="flex items-center gap-2 justify-end">
            <button type="button" onClick={() => setShowNewMod(false)} className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-600 cursor-pointer">
              Cancel
            </button>
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50">
              Create Module
            </button>
          </div>
        </form>
      )}

      {/* Main 2-Column Studio */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Course Modules & Lessons */}
        <div className="xl:col-span-7 space-y-4">
          {modules.length === 0 ? (
            <div className="bg-white p-10 rounded-3xl border border-dashed border-slate-300 text-center space-y-3">
              <Layers className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-black text-slate-800">No Syllabus Modules Yet</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Click <strong>+ New Module</strong> or pick any Chapter / Topic from the <strong>Material Library</strong> on the right to build this course&apos;s lesson sequence.
              </p>
            </div>
          ) : (
            modules.map((mod, mIdx) => (
              <div key={mod.id} className="bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden">
                <div className="p-4 bg-slate-50/80 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  {editingMod?.id === mod.id ? (
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      <input
                        type="text"
                        value={editingMod.title}
                        onChange={(e) => setEditingMod({ ...editingMod, title: e.target.value })}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold flex-1 min-w-[200px]"
                      />
                      <input
                        type="text"
                        value={editingMod.summary}
                        onChange={(e) => setEditingMod({ ...editingMod, summary: e.target.value })}
                        placeholder="Summary"
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs flex-1 min-w-[160px]"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await apiCall("PUT", { action: "update_module", module_id: mod.id, title: editingMod.title, summary: editingMod.summary }, "Module updated.");
                          setEditingMod(null);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-bold cursor-pointer"
                      >
                        Save
                      </button>
                      <button type="button" onClick={() => setEditingMod(null)} className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold cursor-pointer">
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white font-mono text-[10px] font-black">
                            M{mIdx + 1}
                          </span>
                          <h3 className="text-sm font-black text-slate-900 truncate">{mod.title}</h3>
                          <span className="text-[11px] font-bold text-slate-400">({mod.lessons.length} lessons)</span>
                        </div>
                        {mod.summary && <p className="text-[11px] text-slate-500 mt-0.5 truncate">{mod.summary}</p>}
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={mIdx === 0 || busy}
                          onClick={() => apiCall("PUT", { action: "reorder_module", module_id: mod.id, direction: "up" })}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-white border border-transparent hover:border-slate-200 disabled:opacity-30 cursor-pointer"
                          title="Move Module Up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={mIdx === modules.length - 1 || busy}
                          onClick={() => apiCall("PUT", { action: "reorder_module", module_id: mod.id, direction: "down" })}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-white border border-transparent hover:border-slate-200 disabled:opacity-30 cursor-pointer"
                          title="Move Module Down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setLessonModal({
                              mode: "create",
                              module_id: mod.id,
                              title: "",
                              lesson_type: "document",
                              duration_minutes: 30,
                              video_url: "",
                              content_markdown: "",
                              is_preview_allowed: false,
                              is_published: true,
                              direction_group_code: "",
                              practice_question_count: 10,
                              mastery_threshold_pct: 70,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer ml-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Lesson</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingMod({ id: mod.id, title: mod.title, summary: mod.summary || "" })}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                          title="Rename Module"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirm(`Delete module "${mod.title}" and all its ${mod.lessons.length} lessons?`)) {
                              apiCall("DELETE", { action: "delete_module", module_id: mod.id }, "Module deleted.");
                            }
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Delete Module"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>

                <div className="divide-y divide-slate-100">
                  {mod.lessons.length === 0 ? (
                    <div className="p-5 text-center text-xs text-slate-400">
                      No lessons in this module yet. Add a custom lesson or assign topics from the Material Library.
                    </div>
                  ) : (
                    mod.lessons.map((l, lIdx) => (
                      <div key={l.id} className="p-3.5 flex flex-wrap items-center justify-between gap-2 hover:bg-slate-50/70 transition">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span className="w-6 h-6 rounded-lg bg-slate-100 text-slate-700 font-mono text-[11px] font-black flex items-center justify-center shrink-0">
                            {lIdx + 1}
                          </span>
                          {lessonIcon(l.lesson_type)}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-xs font-bold text-slate-900 truncate">{l.title}</span>
                              {l.direction_group_code && (
                                <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-bold">
                                  Interactive Notes + Practice ({l.practice_question_count || 10}Q • {l.mastery_threshold_pct || 70}%)
                                </span>
                              )}
                              {Boolean(l.is_preview_allowed) && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                  Trial Preview
                                </span>
                              )}
                              {l.is_published === 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
                                  Draft
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                              {l.lesson_type.toUpperCase()} • {l.duration_minutes} mins
                              {l.direction_group_code ? ` • Group: ${l.direction_group_code}` : ""}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={lIdx === 0 || busy}
                            onClick={() => apiCall("PUT", { action: "reorder_lesson", lesson_id: l.id, direction: "up" })}
                            className="p-1 rounded text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                            title="Move Up"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={lIdx === mod.lessons.length - 1 || busy}
                            onClick={() => apiCall("PUT", { action: "reorder_lesson", lesson_id: l.id, direction: "down" })}
                            className="p-1 rounded text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                            title="Move Down"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setLessonModal({
                                mode: "edit",
                                module_id: mod.id,
                                lesson_id: l.id,
                                title: l.title,
                                lesson_type: l.lesson_type,
                                duration_minutes: l.duration_minutes || 30,
                                video_url: l.video_url || "",
                                content_markdown: l.content_markdown || "",
                                is_preview_allowed: Boolean(l.is_preview_allowed),
                                is_published: l.is_published !== 0,
                                direction_group_code: l.direction_group_code || "",
                                practice_question_count: Number(l.practice_question_count || 10),
                                mastery_threshold_pct: Number(l.mastery_threshold_pct || 70),
                              })
                            }
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                            title="Edit Lesson"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(`Remove lesson "${l.title}"?`)) {
                                apiCall("DELETE", { action: "delete_lesson", lesson_id: l.id }, "Lesson removed.");
                              }
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete Lesson"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Right 5 Cols: Material Library Picker */}
        <div className="xl:col-span-5 bg-white rounded-3xl border border-slate-200/90 shadow-xs overflow-hidden sticky top-6">
          <div className="p-4 bg-slate-50/90 border-b border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-teal-600" />
                <span>Material &amp; Syllabus Library</span>
              </h2>
              <span className="text-[10px] font-bold text-slate-500">Pick Chapters or Topics</span>
            </div>

            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[160px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={libSearch}
                  onChange={(e) => setLibSearch(e.target.value)}
                  placeholder="Search topics, groups..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>
              <select
                value={libSubjFilter}
                onChange={(e) => setLibSubjFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold"
              >
                <option value="all">All Subjects</option>
                <option value="assigned">Assigned to Course</option>
                {library.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="max-h-[560px] overflow-y-auto p-3 space-y-2.5">
            {filteredLibrary.map((subj: any) => {
              const isOpen = Boolean(expandedSubj[subj.id]) || Boolean(libSearch.trim());
              return (
                <div key={subj.id} className="rounded-2xl border border-slate-200 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setExpandedSubj((p) => ({ ...p, [subj.id]: !p[subj.id] }))}
                    className="w-full px-3.5 py-2.5 bg-slate-50 hover:bg-slate-100 flex items-center justify-between gap-2 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isOpen ? <ChevronDown className="w-4 h-4 text-slate-500" /> : <ChevronRight className="w-4 h-4 text-slate-500" />}
                      <span className="px-1.5 py-0.5 rounded bg-blue-600 text-white font-mono text-[10px] font-black">{subj.code}</span>
                      <span className="text-xs font-extrabold text-slate-900 truncate">{subj.name}</span>
                      {Boolean(subj.is_assigned_to_course) && (
                        <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold">
                          Assigned
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-bold text-slate-400 shrink-0">{(subj.chapters || []).length} Ch</span>
                  </button>

                  {isOpen && (
                    <div className="p-2.5 space-y-2 bg-white">
                      {(subj.chapters || []).map((ch: any) => {
                        const chOpen = Boolean(expandedCh[ch.id]) || Boolean(libSearch.trim());
                        const topics = ch.topics || [];
                        return (
                          <div key={ch.id} className="rounded-xl border border-slate-200/80 bg-slate-50/50">
                            <div className="px-3 py-2 flex items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setExpandedCh((p) => ({ ...p, [ch.id]: !p[ch.id] }))}
                                className="flex items-center gap-1.5 text-left min-w-0 flex-1 cursor-pointer"
                              >
                                {chOpen ? <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                                <span className="text-[11px] font-bold text-slate-800 truncate">
                                  Ch {ch.chapter_number}. {ch.title}
                                </span>
                                <span className="text-[10px] text-slate-400 shrink-0">({topics.length})</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => apiCall("POST", { action: "import_chapter_as_module", chapter_id: ch.id }, `Imported "${ch.title}" as a new module.`)}
                                className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-600 text-indigo-700 hover:text-white border border-indigo-200 text-[10px] font-bold shrink-0 transition cursor-pointer"
                                title="Create a new module from this entire chapter"
                              >
                                + As Module
                              </button>
                            </div>

                            {chOpen && topics.length > 0 && (
                              <div className="px-2.5 pb-2.5 space-y-1">
                                {topics.map((tp: any) => {
                                  const checked = Boolean(selectedTopics[tp.id]);
                                  return (
                                    <label
                                      key={tp.id}
                                      className={`flex items-start gap-2 p-2 rounded-lg border text-[11px] cursor-pointer transition ${
                                        checked ? "bg-teal-50 border-teal-300" : "bg-white border-slate-200/70 hover:border-slate-300"
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() =>
                                          setSelectedTopics((prev) => {
                                            const next = { ...prev };
                                            if (next[tp.id]) delete next[tp.id];
                                            else next[tp.id] = tp;
                                            return next;
                                          })
                                        }
                                        className="mt-0.5 rounded text-teal-600"
                                      />
                                      <div className="min-w-0 flex-1">
                                        <div className="font-bold text-slate-800 truncate">
                                          {tp.topic_number}. {tp.title}
                                        </div>
                                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10px]">
                                          {Boolean(tp.has_vl_notes) && (
                                            <span className="text-teal-700 font-bold flex items-center gap-0.5">
                                              <Sparkles className="w-2.5 h-2.5" />
                                              Notes &amp; {tp.example_count || 0} Ex
                                            </span>
                                          )}
                                          {tp.question_count > 0 && (
                                            <span className="text-emerald-700 font-bold">{tp.question_count}Q Bank</span>
                                          )}
                                        </div>
                                      </div>
                                    </label>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {selectedCount > 0 && (
            <div className="p-3.5 bg-teal-50 border-t border-teal-200 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-teal-900">
                <span>{selectedCount} topics selected</span>
                <button type="button" onClick={() => setSelectedTopics({})} className="text-rose-600 hover:underline cursor-pointer">
                  Clear
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <select
                  value={targetModuleId}
                  onChange={(e) => setTargetModuleId(e.target.value)}
                  className="flex-1 px-2.5 py-2 rounded-xl border border-teal-300 bg-white text-xs font-semibold"
                >
                  <option value="new">+ Create New Module</option>
                  {modules.map((m, idx) => (
                    <option key={m.id} value={String(m.id)}>
                      M{idx + 1}: {m.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleImportSelectedTopics}
                  className="px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Assign as Lessons
                </button>
              </div>
              {targetModuleId === "new" && (
                <input
                  type="text"
                  value={importNewModTitle}
                  onChange={(e) => setImportNewModTitle(e.target.value)}
                  placeholder="New module title..."
                  className="w-full px-3 py-1.5 rounded-xl border border-teal-300 bg-white text-xs"
                />
              )}
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit Lesson Modal */}
      {lessonModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveLesson}
            className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-black text-slate-900">
                {lessonModal.mode === "create" ? "Add New Lesson" : "Edit Lesson"}
              </h3>
              <button type="button" onClick={() => setLessonModal(null)} className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Lesson Title *</label>
                <input
                  type="text"
                  required
                  value={lessonModal.title}
                  onChange={(e) => setLessonModal({ ...lessonModal, title: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Lesson Type</label>
                <select
                  value={lessonModal.lesson_type}
                  onChange={(e) => setLessonModal({ ...lessonModal, lesson_type: e.target.value as any })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="document">Interactive Notes / Document</option>
                  <option value="video">Video Lecture</option>
                  <option value="live_stream">Live Session</option>
                  <option value="quiz">Assessment / Quiz</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Duration (Minutes)</label>
                <input
                  type="number"
                  min={1}
                  value={lessonModal.duration_minutes}
                  onChange={(e) => setLessonModal({ ...lessonModal, duration_minutes: Number(e.target.value || 30) })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              {lessonModal.lesson_type === "video" && (
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">Video Embed URL</label>
                  <input
                    type="text"
                    value={lessonModal.video_url}
                    onChange={(e) => setLessonModal({ ...lessonModal, video_url: e.target.value })}
                    placeholder="https://www.youtube-nocookie.com/embed/..."
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-mono"
                  />
                </div>
              )}
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Link Interactive Intelligence Unit / Direction Group (Optional)</label>
                <select
                  value={lessonModal.direction_group_code}
                  onChange={(e) => setLessonModal({ ...lessonModal, direction_group_code: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                >
                  <option value="">None (Standard Lesson)</option>
                  {allDirectionGroups.map((dg) => (
                    <option key={dg.code} value={dg.code}>
                      [{dg.subjCode}] {dg.title} ({dg.code})
                    </option>
                  ))}
                </select>
              </div>
              {lessonModal.direction_group_code && (
                <>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Practice Drill Questions</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={lessonModal.practice_question_count}
                      onChange={(e) => setLessonModal({ ...lessonModal, practice_question_count: Number(e.target.value || 10) })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Mastery Threshold (%)</label>
                    <input
                      type="number"
                      min={10}
                      max={100}
                      value={lessonModal.mastery_threshold_pct}
                      onChange={(e) => setLessonModal({ ...lessonModal, mastery_threshold_pct: Number(e.target.value || 70) })}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
                    />
                  </div>
                </>
              )}
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">Lesson Notes / Summary (Markdown)</label>
                <textarea
                  rows={4}
                  value={lessonModal.content_markdown}
                  onChange={(e) => setLessonModal({ ...lessonModal, content_markdown: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
              <div className="flex items-center gap-4 sm:col-span-2 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lessonModal.is_preview_allowed}
                    onChange={(e) => setLessonModal({ ...lessonModal, is_preview_allowed: e.target.checked })}
                  />
                  <span>Allow in Free Trial Preview</span>
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={lessonModal.is_published}
                    onChange={(e) => setLessonModal({ ...lessonModal, is_published: e.target.checked })}
                  />
                  <span>Published to Candidate Portal</span>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setLessonModal(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer">
                Cancel
              </button>
              <button type="submit" disabled={busy} className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>{busy ? "Saving..." : "Save Lesson"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
