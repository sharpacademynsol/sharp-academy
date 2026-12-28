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
  FolderTree,
  ArrowLeft,
  ArrowRight,
  PanelLeftClose,
  PanelLeftOpen,
  Languages,
  Sparkles,
  FileText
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
  const [learningMapState, setLearningMapState] = useState<Record<string, any>>(learningMap);
  const [activeLearningUnit, setActiveLearningUnit] = useState<{ title: string; direction_group_code?: string | null; learning: any; subjectId?: number } | null>(null);
  const [showCheckpointAnswer, setShowCheckpointAnswer] = useState(false);
  const [readerLangMode, setReaderLangMode] = useState<"bilingual" | "en" | "ur">("bilingual");
  const [showReaderSidebar, setShowReaderSidebar] = useState(true);
  const [isEditingGroupMeta, setIsEditingGroupMeta] = useState(false);
  const [groupEditForm, setGroupEditForm] = useState<{
    directions_en: string;
    directions_ur: string;
    prompt_en: string;
    prompt_ur: string;
    rules_en: string;
    rules_ur: string;
    pitfalls_en: string;
    pitfalls_ur: string;
  }>({
    directions_en: "",
    directions_ur: "",
    prompt_en: "",
    prompt_ur: "",
    rules_en: "",
    rules_ur: "",
    pitfalls_en: "",
    pitfalls_ur: "",
  });
  const [editingTopicForm, setEditingTopicForm] = useState<{
    topic_id?: string;
    title_en: string;
    title_ur: string;
    concept_en: string;
    concept_ur: string;
    demo_en: string;
    demo_ur: string;
  } | null>(null);
  const [editingExampleForm, setEditingExampleForm] = useState<{
    example_id?: string;
    stimulus_en: string;
    stimulus_ur: string;
    optA: string;
    optB: string;
    optC: string;
    optD: string;
    optE: string;
    correct_option_key: string;
    explanation_en: string;
    explanation_ur: string;
    problem_images: string[];
  } | null>(null);
  const [isSavingContent, setIsSavingContent] = useState(false);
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
                                    {ch.direction_group_code && learningMapState[ch.direction_group_code] && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setShowCheckpointAnswer(false);
                                          setActiveLearningUnit({
                                            title: ch.title,
                                            direction_group_code: ch.direction_group_code,
                                            learning: learningMapState[ch.direction_group_code!],
                                          });
                                        }}
                                        className="text-xs font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2.5 py-1 rounded-lg transition cursor-pointer"
                                        title="View bilingual learning notes, teaching topics, worked examples, and checkpoint"
                                      >
                                        Notes ({learningMapState[ch.direction_group_code].topics?.length || 0}) &amp; Examples ({learningMapState[ch.direction_group_code].examples?.length || 0})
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
                                  const hasNotes = tp.direction_group_code && learningMapState[tp.direction_group_code];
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
                                                learning: learningMapState[tp.direction_group_code!],
                                              });
                                            }}
                                            className="text-[11px] font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2.5 py-1 rounded-lg transition cursor-pointer"
                                          >
                                            Notes ({learningMapState[tp.direction_group_code!].topics?.length || 0}) &amp; Examples ({learningMapState[tp.direction_group_code!].examples?.length || 0})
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
          <div className="fixed inset-0 z-50 bg-slate-100 flex flex-col overflow-hidden">
            {/* Top LMS Reader Bar */}
            <header className="px-4 sm:px-6 py-3 bg-slate-900 text-white border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-sm">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveLearningUnit(null)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back to Curriculum</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowReaderSidebar((v) => !v)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer shrink-0"
                  title={showReaderSidebar ? "Hide Curriculum Sidebar" : "Show Curriculum Sidebar"}
                >
                  {showReaderSidebar ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-teal-300 bg-teal-500/20 px-2 py-0.5 rounded border border-teal-400/30">
                      {learning.curriculum_id || direction_group_code} • {learning.sub_title_en}
                    </span>
                  </div>
                  <h3 className="text-sm sm:text-base font-extrabold text-white truncate mt-0.5">
                    {title}
                    {learning.title_ur && (
                      <span dir="rtl" className="font-urdu text-base text-slate-300 font-normal ml-2">
                        ({learning.title_ur})
                      </span>
                    )}
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* Language Switcher */}
                <div className="flex items-center bg-slate-800 p-1 rounded-xl border border-slate-700 text-[11px] font-bold">
                  <Languages className="w-3.5 h-3.5 text-slate-400 mx-1.5" />
                  {(["bilingual", "en", "ur"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setReaderLangMode(mode)}
                      className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                        readerLangMode === mode
                          ? "bg-teal-600 text-white shadow-xs"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      {mode === "bilingual" ? "Bilingual" : mode === "en" ? "English" : "اردو"}
                    </button>
                  ))}
                </div>

                {(() => {
                  const flatUnits: Array<{ title: string; code: string; learning: any }> = [];
                  subjects.forEach((s) => {
                    (s.chapters || []).forEach((ch) => {
                      if (ch.direction_group_code && learningMapState[ch.direction_group_code]) {
                        flatUnits.push({ title: ch.title, code: ch.direction_group_code, learning: learningMapState[ch.direction_group_code] });
                      }
                      (ch.topics || []).forEach((tp) => {
                        if (tp.direction_group_code && learningMapState[tp.direction_group_code]) {
                          flatUnits.push({ title: tp.title, code: tp.direction_group_code, learning: learningMapState[tp.direction_group_code] });
                        }
                      });
                    });
                  });
                  const curIdx = flatUnits.findIndex((u) => u.code === direction_group_code);
                  const prevU = curIdx > 0 ? flatUnits[curIdx - 1] : null;
                  const nextU = curIdx >= 0 && curIdx < flatUnits.length - 1 ? flatUnits[curIdx + 1] : null;
                  return (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!prevU}
                        onClick={() => {
                          if (!prevU) return;
                          setShowCheckpointAnswer(false);
                          setActiveLearningUnit({ title: prevU.title, direction_group_code: prevU.code, learning: prevU.learning });
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>Prev</span>
                      </button>
                      <button
                        type="button"
                        disabled={!nextU}
                        onClick={() => {
                          if (!nextU) return;
                          setShowCheckpointAnswer(false);
                          setActiveLearningUnit({ title: nextU.title, direction_group_code: nextU.code, learning: nextU.learning });
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <span>Next</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })()}
              </div>
            </header>

            {/* Full-Viewport Split Workspace */}
            <div className="flex-1 min-h-0 flex overflow-hidden">
              {/* Left Curriculum Sidebar */}
              {showReaderSidebar && (
                <aside className="w-80 lg:w-96 bg-white border-r border-slate-200 flex flex-col shrink-0 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/80 flex items-center justify-between">
                    <span className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4 text-teal-600" />
                      <span>Course Curriculum</span>
                    </span>
                    <span className="text-[11px] font-bold text-slate-500">
                      {Object.keys(learningMap).length} Lectures
                    </span>
                  </div>
                  <div className="flex-1 overflow-y-auto overscroll-contain p-3 space-y-3">
                    {subjects
                      .filter((s) => (s.chapters || []).some((ch) => (ch.direction_group_code && learningMapState[ch.direction_group_code]) || (ch.topics || []).some((tp) => tp.direction_group_code && learningMapState[tp.direction_group_code])))
                      .map((subj) => (
                        <div key={subj.id} className="space-y-1.5">
                          <div className="px-2 py-1 text-[11px] font-black uppercase tracking-wider text-slate-500">
                            {subj.code} — {subj.name}
                          </div>
                          {(subj.chapters || []).map((ch) => {
                            const chTopics = (ch.topics || []).filter((tp) => tp.direction_group_code && learningMapState[tp.direction_group_code]);
                            const chDirect = ch.direction_group_code && learningMapState[ch.direction_group_code];
                            if (chTopics.length === 0 && !chDirect) return null;
                            return (
                              <div key={ch.id} className="space-y-1">
                                <div className="px-2.5 py-1.5 rounded-lg bg-slate-100/80 text-xs font-extrabold text-slate-800 flex items-center justify-between gap-2">
                                  <span className="truncate">Ch {ch.chapter_number}. {ch.title}</span>
                                  <span className="text-[10px] text-slate-500 shrink-0">{chTopics.length || 1}</span>
                                </div>
                                {chDirect && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setShowCheckpointAnswer(false);
                                      setActiveLearningUnit({
                                        title: ch.title,
                                        direction_group_code: ch.direction_group_code,
                                        learning: learningMapState[ch.direction_group_code!],
                                      });
                                    }}
                                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold transition flex items-center justify-between gap-2 cursor-pointer ${
                                      direction_group_code === ch.direction_group_code
                                        ? "bg-teal-600 text-white shadow-xs"
                                        : "text-slate-700 hover:bg-teal-50 hover:text-teal-900"
                                    }`}
                                  >
                                    <span className="truncate">{ch.title}</span>
                                  </button>
                                )}
                                <div className="pl-2 space-y-0.5">
                                  {chTopics.map((tp) => {
                                    const isActive = direction_group_code === tp.direction_group_code;
                                    return (
                                      <button
                                        key={tp.id}
                                        type="button"
                                        onClick={() => {
                                          setShowCheckpointAnswer(false);
                                          setActiveLearningUnit({
                                            title: tp.title,
                                            direction_group_code: tp.direction_group_code,
                                            learning: learningMapState[tp.direction_group_code!],
                                          });
                                        }}
                                        className={`w-full text-left px-2.5 py-2 rounded-xl text-xs transition flex items-center justify-between gap-2 cursor-pointer ${
                                          isActive
                                            ? "bg-teal-600 text-white font-bold shadow-xs"
                                            : "text-slate-700 hover:bg-slate-100 font-medium"
                                        }`}
                                      >
                                        <span className="truncate">{tp.topic_number}. {tp.title}</span>
                                        <span className={`text-[10px] px-1.5 py-0.5 rounded shrink-0 ${isActive ? "bg-teal-500 text-white" : "bg-slate-100 text-slate-500"}`}>
                                          {tp.question_count || 0}Q
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                  </div>
                </aside>
              )}

              {/* Main Full-Width Lecture Content Area */}
              <div className="flex-1 min-w-0 overflow-y-auto overscroll-contain p-5 sm:p-8">
                <div className="w-full max-w-7xl mx-auto space-y-6 text-sm pb-10">
                  {/* Directions & Prompt */}
                  <div className="p-5 sm:p-6 rounded-2xl bg-white border-2 border-indigo-200 shadow-2xs space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-black uppercase tracking-wider text-indigo-800 flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-indigo-600" />
                        <span>Directions / ہدایات</span>
                      </span>
                      <div className="flex items-center gap-2 flex-wrap">
                        {learning.prompt_en && !isEditingGroupMeta && (
                          <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg border border-indigo-200">
                            Prompt: {learning.prompt_en}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditingGroupMeta) {
                              setIsEditingGroupMeta(false);
                            } else {
                              setGroupEditForm({
                                directions_en: learning.directions_en || "",
                                directions_ur: learning.directions_ur || "",
                                prompt_en: learning.prompt_en || "",
                                prompt_ur: learning.prompt_ur || "",
                                rules_en: rulesEn.join("\n"),
                                rules_ur: rulesUr.join("\n"),
                                pitfalls_en: pitEn.join("\n"),
                                pitfalls_ur: pitUr.join("\n"),
                              });
                              setIsEditingGroupMeta(true);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{isEditingGroupMeta ? "Cancel Edit" : "Edit Directions & Rules"}</span>
                        </button>
                      </div>
                    </div>

                    {isEditingGroupMeta ? (
                      <div className="space-y-3 pt-2 border-t border-indigo-100">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-600 uppercase">Directions (English)</label>
                            <textarea
                              rows={3}
                              value={groupEditForm.directions_en}
                              onChange={(e) => setGroupEditForm({ ...groupEditForm, directions_en: e.target.value })}
                              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-600 uppercase">Directions (Urdu)</label>
                            <textarea
                              rows={3}
                              dir="rtl"
                              value={groupEditForm.directions_ur}
                              onChange={(e) => setGroupEditForm({ ...groupEditForm, directions_ur: e.target.value })}
                              className="w-full px-3 py-2 text-base font-urdu border border-slate-300 rounded-xl"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-600 uppercase">Prompt (English)</label>
                            <input
                              type="text"
                              value={groupEditForm.prompt_en}
                              onChange={(e) => setGroupEditForm({ ...groupEditForm, prompt_en: e.target.value })}
                              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-600 uppercase">Prompt (Urdu)</label>
                            <input
                              type="text"
                              dir="rtl"
                              value={groupEditForm.prompt_ur}
                              onChange={(e) => setGroupEditForm({ ...groupEditForm, prompt_ur: e.target.value })}
                              className="w-full px-3 py-2 text-base font-urdu border border-slate-300 rounded-xl"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-600 uppercase">Key Rules (English — one per line)</label>
                            <textarea
                              rows={3}
                              value={groupEditForm.rules_en}
                              onChange={(e) => setGroupEditForm({ ...groupEditForm, rules_en: e.target.value })}
                              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-600 uppercase">Key Rules (Urdu — one per line)</label>
                            <textarea
                              rows={3}
                              dir="rtl"
                              value={groupEditForm.rules_ur}
                              onChange={(e) => setGroupEditForm({ ...groupEditForm, rules_ur: e.target.value })}
                              className="w-full px-3 py-2 text-base font-urdu border border-slate-300 rounded-xl"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-600 uppercase">Common Pitfalls (English — one per line)</label>
                            <textarea
                              rows={2}
                              value={groupEditForm.pitfalls_en}
                              onChange={(e) => setGroupEditForm({ ...groupEditForm, pitfalls_en: e.target.value })}
                              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-slate-600 uppercase">Common Pitfalls (Urdu — one per line)</label>
                            <textarea
                              rows={2}
                              dir="rtl"
                              value={groupEditForm.pitfalls_ur}
                              onChange={(e) => setGroupEditForm({ ...groupEditForm, pitfalls_ur: e.target.value })}
                              className="w-full px-3 py-2 text-base font-urdu border border-slate-300 rounded-xl"
                            />
                          </div>
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            disabled={isSavingContent}
                            onClick={async () => {
                              if (!direction_group_code) return;
                              setIsSavingContent(true);
                              try {
                                const rules_en = groupEditForm.rules_en.split("\n").map((s) => s.trim()).filter(Boolean);
                                const rules_ur = groupEditForm.rules_ur.split("\n").map((s) => s.trim()).filter(Boolean);
                                const pitfalls_en = groupEditForm.pitfalls_en.split("\n").map((s) => s.trim()).filter(Boolean);
                                const pitfalls_ur = groupEditForm.pitfalls_ur.split("\n").map((s) => s.trim()).filter(Boolean);
                                const res = await fetch("/api/admin/verbal-learning", {
                                  method: "PUT",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    action: "update_group",
                                    direction_group_code,
                                    directions_en: groupEditForm.directions_en,
                                    directions_ur: groupEditForm.directions_ur,
                                    prompt_en: groupEditForm.prompt_en,
                                    prompt_ur: groupEditForm.prompt_ur,
                                    rules_en,
                                    rules_ur,
                                    pitfalls_en,
                                    pitfalls_ur,
                                  }),
                                });
                                if (!res.ok) throw new Error("Failed to save");
                                const updatedLearning = {
                                  ...learning,
                                  directions_en: groupEditForm.directions_en,
                                  directions_ur: groupEditForm.directions_ur,
                                  prompt_en: groupEditForm.prompt_en,
                                  prompt_ur: groupEditForm.prompt_ur,
                                  rules_json_en: JSON.stringify(rules_en),
                                  rules_json_ur: JSON.stringify(rules_ur),
                                  pitfalls_json_en: JSON.stringify(pitfalls_en),
                                  pitfalls_json_ur: JSON.stringify(pitfalls_ur),
                                };
                                setLearningMapState((prev) => ({ ...prev, [direction_group_code]: updatedLearning }));
                                setActiveLearningUnit((prev) => (prev ? { ...prev, learning: updatedLearning } : null));
                                setIsEditingGroupMeta(false);
                                showNotice("Directions & rules saved.");
                              } catch {
                                showNotice("Failed to save directions.", "error");
                              } finally {
                                setIsSavingContent(false);
                              }
                            }}
                            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {isSavingContent ? "Saving..." : "Save Directions & Rules"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className={readerLangMode === "bilingual" ? "grid grid-cols-1 lg:grid-cols-2 gap-4 items-start" : ""}>
                        {readerLangMode !== "ur" && (
                          <p className="text-base text-slate-900 font-medium leading-relaxed">{learning.directions_en}</p>
                        )}
                        {readerLangMode !== "en" && learning.directions_ur && (
                          <p dir="rtl" className="font-urdu text-xl text-indigo-950 leading-loose bg-indigo-50/50 p-3.5 rounded-xl border border-indigo-100">
                            {learning.directions_ur}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Key Rules & Common Pitfalls */}
                  {(rulesEn.length > 0 || pitEn.length > 0) && (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                      {rulesEn.length > 0 && (
                        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3">
                          <div className="text-xs font-black uppercase tracking-wider text-slate-700">Key Rules &amp; Method / اصول و قواعد</div>
                          {readerLangMode !== "ur" && (
                            <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-700">
                              {rulesEn.map((r, i) => <li key={i}>{r}</li>)}
                            </ul>
                          )}
                          {readerLangMode !== "en" && rulesUr.length > 0 && (
                            <ul dir="rtl" className="list-disc pr-5 space-y-1.5 font-urdu text-lg text-slate-800 pt-3 border-t border-slate-100">
                              {rulesUr.map((r, i) => <li key={i}>{r}</li>)}
                            </ul>
                          )}
                        </div>
                      )}
                      {pitEn.length > 0 && (
                        <div className="p-5 rounded-2xl bg-amber-50/80 border border-amber-200 shadow-2xs space-y-3">
                          <div className="text-xs font-black uppercase tracking-wider text-amber-800">Common Pitfall / عام غلطی</div>
                          {readerLangMode !== "ur" && pitEn.map((p, i) => <p key={i} className="text-sm text-amber-950 font-medium">{p}</p>)}
                          {readerLangMode !== "en" && pitUr.map((p, i) => <p key={i} dir="rtl" className="font-urdu text-lg text-amber-900">{p}</p>)}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Reference Assets */}
                  {(learning.references || []).map((ref: any) => {
                    let payload: any = {};
                    try { payload = JSON.parse(ref.payload_json || "{}"); } catch {}
                    const rows = Array.isArray(payload.rows) ? payload.rows : [];
                    const affixList = Array.isArray(payload) ? payload : [];
                    return (
                      <div key={ref.reference_id} className="p-5 rounded-2xl bg-slate-900 text-white space-y-3 shadow-sm">
                        <div className="text-xs font-bold text-amber-400 uppercase tracking-wider">{ref.title_en}</div>
                        {rows.length > 0 && (
                          <div dir="ltr" className="overflow-x-auto pb-1">
                            <div className="flex flex-col items-center gap-1 min-w-max mx-auto">
                              {rows.map((row: any[], rIdx: number) => (
                                <div key={rIdx} className="flex items-center gap-1">
                                  {row.map((cell, cIdx) => (
                                    <span key={cIdx} className="w-8 h-7 rounded bg-slate-800 border border-slate-700 text-xs font-mono font-bold flex items-center justify-center">
                                      {String(cell)}
                                    </span>
                                  ))}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                        {ref.asset_type === "affix_table" && affixList.length > 0 && (
                          <div className="overflow-x-auto max-h-64 rounded-xl border border-slate-700">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-slate-800 text-amber-300 sticky top-0">
                                <tr>
                                  <th className="px-3 py-2">Kind</th>
                                  <th className="px-3 py-2">Segment</th>
                                  <th className="px-3 py-2">Meaning</th>
                                  <th className="px-3 py-2">Examples</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-800">
                                {affixList.map((row: any, idx: number) => (
                                  <tr key={idx}>
                                    <td className="px-3 py-1.5 uppercase text-slate-400">{row.kind}</td>
                                    <td className="px-3 py-1.5 font-mono font-bold text-white">{row.segment}</td>
                                    <td className="px-3 py-1.5 text-slate-300">{row.meaning}</td>
                                    <td className="px-3 py-1.5 font-mono text-emerald-300">{row.examples}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Detailed Teaching Subtopics */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-teal-600" />
                        <span>Detailed Teaching Subtopics ({(learning.topics || []).length})</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingTopicForm({
                            title_en: "",
                            title_ur: "",
                            concept_en: "",
                            concept_ur: "",
                            demo_en: "",
                            demo_ur: "",
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Subtopic</span>
                      </button>
                    </div>

                    {editingTopicForm && (
                      <div className="p-4 rounded-2xl bg-teal-50/70 border-2 border-teal-300 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold uppercase text-teal-900">
                            {editingTopicForm.topic_id ? `Edit Subtopic (${editingTopicForm.topic_id})` : "New Teaching Subtopic"}
                          </span>
                          <button type="button" onClick={() => setEditingTopicForm(null)} className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer">
                            Cancel
                          </button>
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                          <input
                            type="text"
                            placeholder="Title (English)"
                            value={editingTopicForm.title_en}
                            onChange={(e) => setEditingTopicForm({ ...editingTopicForm, title_en: e.target.value })}
                            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl"
                          />
                          <input
                            type="text"
                            dir="rtl"
                            placeholder="عنوان (اردو)"
                            value={editingTopicForm.title_ur}
                            onChange={(e) => setEditingTopicForm({ ...editingTopicForm, title_ur: e.target.value })}
                            className="px-3 py-2 text-base font-urdu bg-white border border-slate-300 rounded-xl"
                          />
                          <textarea
                            rows={2}
                            placeholder="Concept / Explanation (English)"
                            value={editingTopicForm.concept_en}
                            onChange={(e) => setEditingTopicForm({ ...editingTopicForm, concept_en: e.target.value })}
                            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl"
                          />
                          <textarea
                            rows={2}
                            dir="rtl"
                            placeholder="تصور / وضاحت (اردو)"
                            value={editingTopicForm.concept_ur}
                            onChange={(e) => setEditingTopicForm({ ...editingTopicForm, concept_ur: e.target.value })}
                            className="px-3 py-2 text-base font-urdu bg-white border border-slate-300 rounded-xl"
                          />
                          <input
                            type="text"
                            placeholder="Mini Demo (English — Optional)"
                            value={editingTopicForm.demo_en}
                            onChange={(e) => setEditingTopicForm({ ...editingTopicForm, demo_en: e.target.value })}
                            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl"
                          />
                          <input
                            type="text"
                            dir="rtl"
                            placeholder="مختصر مثال (اردو — اختیاری)"
                            value={editingTopicForm.demo_ur}
                            onChange={(e) => setEditingTopicForm({ ...editingTopicForm, demo_ur: e.target.value })}
                            className="px-3 py-2 text-base font-urdu bg-white border border-slate-300 rounded-xl"
                          />
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={isSavingContent}
                            onClick={async () => {
                              if (!direction_group_code || !editingTopicForm.title_en.trim() || !editingTopicForm.concept_en.trim()) {
                                showNotice("English title and concept are required.", "error");
                                return;
                              }
                              setIsSavingContent(true);
                              try {
                                const res = await fetch("/api/admin/verbal-learning", {
                                  method: "PUT",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    action: "upsert_topic",
                                    direction_group_code,
                                    ...editingTopicForm,
                                  }),
                                });
                                const data = (await res.json()) as any;
                                if (!res.ok) throw new Error(data?.error || "Failed");
                                const updatedLearning = { ...learning, topics: data.topics };
                                setLearningMapState((prev) => ({ ...prev, [direction_group_code]: updatedLearning }));
                                setActiveLearningUnit((prev) => (prev ? { ...prev, learning: updatedLearning } : null));
                                setEditingTopicForm(null);
                                showNotice("Subtopic saved.");
                              } catch {
                                showNotice("Failed to save subtopic.", "error");
                              } finally {
                                setIsSavingContent(false);
                              }
                            }}
                            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {isSavingContent ? "Saving..." : "Save Subtopic"}
                          </button>
                        </div>
                      </div>
                    )}

                    {(learning.topics || []).length > 0 && (
                      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                        {learning.topics.map((tp: any) => (
                          <div key={tp.topic_id} className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-2 text-sm">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                              <span className="font-extrabold text-slate-900">
                                <span className="font-mono text-indigo-600 mr-2">{tp.topic_id}</span>
                                {tp.title_en}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {readerLangMode !== "en" && tp.title_ur && (
                                  <span dir="rtl" className="font-urdu text-lg text-slate-700 mr-1">{tp.title_ur}</span>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingTopicForm({
                                      topic_id: tp.topic_id,
                                      title_en: tp.title_en || "",
                                      title_ur: tp.title_ur || "",
                                      concept_en: tp.concept_en || "",
                                      concept_ur: tp.concept_ur || "",
                                      demo_en: tp.demo_en || "",
                                      demo_ur: tp.demo_ur || "",
                                    })
                                  }
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                                  title="Edit Subtopic"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!direction_group_code || !confirm(`Delete subtopic "${tp.title_en}"?`)) return;
                                    try {
                                      const res = await fetch("/api/admin/verbal-learning", {
                                        method: "DELETE",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ action: "delete_topic", topic_id: tp.topic_id }),
                                      });
                                      if (!res.ok) throw new Error("Failed");
                                      const updatedLearning = {
                                        ...learning,
                                        topics: (learning.topics || []).filter((x: any) => x.topic_id !== tp.topic_id),
                                      };
                                      setLearningMapState((prev) => ({ ...prev, [direction_group_code]: updatedLearning }));
                                      setActiveLearningUnit((prev) => (prev ? { ...prev, learning: updatedLearning } : null));
                                      showNotice("Subtopic deleted.");
                                    } catch {
                                      showNotice("Failed to delete subtopic.", "error");
                                    }
                                  }}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  title="Delete Subtopic"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            {readerLangMode !== "ur" && (
                              <p className="text-slate-700 leading-relaxed"><span className="font-bold text-slate-900">Concept:</span> {tp.concept_en}</p>
                            )}
                            {readerLangMode !== "en" && tp.concept_ur && (
                              <p dir="rtl" className="font-urdu text-lg text-slate-800 leading-loose">{tp.concept_ur}</p>
                            )}
                            {readerLangMode !== "ur" && tp.demo_en && (
                              <p className="text-emerald-900 bg-emerald-50/70 px-3 py-2 rounded-xl border border-emerald-200 font-mono text-xs">
                                <span className="font-sans font-bold">Demo:</span> {tp.demo_en}
                              </p>
                            )}
                            {readerLangMode !== "en" && tp.demo_ur && (
                              <p dir="rtl" className="font-urdu text-lg text-emerald-900 bg-emerald-50/40 px-3 py-1.5 rounded-xl">{tp.demo_ur}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Worked Examples */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-black uppercase tracking-wider text-slate-700">
                        Worked Examples ({(learning.examples || []).length})
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingExampleForm({
                            stimulus_en: "",
                            stimulus_ur: "",
                            optA: "",
                            optB: "",
                            optC: "",
                            optD: "",
                            optE: "",
                            correct_option_key: "A",
                            explanation_en: "",
                            explanation_ur: "",
                            problem_images: [],
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Worked Example</span>
                      </button>
                    </div>

                    {editingExampleForm && (
                      <div className="p-4 rounded-2xl bg-indigo-50/70 border-2 border-indigo-300 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold uppercase text-indigo-900">
                            {editingExampleForm.example_id ? `Edit Example (${editingExampleForm.example_id})` : "New Worked Example"}
                          </span>
                          <button type="button" onClick={() => setEditingExampleForm(null)} className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer">
                            Cancel
                          </button>
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                          <textarea
                            rows={2}
                            placeholder="Example Question / Stimulus (English)"
                            value={editingExampleForm.stimulus_en}
                            onChange={(e) => setEditingExampleForm({ ...editingExampleForm, stimulus_en: e.target.value })}
                            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl"
                          />
                          <textarea
                            rows={2}
                            dir="rtl"
                            placeholder="مثال کا سوال (اردو)"
                            value={editingExampleForm.stimulus_ur}
                            onChange={(e) => setEditingExampleForm({ ...editingExampleForm, stimulus_ur: e.target.value })}
                            className="px-3 py-2 text-base font-urdu bg-white border border-slate-300 rounded-xl"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                          <input type="text" placeholder="Option A" value={editingExampleForm.optA} onChange={(e) => setEditingExampleForm({ ...editingExampleForm, optA: e.target.value })} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-xl" />
                          <input type="text" placeholder="Option B" value={editingExampleForm.optB} onChange={(e) => setEditingExampleForm({ ...editingExampleForm, optB: e.target.value })} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-xl" />
                          <input type="text" placeholder="Option C" value={editingExampleForm.optC} onChange={(e) => setEditingExampleForm({ ...editingExampleForm, optC: e.target.value })} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-xl" />
                          <input type="text" placeholder="Option D" value={editingExampleForm.optD} onChange={(e) => setEditingExampleForm({ ...editingExampleForm, optD: e.target.value })} className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-xl" />
                          <select
                            value={editingExampleForm.correct_option_key}
                            onChange={(e) => setEditingExampleForm({ ...editingExampleForm, correct_option_key: e.target.value })}
                            className="px-2.5 py-1.5 text-xs font-bold bg-emerald-50 border border-emerald-300 rounded-xl"
                          >
                            <option value="A">Correct: A</option>
                            <option value="B">Correct: B</option>
                            <option value="C">Correct: C</option>
                            <option value="D">Correct: D</option>
                            <option value="E">Correct: E</option>
                          </select>
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                          <textarea
                            rows={2}
                            placeholder="Explanation (English)"
                            value={editingExampleForm.explanation_en}
                            onChange={(e) => setEditingExampleForm({ ...editingExampleForm, explanation_en: e.target.value })}
                            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl"
                          />
                          <textarea
                            rows={2}
                            dir="rtl"
                            placeholder="تشریح (اردو)"
                            value={editingExampleForm.explanation_ur}
                            onChange={(e) => setEditingExampleForm({ ...editingExampleForm, explanation_ur: e.target.value })}
                            className="px-3 py-2 text-base font-urdu bg-white border border-slate-300 rounded-xl"
                          />
                        </div>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={isSavingContent}
                            onClick={async () => {
                              if (!direction_group_code || !editingExampleForm.stimulus_en.trim()) {
                                showNotice("Example question stimulus is required.", "error");
                                return;
                              }
                              setIsSavingContent(true);
                              try {
                                const opts = [
                                  { key: "A", text: editingExampleForm.optA },
                                  { key: "B", text: editingExampleForm.optB },
                                  { key: "C", text: editingExampleForm.optC },
                                  { key: "D", text: editingExampleForm.optD },
                                  ...(editingExampleForm.optE ? [{ key: "E", text: editingExampleForm.optE }] : []),
                                ].filter((o) => o.text.trim() !== "");
                                const res = await fetch("/api/admin/verbal-learning", {
                                  method: "PUT",
                                  headers: { "Content-Type": "application/json" },
                                  body: JSON.stringify({
                                    action: "upsert_example",
                                    direction_group_code,
                                    example_id: editingExampleForm.example_id,
                                    stimulus_en: editingExampleForm.stimulus_en,
                                    stimulus_ur: editingExampleForm.stimulus_ur,
                                    correct_option_key: editingExampleForm.correct_option_key,
                                    explanation_en: editingExampleForm.explanation_en,
                                    explanation_ur: editingExampleForm.explanation_ur,
                                    problem_images: editingExampleForm.problem_images,
                                    options: opts,
                                  }),
                                });
                                const data = (await res.json()) as any;
                                if (!res.ok) throw new Error(data?.error || "Failed");
                                const updatedLearning = { ...learning, examples: data.examples };
                                setLearningMapState((prev) => ({ ...prev, [direction_group_code]: updatedLearning }));
                                setActiveLearningUnit((prev) => (prev ? { ...prev, learning: updatedLearning } : null));
                                setEditingExampleForm(null);
                                showNotice("Worked example saved.");
                              } catch {
                                showNotice("Failed to save worked example.", "error");
                              } finally {
                                setIsSavingContent(false);
                              }
                            }}
                            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            {isSavingContent ? "Saving..." : "Save Worked Example"}
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-4">
                      {(learning.examples || []).map((ex: any, eIdx: number) => {
                        let exPayload: any = {};
                        try { exPayload = JSON.parse(ex.payload_json || "{}"); } catch {}
                        const exImgs: string[] = Array.isArray(exPayload?.problem_images) ? exPayload.problem_images : [];
                        return (
                          <div key={ex.example_id} className="p-5 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3 text-sm">
                            <div className="flex items-center justify-between gap-2">
                              <div className="font-extrabold text-indigo-700">
                                Example {eIdx + 1}:
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const byKey = new Map<string, string>();
                                    (ex.options || []).forEach((o: any) => byKey.set(o.option_key, o.label_en || ""));
                                    setEditingExampleForm({
                                      example_id: ex.example_id,
                                      stimulus_en: ex.stimulus_en || "",
                                      stimulus_ur: ex.stimulus_ur || "",
                                      optA: byKey.get("A") || "",
                                      optB: byKey.get("B") || "",
                                      optC: byKey.get("C") || "",
                                      optD: byKey.get("D") || "",
                                      optE: byKey.get("E") || "",
                                      correct_option_key: ex.correct_option_key || "A",
                                      explanation_en: ex.explanation_en || "",
                                      explanation_ur: ex.explanation_ur || "",
                                      problem_images: exImgs,
                                    });
                                  }}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
                                  title="Edit Example"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!direction_group_code || !confirm(`Delete Example ${eIdx + 1}?`)) return;
                                    try {
                                      const res = await fetch("/api/admin/verbal-learning", {
                                        method: "DELETE",
                                        headers: { "Content-Type": "application/json" },
                                        body: JSON.stringify({ action: "delete_example", example_id: ex.example_id }),
                                      });
                                      if (!res.ok) throw new Error("Failed");
                                      const updatedLearning = {
                                        ...learning,
                                        examples: (learning.examples || []).filter((x: any) => x.example_id !== ex.example_id),
                                      };
                                      setLearningMapState((prev) => ({ ...prev, [direction_group_code]: updatedLearning }));
                                      setActiveLearningUnit((prev) => (prev ? { ...prev, learning: updatedLearning } : null));
                                      showNotice("Worked example deleted.");
                                    } catch {
                                      showNotice("Failed to delete worked example.", "error");
                                    }
                                  }}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                  title="Delete Example"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <div className={readerLangMode === "bilingual" && ex.stimulus_ur ? "grid grid-cols-1 lg:grid-cols-2 gap-4 items-start" : ""}>
                              {readerLangMode !== "ur" && (
                                <div dir="ltr" className="font-semibold text-slate-900 whitespace-pre-wrap">{ex.stimulus_en}</div>
                              )}
                              {readerLangMode !== "en" && ex.stimulus_ur && (
                                <div dir="rtl" className="font-urdu text-lg text-slate-900 bg-slate-50 px-3 py-2 rounded-xl border border-slate-200/70">
                                  {ex.stimulus_ur}
                                </div>
                              )}
                            </div>
                            {exImgs.length > 0 && (
                              <div className="flex flex-wrap items-center gap-3">
                                {exImgs.map((imgUrl, idx) => (
                                  <React.Fragment key={idx}>
                                    {typeof exPayload?.target_slot === "number" && exPayload.target_slot === idx && (
                                      <div className="w-24 h-24 rounded-xl border-2 border-dashed border-indigo-400 bg-indigo-50/70 flex items-center justify-center text-2xl font-black text-indigo-600">
                                        ?
                                      </div>
                                    )}
                                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-2 max-w-xl">
                                      <img src={imgUrl} alt={`Worked Example ${eIdx + 1}`} className="max-h-72 w-auto object-contain rounded-lg" />
                                    </div>
                                  </React.Fragment>
                                ))}
                                {typeof exPayload?.target_slot === "number" && exPayload.target_slot >= exImgs.length && (
                                  <div className="w-24 h-24 rounded-xl border-2 border-dashed border-indigo-400 bg-indigo-50/70 flex items-center justify-center text-2xl font-black text-indigo-600">
                                    ?
                                  </div>
                                )}
                              </div>
                            )}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                              {(ex.options || []).map((o: any) => {
                                const isCorr = o.option_key === ex.correct_option_key;
                                let optVal: any = {};
                                try { optVal = JSON.parse(o.value_json || "{}"); } catch {}
                                const optImg = optVal?.image_url || "";
                                return (
                                  <div
                                    key={o.option_id}
                                    className={`px-3 py-2.5 rounded-xl border flex ${optImg ? "flex-col items-center justify-center text-center" : "items-center"} gap-2 font-semibold text-xs ${
                                      isCorr ? "bg-emerald-50 border-emerald-400 text-emerald-900" : "bg-slate-50 border-slate-200 text-slate-700"
                                    }`}
                                  >
                                    <span className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${isCorr ? "bg-emerald-600 text-white" : "bg-white border border-slate-300 text-slate-600"}`}>
                                      {o.option_key}
                                    </span>
                                    {optImg ? (
                                      <img src={optImg} alt={`Option ${o.option_key}`} className="max-h-28 w-auto object-contain rounded" />
                                    ) : (
                                      <span>{o.label_en}</span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                            {ex.explanation_en && (
                              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-slate-800 space-y-1.5 text-xs">
                                {readerLangMode !== "ur" && (
                                  <div><span className="font-bold text-amber-900">Explanation:</span> {ex.explanation_en}</div>
                                )}
                                {readerLangMode !== "en" && ex.explanation_ur && (
                                  <div dir="rtl" className="font-urdu text-lg text-slate-900">{ex.explanation_ur}</div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Independent Mastery Checkpoint */}
                  {learning.checkpoint && (() => {
                    const cp = learning.checkpoint;
                    let cpOpts: { key: string; text: string }[] = [];
                    try { cpOpts = JSON.parse(cp.options_json || "[]"); } catch {}
                    return (
                      <div className="p-5 rounded-2xl bg-violet-50/80 border border-violet-200 shadow-2xs space-y-3 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-black uppercase text-violet-900">
                            Independent Mastery Checkpoint ({cp.unit_code})
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowCheckpointAnswer((v) => !v)}
                            className="px-3 py-1.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold cursor-pointer"
                          >
                            {showCheckpointAnswer ? "Hide Answer Key" : "Reveal Answer Key"}
                          </button>
                        </div>
                        {readerLangMode !== "ur" && <p className="font-semibold text-slate-900">{cp.prompt_en}</p>}
                        {readerLangMode !== "en" && cp.prompt_ur && <p dir="rtl" className="font-urdu text-lg text-slate-800">{cp.prompt_ur}</p>}
                        {cp.stimulus_text && (
                          <pre dir="ltr" className="p-3 rounded-xl bg-white border border-violet-200 font-mono text-slate-900 whitespace-pre-wrap text-xs">
                            {cp.stimulus_text}
                          </pre>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                          {cpOpts.map((o) => {
                            const isCorr = showCheckpointAnswer && o.key === cp.correct_option_key;
                            return (
                              <div
                                key={o.key}
                                className={`px-3 py-2.5 rounded-xl border flex items-center gap-2 font-semibold text-xs ${
                                  isCorr ? "bg-emerald-50 border-emerald-400 text-emerald-900" : "bg-white border-violet-200 text-slate-700"
                                }`}
                              >
                                <span className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${isCorr ? "bg-emerald-600 text-white" : "bg-violet-100 text-violet-700"}`}>
                                  {o.key}
                                </span>
                                <span>{o.text}</span>
                              </div>
                            );
                          })}
                        </div>
                        {showCheckpointAnswer && (
                          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-slate-800 space-y-1.5 text-xs">
                            {readerLangMode !== "ur" && <div><span className="font-bold text-emerald-900">Answer ({cp.correct_option_key}):</span> {cp.explanation_en}</div>}
                            {readerLangMode !== "en" && cp.explanation_ur && <div dir="rtl" className="font-urdu text-lg text-emerald-950">{cp.explanation_ur}</div>}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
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
