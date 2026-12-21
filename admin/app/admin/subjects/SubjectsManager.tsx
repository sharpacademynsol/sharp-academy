"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Plus,
  Trash2,
  Database,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  Edit3,
  Check,
  X,
  FolderTree
} from "lucide-react";

export interface TopicRecord {
  id: number;
  chapter_id: number;
  topic_number: number;
  title: string;
  title_ur?: string | null;
  summary?: string | null;
  direction_group_code?: string | null;
  question_count?: number;
}

export interface ChapterRecord {
  id: number;
  subject_id: number;
  chapter_number: number;
  title: string;
  title_ur?: string | null;
  summary?: string;
  subtype_code?: string | null;
  direction_group_code?: string | null;
  question_count?: number;
  topics?: TopicRecord[];
}

export interface SubjectRecord {
  id: number;
  name: string;
  code: string;
  description?: string;
  color?: string;
  is_active: number;
  question_count?: number;
  course_count?: number;
  chapters: ChapterRecord[];
}

export default function SubjectsManager({
  initialSubjects,
  learningMap = {},
}: {
  initialSubjects: SubjectRecord[];
  learningMap?: Record<string, any>;
}) {
  const [subjects, setSubjects] = useState<SubjectRecord[]>(initialSubjects);
  const [activeLearningUnit, setActiveLearningUnit] = useState<{ title: string; direction_group_code?: string | null; learning: any } | null>(null);
  const [showCheckpointAnswer, setShowCheckpointAnswer] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>(() => {
    const init: Record<number, boolean> = {};
    initialSubjects.forEach((s) => {
      init[s.id] = true;
    });
    return init;
  });
  const [expandedChapterIds, setExpandedChapterIds] = useState<Record<number, boolean>>(() => {
    const init: Record<number, boolean> = {};
    initialSubjects.forEach((s) => {
      (s.chapters || []).forEach((ch) => {
        if (
          ch.subtype_code === "analogy_tests" ||
          ch.subtype_code === "word_formation" ||
          (s.code === "NVR" && (ch.topics?.length || 0) > 0)
        ) {
          init[ch.id] = true;
        }
      });
    });
    return init;
  });
  const [notice, setNotice] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // New Subject form
  const [newName, setNewName] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [isSavingSubj, setIsSavingSubj] = useState(false);

  // Inline Edit Subject state
  const [editingSubjectId, setEditingSubjectId] = useState<number | null>(null);
  const [editSubjName, setEditSubjName] = useState("");
  const [editSubjCode, setEditSubjCode] = useState("");
  const [editSubjDesc, setEditSubjDesc] = useState("");

  // Inline Add Chapter under specific Subject
  const [addingChapSubjectId, setAddingChapSubjectId] = useState<number | null>(null);
  const [chapNum, setChapNum] = useState<number>(1);
  const [chapTitle, setChapTitle] = useState("");
  const [chapSummary, setChapSummary] = useState("");
  const [isSavingChap, setIsSavingChap] = useState(false);

  // Inline Edit Chapter state
  const [editingChapId, setEditingChapId] = useState<number | null>(null);
  const [editChapNum, setEditChapNum] = useState<number>(1);
  const [editChapTitle, setEditChapTitle] = useState("");
  const [editChapSummary, setEditChapSummary] = useState("");

  const showNotice = (text: string, type: "success" | "error" = "success") => {
    setNotice({ text, type });
    setTimeout(() => setNotice(null), 3500);
  };

  const refreshSubjects = async () => {
    const res = await fetch("/api/admin/subjects");
    const data = (await res.json()) as any;
    if (data?.success && Array.isArray(data.subjects)) {
      setSubjects(data.subjects);
    }
  };

  const toggleExpand = (id: number) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const toggleChapterExpand = (id: number) => {
    setExpandedChapterIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const expandAll = (expand: boolean) => {
    const next: Record<number, boolean> = {};
    const nextCh: Record<number, boolean> = {};
    subjects.forEach((s) => {
      next[s.id] = expand;
      (s.chapters || []).forEach((ch) => {
        nextCh[ch.id] = expand;
      });
    });
    setExpandedIds(next);
    setExpandedChapterIds(nextCh);
  };

  // Subject CRUD
  const handleCreateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newCode.trim()) return;
    setIsSavingSubj(true);
    try {
      const res = await fetch("/api/admin/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          code: newCode.trim().toUpperCase(),
          description: newDesc.trim()
        })
      });
      const data = (await res.json()) as any;
      if (!res.ok) throw new Error(data?.error || "Failed to create subject");
      setNewName("");
      setNewCode("");
      setNewDesc("");
      await refreshSubjects();
      if (data?.id) {
        setExpandedIds((prev) => ({ ...prev, [Number(data.id)]: true }));
      }
      showNotice("Subject created.");
    } catch (err: any) {
      showNotice(err.message, "error");
    } finally {
      setIsSavingSubj(false);
    }
  };

  const startEditSubject = (s: SubjectRecord) => {
    setEditingSubjectId(s.id);
    setEditSubjName(s.name);
    setEditSubjCode(s.code);
    setEditSubjDesc(s.description || "");
  };

  const handleSaveSubjectEdit = async (id: number) => {
    if (!editSubjName.trim() || !editSubjCode.trim()) return;
    try {
      const res = await fetch("/api/admin/subjects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          name: editSubjName.trim(),
          code: editSubjCode.trim().toUpperCase(),
          description: editSubjDesc.trim(),
          is_active: 1
        })
      });
      const data = (await res.json()) as any;
      if (!res.ok) throw new Error(data?.error || "Failed to update subject");
      setEditingSubjectId(null);
      await refreshSubjects();
      showNotice("Subject updated.");
    } catch (err: any) {
      showNotice(err.message, "error");
    }
  };

  const handleDeleteSubject = async (id: number) => {
    if (!confirm("Delete this subject and all its units/chapters? Existing questions will remain in the bank.")) return;
    try {
      const res = await fetch(`/api/admin/subjects?id=${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete subject");
      await refreshSubjects();
      showNotice("Subject deleted.");
    } catch (err: any) {
      showNotice(err.message, "error");
    }
  };

  // Chapter CRUD
  const openAddChapter = (s: SubjectRecord) => {
    setExpandedIds((prev) => ({ ...prev, [s.id]: true }));
    setAddingChapSubjectId(s.id);
    setChapNum((s.chapters?.length || 0) + 1);
    setChapTitle("");
    setChapSummary("");
  };

  const handleCreateChapter = async (e: React.FormEvent, subjectId: number) => {
    e.preventDefault();
    if (!chapTitle.trim()) return;
    setIsSavingChap(true);
    try {
      const res = await fetch(`/api/admin/subjects/${subjectId}/chapters`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chapter_number: chapNum || 1,
          title: chapTitle.trim(),
          summary: chapSummary.trim()
        })
      });
      const data = (await res.json()) as any;
      if (!res.ok) throw new Error(data?.error || "Failed to create unit/chapter");
      setAddingChapSubjectId(null);
      setChapTitle("");
      setChapSummary("");
      await refreshSubjects();
      showNotice("Unit / Chapter added.");
    } catch (err: any) {
      showNotice(err.message, "error");
    } finally {
      setIsSavingChap(false);
    }
  };

  const startEditChapter = (ch: ChapterRecord) => {
    setEditingChapId(ch.id);
    setEditChapNum(ch.chapter_number);
    setEditChapTitle(ch.title);
    setEditChapSummary(ch.summary || "");
  };

  const handleSaveChapterEdit = async (subjectId: number, chapterId: number) => {
    if (!editChapTitle.trim()) return;
    try {
      const res = await fetch(`/api/admin/subjects/${subjectId}/chapters`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chapter_id: chapterId,
          chapter_number: editChapNum || 1,
          title: editChapTitle.trim(),
          summary: editChapSummary.trim()
        })
      });
      const data = (await res.json()) as any;
      if (!res.ok) throw new Error(data?.error || "Failed to update chapter");
      setEditingChapId(null);
      await refreshSubjects();
      showNotice("Unit / Chapter updated.");
    } catch (err: any) {
      showNotice(err.message, "error");
    }
  };

  const handleDeleteChapter = async (subjectId: number, chapterId: number) => {
    if (!confirm("Delete this unit/chapter?")) return;
    try {
      const res = await fetch(
        `/api/admin/subjects/${subjectId}/chapters?chapter_id=${chapterId}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Failed to delete chapter");
      await refreshSubjects();
      showNotice("Unit / Chapter deleted.");
    } catch (err: any) {
      showNotice(err.message, "error");
    }
  };

  return (
    <div className="space-y-4 w-full">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 font-heading flex items-center gap-2.5">
            <FolderTree className="w-7 h-7 text-blue-600" />
            <span>Subjects &amp; Units Hierarchy Tree</span>
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage the academic tree: <strong>Subject ➔ Unit / Chapter</strong>. Assign subjects to Courses and link questions to Units.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => expandAll(true)}
            className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
          >
            Expand All
          </button>
          <button
            type="button"
            onClick={() => expandAll(false)}
            className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
          >
            Collapse All
          </button>
          <Link
            href="/admin/question-bank"
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold flex items-center gap-1.5 transition shadow-xs"
          >
            <Database className="w-4 h-4 text-blue-400" />
            <span>Question Bank</span>
          </Link>
        </div>
      </div>

      {/* Add Subject Bar */}
      <form
        onSubmit={handleCreateSubject}
        className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-3 space-y-1">
          <label className="text-xs font-bold text-slate-600 uppercase">New Subject Name *</label>
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. Chemistry"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <div className="md:col-span-2 space-y-1">
          <label className="text-xs font-bold text-slate-600 uppercase">Code *</label>
          <input
            type="text"
            required
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="e.g. CHEM"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono font-bold uppercase bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <div className="md:col-span-5 space-y-1">
          <label className="text-xs font-bold text-slate-600 uppercase">Description</label>
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Organic, Inorganic & Physical Chemistry"
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={isSavingSubj}
            className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>Add Subject</span>
          </button>
        </div>
      </form>

      {/* Hierarchical Tree Container */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs divide-y divide-slate-100">
        {subjects.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-400">
            No subjects found. Add your first Subject above to start building the curriculum tree.
          </div>
        ) : (
          subjects.map((subj) => {
            const isExpanded = !!expandedIds[subj.id];
            const isEditingSubj = editingSubjectId === subj.id;

            return (
              <div key={subj.id} className="p-4 sm:p-5 transition hover:bg-slate-50/40">
                {/* Parent Subject Tree Node */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleExpand(subj.id)}
                      className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-600 hover:text-blue-700 flex items-center justify-center transition cursor-pointer shrink-0"
                      title={isExpanded ? "Collapse Units" : "Expand Units"}
                    >
                      {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>

                    {isEditingSubj ? (
                      <div className="flex flex-wrap items-center gap-2 flex-1">
                        <input
                          type="text"
                          value={editSubjCode}
                          onChange={(e) => setEditSubjCode(e.target.value)}
                          className="w-24 px-2.5 py-1.5 rounded-lg border border-blue-300 text-sm font-mono font-bold uppercase bg-white"
                          placeholder="CODE"
                        />
                        <input
                          type="text"
                          value={editSubjName}
                          onChange={(e) => setEditSubjName(e.target.value)}
                          className="w-48 px-2.5 py-1.5 rounded-lg border border-blue-300 text-sm font-bold bg-white"
                          placeholder="Subject Name"
                        />
                        <input
                          type="text"
                          value={editSubjDesc}
                          onChange={(e) => setEditSubjDesc(e.target.value)}
                          className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg border border-blue-300 text-sm bg-white"
                          placeholder="Description"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveSubjectEdit(subj.id)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingSubjectId(null)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-white font-mono text-xs font-bold shrink-0">
                          {subj.code}
                        </span>
                        <h2 className="text-base sm:text-lg font-black text-slate-900 truncate">
                          {subj.name}
                        </h2>
                        {subj.description && (
                          <span className="text-sm text-slate-500 hidden md:inline truncate">
                            — {subj.description}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {!isEditingSubj && (
                    <div className="flex items-center gap-2 flex-wrap shrink-0">
                      <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold">
                        {subj.chapters?.length || 0} Units
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                        {subj.question_count || 0} Qs
                      </span>

                      <button
                        type="button"
                        onClick={() => openAddChapter(subj)}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1 transition cursor-pointer shadow-2xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Unit / Chapter</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => startEditSubject(subj)}
                        className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition cursor-pointer"
                        title="Edit Subject"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteSubject(subj.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                        title="Delete Subject"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Nested Units / Chapters Tree Branch */}
                {isExpanded && (
                  <div className="mt-3 ml-3.5 pl-5 border-l-2 border-indigo-200 space-y-2">
                    {/* Inline Add Chapter Row */}
                    {addingChapSubjectId === subj.id && (
                      <form
                        onSubmit={(e) => handleCreateChapter(e, subj.id)}
                        className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                      >
                        <div className="sm:col-span-2">
                          <input
                            type="number"
                            min={1}
                            value={chapNum}
                            onChange={(e) => setChapNum(Number(e.target.value))}
                            placeholder="Unit #"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-indigo-300 text-sm font-mono font-bold bg-white"
                          />
                        </div>
                        <div className="sm:col-span-4">
                          <input
                            type="text"
                            required
                            value={chapTitle}
                            onChange={(e) => setChapTitle(e.target.value)}
                            placeholder="Unit / Chapter Title *"
                            className="w-full px-3 py-1.5 rounded-lg border border-indigo-300 text-sm font-semibold bg-white"
                          />
                        </div>
                        <div className="sm:col-span-4">
                          <input
                            type="text"
                            value={chapSummary}
                            onChange={(e) => setChapSummary(e.target.value)}
                            placeholder="Summary / Key topics"
                            className="w-full px-3 py-1.5 rounded-lg border border-indigo-300 text-sm bg-white"
                          />
                        </div>
                        <div className="sm:col-span-2 flex items-center gap-1.5">
                          <button
                            type="submit"
                            disabled={isSavingChap}
                            className="flex-1 py-1.5 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setAddingChapSubjectId(null)}
                            className="py-1.5 px-2.5 rounded-lg bg-white border border-slate-300 text-slate-600 text-xs font-bold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Existing Units / Chapters */}
                    {subj.chapters.length === 0 ? (
                      <div className="py-2 text-xs text-slate-400 italic">
                        No units or chapters under {subj.name} yet. Click &ldquo;+ Add Unit / Chapter&rdquo; above.
                      </div>
                    ) : (
                      subj.chapters.map((ch) => {
                        const isEditingCh = editingChapId === ch.id;
                        const topics = ch.topics || [];
                        const hasTopics = topics.length > 0;
                        const isChExpanded = !!expandedChapterIds[ch.id];
                        return (
                          <div key={ch.id} className="space-y-1.5">
                            <div
                              className="relative flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl border border-slate-200/90 bg-slate-50/70 hover:bg-white transition"
                            >
                              {/* Tree branch horizontal tick */}
                              <span className="absolute -left-5 top-1/2 w-4 h-0.5 bg-indigo-200" />

                              {isEditingCh ? (
                                <div className="flex flex-wrap items-center gap-2 flex-1">
                                  <input
                                    type="number"
                                    min={1}
                                    value={editChapNum}
                                    onChange={(e) => setEditChapNum(Number(e.target.value))}
                                    className="w-20 px-2.5 py-1.5 rounded-lg border border-indigo-300 text-sm font-mono font-bold bg-white"
                                  />
                                  <input
                                    type="text"
                                    value={editChapTitle}
                                    onChange={(e) => setEditChapTitle(e.target.value)}
                                    className="w-64 px-2.5 py-1.5 rounded-lg border border-indigo-300 text-sm font-bold bg-white"
                                  />
                                  <input
                                    type="text"
                                    value={editChapSummary}
                                    onChange={(e) => setEditChapSummary(e.target.value)}
                                    className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg border border-indigo-300 text-sm bg-white"
                                    placeholder="Summary"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => handleSaveChapterEdit(subj.id, ch.id)}
                                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                                  >
                                    <Check className="w-3.5 h-3.5" /> Save
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingChapId(null)}
                                    className="px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <>
                                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                    {hasTopics && (
                                      <button
                                        type="button"
                                        onClick={() => toggleChapterExpand(ch.id)}
                                        className="w-6 h-6 rounded-md bg-white border border-slate-200 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 flex items-center justify-center transition cursor-pointer shrink-0"
                                        title={isChExpanded ? "Collapse Topics" : "Expand Topics"}
                                      >
                                        {isChExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                                      </button>
                                    )}
                                    <span className="px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-800 font-mono text-xs font-black shrink-0">
                                      {hasTopics || ch.subtype_code ? `Chapter ${ch.chapter_number}` : `Unit ${ch.chapter_number}`}
                                    </span>
                                    <div className="min-w-0">
                                      <h4 className="text-sm font-bold text-slate-900 truncate">
                                        {ch.title}
                                        {ch.title_ur && (
                                          <span dir="rtl" className="font-urdu text-base text-slate-600 font-normal ml-2">
                                            ({ch.title_ur})
                                          </span>
                                        )}
                                      </h4>
                                      {ch.summary && (
                                        <p className="text-xs text-slate-500 truncate">{ch.summary}</p>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                                    {hasTopics && (
                                      <span className="text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-2.5 py-1 rounded-lg">
                                        {topics.length} Topics
                                      </span>
                                    )}
                                    {ch.direction_group_code && learningMap[ch.direction_group_code] && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setShowCheckpointAnswer(false);
                                          setActiveLearningUnit({
                                            title: ch.title,
                                            direction_group_code: ch.direction_group_code,
                                            learning: learningMap[ch.direction_group_code!],
                                          });
                                        }}
                                        className="text-xs font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2.5 py-1 rounded-lg transition cursor-pointer"
                                        title="View bilingual learning notes, teaching topics, worked examples, and checkpoint"
                                      >
                                        Notes ({learningMap[ch.direction_group_code].topics?.length || 0}) &amp; Examples ({learningMap[ch.direction_group_code].examples?.length || 0})
                                      </button>
                                    )}
                                    <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                                      {ch.question_count || 0} Questions
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => startEditChapter(ch)}
                                      className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition cursor-pointer"
                                      title="Edit Unit / Chapter"
                                    >
                                      <Edit3 className="w-4 h-4" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteChapter(subj.id, ch.id)}
                                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                      title="Delete Unit / Chapter"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>

                            {/* Level 3: Nested Topics (Direction Groups) under Chapter */}
                            {hasTopics && isChExpanded && (
                              <div className="ml-6 pl-4 border-l-2 border-teal-200 space-y-1.5">
                                {topics.map((tp) => {
                                  const hasNotes = tp.direction_group_code && learningMap[tp.direction_group_code];
                                  return (
                                    <div
                                      key={tp.id}
                                      className="relative flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200/80 bg-white hover:border-teal-300 transition"
                                    >
                                      <span className="absolute -left-4 top-1/2 w-3 h-0.5 bg-teal-200" />
                                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                        <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 font-mono text-[11px] font-black shrink-0">
                                          Topic {tp.topic_number}
                                        </span>
                                        <div className="min-w-0">
                                          <div className="text-xs sm:text-sm font-bold text-slate-800 truncate">
                                            {tp.title}
                                            {tp.title_ur && (
                                              <span dir="rtl" className="font-urdu text-sm text-slate-600 font-normal ml-2">
                                                ({tp.title_ur})
                                              </span>
                                            )}
                                          </div>
                                          {tp.summary && (
                                            <p className="text-[11px] text-slate-500 truncate">{tp.summary}</p>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-2 shrink-0">
                                        {hasNotes && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setShowCheckpointAnswer(false);
                                              setActiveLearningUnit({
                                                title: tp.title,
                                                direction_group_code: tp.direction_group_code,
                                                learning: learningMap[tp.direction_group_code!],
                                              });
                                            }}
                                            className="text-[11px] font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2.5 py-1 rounded-lg transition cursor-pointer"
                                          >
                                            Notes ({learningMap[tp.direction_group_code!].topics?.length || 0}) &amp; Examples ({learningMap[tp.direction_group_code!].examples?.length || 0})
                                          </button>
                                        )}
                                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                                          {tp.question_count || 0} Questions
                                        </span>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Learning Notes & Worked Examples Modal for Syllabus-Linked Units */}
      {activeLearningUnit && (() => {
        const { title, direction_group_code, learning } = activeLearningUnit;
        const parseArr = (raw: any): string[] => {
          try {
            const p = typeof raw === "string" ? JSON.parse(raw) : raw;
            return Array.isArray(p) ? p.map(String) : [];
          } catch {
            return [];
          }
        };
        const rulesEn = parseArr(learning.rules_json_en);
        const rulesUr = parseArr(learning.rules_json_ur);
        const pitEn = parseArr(learning.pitfalls_json_en);
        const pitUr = parseArr(learning.pitfalls_json_ur);

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setActiveLearningUnit(null)}
          >
            <div
              className="bg-white w-full max-w-4xl max-h-[90vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-teal-700 bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                    {learning.curriculum_id || direction_group_code} • {learning.sub_title_en}
                  </span>
                  <h3 className="text-base sm:text-lg font-extrabold text-slate-900 mt-1">
                    {title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveLearningUnit(null)}
                  className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-6 space-y-5 text-sm">
                <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                  <div className="text-xs font-extrabold uppercase text-indigo-800">Directions / ہدایات</div>
                  <p className="text-indigo-950 font-medium">{learning.directions_en}</p>
                  {learning.directions_ur && (
                    <p dir="rtl" className="font-urdu text-lg text-indigo-950 leading-loose">
                      {learning.directions_ur}
                    </p>
                  )}
                </div>

                {(rulesEn.length > 0 || pitEn.length > 0) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {rulesEn.length > 0 && (
                      <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                        <div className="text-xs font-extrabold uppercase text-slate-700">Key Rules</div>
                        <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700">
                          {rulesEn.map((r, i) => <li key={i}>{r}</li>)}
                        </ul>
                        {rulesUr.length > 0 && (
                          <ul dir="rtl" className="list-disc pr-4 space-y-1 font-urdu text-base text-slate-800 pt-2 border-t border-slate-200">
                            {rulesUr.map((r, i) => <li key={i}>{r}</li>)}
                          </ul>
                        )}
                      </div>
                    )}
                    {pitEn.length > 0 && (
                      <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
                        <div className="text-xs font-extrabold uppercase text-amber-800">Common Pitfall</div>
                        {pitEn.map((p, i) => <p key={i} className="text-xs text-amber-950">{p}</p>)}
                        {pitUr.map((p, i) => <p key={i} dir="rtl" className="font-urdu text-base text-amber-900">{p}</p>)}
                      </div>
                    )}
                  </div>
                )}

                {(learning.references || []).map((ref: any) => {
                  let payload: any = {};
                  try { payload = JSON.parse(ref.payload_json || "{}"); } catch {}
                  const rows = Array.isArray(payload.rows) ? payload.rows : [];
                  const affixList = Array.isArray(payload) ? payload : [];
                  return (
                    <div key={ref.reference_id} className="p-4 rounded-2xl bg-slate-900 text-white space-y-2">
                      <div className="text-xs font-bold text-amber-400">{ref.title_en}</div>
                      {rows.length > 0 && (
                        <div dir="ltr" className="overflow-x-auto pb-1">
                          <div className="flex flex-col items-center gap-1 min-w-max mx-auto">
                            {rows.map((row: any[], rIdx: number) => (
                              <div key={rIdx} className="flex items-center gap-1">
                                {row.map((cell, cIdx) => (
                                  <span key={cIdx} className="w-7 h-6 rounded bg-slate-800 border border-slate-700 text-[10px] font-mono font-bold flex items-center justify-center">
                                    {String(cell)}
                                  </span>
                                ))}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {ref.asset_type === "affix_table" && affixList.length > 0 && (
                        <div className="overflow-x-auto max-h-56 rounded-xl border border-slate-700">
                          <table className="w-full text-left text-[11px]">
                            <thead className="bg-slate-800 text-amber-300 sticky top-0">
                              <tr>
                                <th className="px-2.5 py-1.5">Kind</th>
                                <th className="px-2.5 py-1.5">Segment</th>
                                <th className="px-2.5 py-1.5">Meaning</th>
                                <th className="px-2.5 py-1.5">Examples</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-800">
                              {affixList.map((row: any, idx: number) => (
                                <tr key={idx}>
                                  <td className="px-2.5 py-1 uppercase text-slate-400">{row.kind}</td>
                                  <td className="px-2.5 py-1 font-mono font-bold text-white">{row.segment}</td>
                                  <td className="px-2.5 py-1 text-slate-300">{row.meaning}</td>
                                  <td className="px-2.5 py-1 font-mono text-emerald-300">{row.examples}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  );
                })}

                {(learning.topics || []).length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-xs font-extrabold uppercase text-slate-700">
                      Detailed Teaching Subtopics ({learning.topics.length})
                    </div>
                    <div className="grid grid-cols-1 gap-2.5">
                      {learning.topics.map((tp: any) => (
                        <div key={tp.topic_id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-extrabold text-slate-900">
                              <span className="font-mono text-indigo-600 mr-1.5">{tp.topic_id}</span>
                              {tp.title_en}
                            </span>
                            {tp.title_ur && (
                              <span dir="rtl" className="font-urdu text-base text-slate-700">{tp.title_ur}</span>
                            )}
                          </div>
                          <p className="text-slate-700"><span className="font-bold text-slate-900">Concept:</span> {tp.concept_en}</p>
                          {tp.concept_ur && <p dir="rtl" className="font-urdu text-base text-slate-700">{tp.concept_ur}</p>}
                          {tp.demo_en && (
                            <p className="text-emerald-800 bg-emerald-50/70 px-2.5 py-1 rounded-lg border border-emerald-200 font-mono">
                              <span className="font-sans font-bold">Demo:</span> {tp.demo_en}
                            </p>
                          )}
                          {tp.demo_ur && <p dir="rtl" className="font-urdu text-base text-emerald-900">{tp.demo_ur}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="text-xs font-extrabold uppercase text-slate-700">
                    Worked Examples ({learning.examples?.length || 0})
                  </div>
                  {(learning.examples || []).map((ex: any, eIdx: number) => (
                    <div key={ex.example_id} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
                      <div className="font-extrabold text-indigo-700">
                        Example {eIdx + 1}: <span dir="ltr" className="font-mono text-slate-900">{ex.stimulus_en}</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(ex.options || []).map((o: any) => {
                          const isCorr = o.option_key === ex.correct_option_key;
                          return (
                            <div
                              key={o.option_id}
                              className={`px-3 py-2 rounded-xl border flex items-center gap-2 font-semibold ${
                                isCorr ? "bg-emerald-50 border-emerald-400 text-emerald-900" : "bg-white border-slate-200 text-slate-700"
                              }`}
                            >
                              <span className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${isCorr ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600"}`}>
                                {o.option_key}
                              </span>
                              <span>{o.label_en}</span>
                            </div>
                          );
                        })}
                      </div>
                      {ex.explanation_en && (
                        <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-slate-700 space-y-1">
                          <div><span className="font-bold text-amber-900">Explanation:</span> {ex.explanation_en}</div>
                          {ex.explanation_ur && (
                            <div dir="rtl" className="font-urdu text-base text-slate-800">{ex.explanation_ur}</div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {learning.checkpoint && (() => {
                  const cp = learning.checkpoint;
                  let cpOpts: { key: string; text: string }[] = [];
                  try { cpOpts = JSON.parse(cp.options_json || "[]"); } catch {}
                  return (
                    <div className="p-4 rounded-2xl bg-violet-50/70 border border-violet-200 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold uppercase text-violet-900">
                          Independent Mastery Checkpoint ({cp.unit_code})
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowCheckpointAnswer((v) => !v)}
                          className="px-2.5 py-1 rounded-lg bg-violet-700 hover:bg-violet-800 text-white text-[11px] font-bold cursor-pointer"
                        >
                          {showCheckpointAnswer ? "Hide Answer Key" : "Reveal Answer Key"}
                        </button>
                      </div>
                      <p className="font-semibold text-slate-900">{cp.prompt_en}</p>
                      {cp.prompt_ur && <p dir="rtl" className="font-urdu text-base text-slate-800">{cp.prompt_ur}</p>}
                      {cp.stimulus_text && (
                        <pre dir="ltr" className="p-2.5 rounded-xl bg-white border border-violet-200 font-mono text-slate-900 whitespace-pre-wrap">
                          {cp.stimulus_text}
                        </pre>
                      )}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {cpOpts.map((o) => {
                          const isCorr = showCheckpointAnswer && o.key === cp.correct_option_key;
                          return (
                            <div
                              key={o.key}
                              className={`px-3 py-2 rounded-xl border flex items-center gap-2 font-semibold ${
                                isCorr ? "bg-emerald-50 border-emerald-400 text-emerald-900" : "bg-white border-violet-200 text-slate-700"
                              }`}
                            >
                              <span className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${isCorr ? "bg-emerald-600 text-white" : "bg-violet-100 text-violet-700"}`}>
                                {o.key}
                              </span>
                              <span>{o.text}</span>
                            </div>
                          );
                        })}
                      </div>
                      {showCheckpointAnswer && (
                        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-slate-800 space-y-1">
                          <div><span className="font-bold text-emerald-900">Answer ({cp.correct_option_key}):</span> {cp.explanation_en}</div>
                          {cp.explanation_ur && <div dir="rtl" className="font-urdu text-base text-emerald-950">{cp.explanation_ur}</div>}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        );
      })()}

      {notice && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-2xl shadow-xl border flex items-center gap-2 text-sm font-bold ${
            notice.type === "success"
              ? "bg-slate-900 text-white border-slate-700"
              : "bg-rose-600 text-white border-rose-500"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          ) : (
            <AlertCircle className="w-4 h-4 text-white" />
          )}
          <span>{notice.text}</span>
        </div>
      )}
    </div>
  );
}
