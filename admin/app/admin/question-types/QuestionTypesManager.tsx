"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Layers,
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
  BrainCircuit,
  BookOpen,
  ShieldCheck,
  FileText
} from "lucide-react";

export interface QuestionDirectionGroupNode {
  id: number;
  parent_type: string;
  subtype_code: string;
  code: string;
  title: string;
  title_ur?: string;
  directions_en: string;
  directions_ur?: string;
  hint_en?: string;
  hint_ur?: string;
  example_json?: string;
  requires_stem: number;
  is_system: number;
  sort_order: number;
  question_count?: number;
}

export interface QuestionSubtypeNode {
  id: number;
  parent_type: string;
  code: string;
  label: string;
  label_ur?: string;
  description?: string;
  icon?: string;
  is_system: number;
  sort_order: number;
  question_count?: number;
  direction_groups?: QuestionDirectionGroupNode[];
}

export interface QuestionTypeNode {
  id: number;
  code: string;
  label: string;
  label_ur?: string;
  category: "academic" | "intelligence";
  description?: string;
  has_subtypes: number;
  is_system: number;
  is_active: number;
  sort_order: number;
  question_count?: number;
  subtypes: QuestionSubtypeNode[];
}

export default function QuestionTypesManager({
  initialTypes
}: {
  initialTypes: QuestionTypeNode[];
}) {
  const [types, setTypes] = useState<QuestionTypeNode[]>(initialTypes);
  const [expandedCodes, setExpandedCodes] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    initialTypes.forEach((t) => {
      if (t.has_subtypes || t.subtypes.length > 0) {
        init[t.code] = true;
      }
    });
    return init;
  });
  const [notice, setNotice] = useState<{ text: string; type: "success" | "error" } | null>(null);

  // Add new Question Type state
  const [newLabel, setNewLabel] = useState("");
  const [newLabelUr, setNewLabelUr] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newCategory, setNewCategory] = useState<"academic" | "intelligence">("academic");
  const [newDesc, setNewDesc] = useState("");
  const [newHasSubtypes, setNewHasSubtypes] = useState(false);
  const [isSavingType, setIsSavingType] = useState(false);

  // Edit Question Type state
  const [editingTypeId, setEditingTypeId] = useState<number | null>(null);
  const [editTypeLabel, setEditTypeLabel] = useState("");
  const [editTypeLabelUr, setEditTypeLabelUr] = useState("");
  const [editTypeCategory, setEditTypeCategory] = useState<"academic" | "intelligence">("academic");
  const [editTypeDesc, setEditTypeDesc] = useState("");
  const [editTypeHasSubtypes, setEditTypeHasSubtypes] = useState(false);

  // Add Subtype state (inline under parent type)
  const [addingSubParent, setAddingSubParent] = useState<string | null>(null);
  const [subLabel, setSubLabel] = useState("");
  const [subLabelUr, setSubLabelUr] = useState("");
  const [subCode, setSubCode] = useState("");
  const [subDesc, setSubDesc] = useState("");
  const [isSavingSub, setIsSavingSub] = useState(false);

  // Edit Subtype state
  const [editingSubId, setEditingSubId] = useState<number | null>(null);
  const [editSubLabel, setEditSubLabel] = useState("");
  const [editSubLabelUr, setEditSubLabelUr] = useState("");
  const [editSubDesc, setEditSubDesc] = useState("");

  // Direction Group (Level 3) expand & modal state
  const [expandedSubtypes, setExpandedSubtypes] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    initialTypes.forEach((t) => {
      t.subtypes.forEach((st) => {
        if ((st.direction_groups?.length || 0) > 0) {
          init[st.code] = true;
        }
      });
    });
    return init;
  });
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<QuestionDirectionGroupNode | null>(null);
  const [groupParentType, setGroupParentType] = useState<string>("verbal_reasoning");
  const [groupSubtypeCode, setGroupSubtypeCode] = useState<string>("");
  const [groupSubtypeLabel, setGroupSubtypeLabel] = useState<string>("");
  const [groupCode, setGroupCode] = useState("");
  const [groupTitle, setGroupTitle] = useState("");
  const [groupTitleUr, setGroupTitleUr] = useState("");
  const [groupDirEn, setGroupDirEn] = useState("");
  const [groupDirUr, setGroupDirUr] = useState("");
  const [groupHintEn, setGroupHintEn] = useState("");
  const [groupHintUr, setGroupHintUr] = useState("");
  const [groupExPrompt, setGroupExPrompt] = useState("");
  const [groupExOptions, setGroupExOptions] = useState("");
  const [groupExAnswer, setGroupExAnswer] = useState("");
  const [groupExExplanation, setGroupExExplanation] = useState("");
  const [groupRequiresStem, setGroupRequiresStem] = useState(true);
  const [isSavingGroup, setIsSavingGroup] = useState(false);

  const openCreateGroupModal = (st: QuestionSubtypeNode) => {
    setEditingGroup(null);
    setGroupParentType(st.parent_type);
    setGroupSubtypeCode(st.code);
    setGroupSubtypeLabel(st.label);
    setGroupCode("");
    setGroupTitle("");
    setGroupTitleUr("");
    setGroupDirEn("");
    setGroupDirUr("");
    setGroupHintEn("");
    setGroupHintUr("");
    setGroupExPrompt("");
    setGroupExOptions("");
    setGroupExAnswer("");
    setGroupExExplanation("");
    setGroupRequiresStem(true);
    setGroupModalOpen(true);
  };

  const openEditGroupModal = (st: QuestionSubtypeNode, g: QuestionDirectionGroupNode) => {
    setEditingGroup(g);
    setGroupParentType(g.parent_type);
    setGroupSubtypeCode(g.subtype_code);
    setGroupSubtypeLabel(st.label);
    setGroupCode(g.code);
    setGroupTitle(g.title);
    setGroupTitleUr(g.title_ur || "");
    setGroupDirEn(g.directions_en || "");
    setGroupDirUr(g.directions_ur || "");
    setGroupHintEn(g.hint_en || "");
    setGroupHintUr(g.hint_ur || "");
    let ex: any = {};
    try {
      if (g.example_json) ex = JSON.parse(g.example_json);
    } catch {}
    setGroupExPrompt(ex.prompt || "");
    setGroupExOptions(Array.isArray(ex.options) ? ex.options.join(", ") : "");
    setGroupExAnswer(ex.answer || "");
    setGroupExExplanation(ex.explanation || "");
    setGroupRequiresStem(g.requires_stem !== 0);
    setGroupModalOpen(true);
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupTitle.trim() || !groupDirEn.trim()) return;
    setIsSavingGroup(true);
    try {
      const exampleObj =
        groupExPrompt.trim() || groupExOptions.trim() || groupExAnswer.trim()
          ? {
              prompt: groupExPrompt.trim(),
              options: groupExOptions
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean),
              answer: groupExAnswer.trim(),
              explanation: groupExExplanation.trim(),
            }
          : null;

      const payload = {
        id: editingGroup?.id,
        parent_type: groupParentType,
        subtype_code: groupSubtypeCode,
        code: groupCode.trim(),
        title: groupTitle.trim(),
        title_ur: groupTitleUr.trim(),
        directions_en: groupDirEn.trim(),
        directions_ur: groupDirUr.trim(),
        hint_en: groupHintEn.trim(),
        hint_ur: groupHintUr.trim(),
        example_json: exampleObj ? JSON.stringify(exampleObj) : "",
        requires_stem: groupRequiresStem ? 1 : 0,
      };

      const res = await fetch("/api/admin/question-groups", {
        method: editingGroup ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as any;
      if (!res.ok) throw new Error(data?.error || "Failed to save direction group");

      setGroupModalOpen(false);
      setExpandedSubtypes((prev) => ({ ...prev, [groupSubtypeCode]: true }));
      await refreshAll();
      showNotice(editingGroup ? "Direction group updated!" : "Direction group created!");
    } catch (err: any) {
      showNotice(err.message, "error");
    } finally {
      setIsSavingGroup(false);
    }
  };

  const handleDeleteGroup = async (g: QuestionDirectionGroupNode) => {
    if (!confirm(`Delete direction group "${g.title}"?`)) return;
    try {
      const res = await fetch(`/api/admin/question-groups?id=${g.id}`, { method: "DELETE" });
      const data = (await res.json()) as any;
      if (!res.ok) throw new Error(data?.error || "Failed to delete direction group");
      await refreshAll();
      showNotice(data.message || "Direction group deleted.");
    } catch (err: any) {
      showNotice(err.message, "error");
    }
  };

  const showNotice = (text: string, type: "success" | "error" = "success") => {
    setNotice({ text, type });
    setTimeout(() => setNotice(null), 3500);
  };

  const refreshAll = async () => {
    const res = await fetch("/api/admin/question-types");
    const data = (await res.json()) as any;
    if (data?.success && Array.isArray(data.types)) {
      setTypes(data.types);
    }
  };

  const toggleExpand = (code: string) => {
    setExpandedCodes((prev) => ({ ...prev, [code]: !prev[code] }));
  };

  const expandAll = (expand: boolean) => {
    const next: Record<string, boolean> = {};
    types.forEach((t) => {
      if (t.has_subtypes || t.subtypes.length > 0) {
        next[t.code] = expand;
      }
    });
    setExpandedCodes(next);
  };

  // Question Type CRUD
  const handleCreateType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    setIsSavingType(true);
    try {
      const res = await fetch("/api/admin/question-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: newCode.trim(),
          label: newLabel.trim(),
          label_ur: newLabelUr.trim(),
          category: newCategory,
          description: newDesc.trim(),
          has_subtypes: newHasSubtypes
        })
      });
      const data = (await res.json()) as any;
      if (!res.ok) throw new Error(data?.error || "Failed to create question type");
      setNewLabel("");
      setNewLabelUr("");
      setNewCode("");
      setNewDesc("");
      setNewHasSubtypes(false);
      await refreshAll();
      showNotice("Question Type created.");
    } catch (err: any) {
      showNotice(err.message, "error");
    } finally {
      setIsSavingType(false);
    }
  };

  const startEditType = (t: QuestionTypeNode) => {
    setEditingTypeId(t.id);
    setEditTypeLabel(t.label);
    setEditTypeLabelUr(t.label_ur || "");
    setEditTypeCategory(t.category || "academic");
    setEditTypeDesc(t.description || "");
    setEditTypeHasSubtypes(Boolean(t.has_subtypes));
  };

  const handleSaveTypeEdit = async (t: QuestionTypeNode) => {
    if (!editTypeLabel.trim()) return;
    try {
      const res = await fetch("/api/admin/question-types", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: t.id,
          label: editTypeLabel.trim(),
          label_ur: editTypeLabelUr.trim(),
          category: editTypeCategory,
          description: editTypeDesc.trim(),
          has_subtypes: editTypeHasSubtypes,
          is_active: t.is_active
        })
      });
      const data = (await res.json()) as any;
      if (!res.ok) throw new Error(data?.error || "Failed to update question type");
      setEditingTypeId(null);
      await refreshAll();
      showNotice("Question Type updated.");
    } catch (err: any) {
      showNotice(err.message, "error");
    }
  };

  const handleDeleteType = async (t: QuestionTypeNode) => {
    if (!confirm(`Delete Question Type "${t.label}"?`)) return;
    try {
      const res = await fetch(`/api/admin/question-types?id=${t.id}`, { method: "DELETE" });
      const data = (await res.json()) as any;
      if (!res.ok) throw new Error(data?.error || "Failed to delete question type");
      await refreshAll();
      showNotice("Question Type deleted.");
    } catch (err: any) {
      showNotice(err.message, "error");
    }
  };

  // Subtype CRUD
  const openAddSubtype = (parentCode: string) => {
    setExpandedCodes((prev) => ({ ...prev, [parentCode]: true }));
    setAddingSubParent(parentCode);
    setSubLabel("");
    setSubLabelUr("");
    setSubCode("");
    setSubDesc("");
  };

  const handleCreateSubtype = async (e: React.FormEvent, parentCode: string) => {
    e.preventDefault();
    if (!subLabel.trim()) return;
    setIsSavingSub(true);
    try {
      const res = await fetch("/api/admin/question-subtypes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          parent_type: parentCode,
          code: subCode.trim(),
          label: subLabel.trim(),
          label_ur: subLabelUr.trim(),
          description: subDesc.trim(),
          icon: "Sparkles"
        })
      });
      const data = (await res.json()) as any;
      if (!res.ok) throw new Error(data?.error || "Failed to create subtype");
      setAddingSubParent(null);
      setSubLabel("");
      setSubLabelUr("");
      setSubCode("");
      setSubDesc("");
      await refreshAll();
      showNotice("Subtype added.");
    } catch (err: any) {
      showNotice(err.message, "error");
    } finally {
      setIsSavingSub(false);
    }
  };

  const startEditSubtype = (st: QuestionSubtypeNode) => {
    setEditingSubId(st.id);
    setEditSubLabel(st.label);
    setEditSubLabelUr(st.label_ur || "");
    setEditSubDesc(st.description || "");
  };

  const handleSaveSubtypeEdit = async (st: QuestionSubtypeNode) => {
    if (!editSubLabel.trim()) return;
    try {
      const res = await fetch("/api/admin/question-subtypes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: st.id,
          label: editSubLabel.trim(),
          label_ur: editSubLabelUr.trim(),
          description: editSubDesc.trim(),
          icon: st.icon || "Sparkles"
        })
      });
      const data = (await res.json()) as any;
      if (!res.ok) throw new Error(data?.error || "Failed to update subtype");
      setEditingSubId(null);
      await refreshAll();
      showNotice("Subtype updated.");
    } catch (err: any) {
      showNotice(err.message, "error");
    }
  };

  const handleDeleteSubtype = async (st: QuestionSubtypeNode) => {
    if (!confirm(`Delete Subtype "${st.label}"?`)) return;
    try {
      const res = await fetch(`/api/admin/question-subtypes?id=${st.id}`, { method: "DELETE" });
      const data = (await res.json()) as any;
      if (!res.ok) throw new Error(data?.error || "Failed to delete subtype");
      await refreshAll();
      showNotice("Subtype deleted.");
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
            <Layers className="w-7 h-7 text-teal-600" />
            <span>Question Types &amp; Subtypes Hierarchy</span>
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage the full taxonomy: <strong>Question Type ➔ Subtype / Syllabus Category</strong> (with optional Urdu labels in Jameel Noori Nastaleeq).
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

      {/* Add Custom Question Type Bar */}
      <form
        onSubmit={handleCreateType}
        className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-3 space-y-1">
          <label className="text-xs font-bold text-slate-600 uppercase">New Type Label (English) *</label>
          <input
            type="text"
            required
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="e.g. Case Study Passage"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20"
          />
        </div>
        <div className="md:col-span-3 space-y-1">
          <label className="text-xs font-bold text-emerald-700 uppercase">Urdu Label (Optional)</label>
          <input
            type="text"
            dir="rtl"
            value={newLabelUr}
            onChange={(e) => setNewLabelUr(e.target.value)}
            placeholder="اردو عنوان..."
            className="w-full px-3 py-1.5 rounded-xl border border-emerald-200 font-urdu text-lg bg-emerald-50/30 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>
        <div className="md:col-span-2 space-y-1">
          <label className="text-xs font-bold text-slate-600 uppercase">Category</label>
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as any)}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold bg-slate-50 focus:bg-white"
          >
            <option value="academic">Academic Subject</option>
            <option value="intelligence">Intelligence Bank</option>
          </select>
        </div>
        <div className="md:col-span-2 space-y-1">
          <label className="text-xs font-bold text-slate-600 uppercase">Code (Optional)</label>
          <input
            type="text"
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="auto_slug"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono bg-slate-50 focus:bg-white"
          />
        </div>
        <div className="md:col-span-2 flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={newHasSubtypes}
              onChange={(e) => setNewHasSubtypes(e.target.checked)}
              className="accent-teal-600"
            />
            <span>Subtypes</span>
          </label>
          <button
            type="submit"
            disabled={isSavingType}
            className="flex-1 py-2 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold flex items-center justify-center gap-1 shadow-xs transition cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
        </div>
      </form>

      {/* Hierarchical Tree Container */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs divide-y divide-slate-100">
        {types.map((t) => {
          const hasChildren = Boolean(t.has_subtypes) || t.subtypes.length > 0;
          const isExpanded = !!expandedCodes[t.code];
          const isEditingType = editingTypeId === t.id;

          return (
            <div key={t.id} className="p-4 sm:p-5 transition hover:bg-slate-50/40">
              {/* Parent Question Type Node */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 flex-1 min-w-0">
                  {hasChildren ? (
                    <button
                      type="button"
                      onClick={() => toggleExpand(t.code)}
                      className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-teal-100 text-slate-600 hover:text-teal-700 flex items-center justify-center transition cursor-pointer shrink-0"
                      title={isExpanded ? "Collapse Subtypes" : "Expand Subtypes"}
                    >
                      {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </button>
                  ) : (
                    <span className="w-7 h-7 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                      <BookOpen className="w-3.5 h-3.5" />
                    </span>
                  )}

                  {isEditingType ? (
                    <div className="flex flex-wrap items-center gap-2 flex-1">
                      <input
                        type="text"
                        value={editTypeLabel}
                        onChange={(e) => setEditTypeLabel(e.target.value)}
                        className="w-52 px-2.5 py-1.5 rounded-lg border border-teal-300 text-sm font-bold bg-white"
                        placeholder="English Label"
                      />
                      <input
                        type="text"
                        dir="rtl"
                        value={editTypeLabelUr}
                        onChange={(e) => setEditTypeLabelUr(e.target.value)}
                        className="w-52 px-2.5 py-1 rounded-lg border border-emerald-300 font-urdu text-lg bg-white"
                        placeholder="اردو عنوان"
                      />
                      <select
                        value={editTypeCategory}
                        onChange={(e) => setEditTypeCategory(e.target.value as any)}
                        className="px-2.5 py-1.5 rounded-lg border border-teal-300 text-xs font-bold bg-white"
                      >
                        <option value="academic">Academic</option>
                        <option value="intelligence">Intelligence</option>
                      </select>
                      <label className="inline-flex items-center gap-1 text-xs font-bold text-slate-700">
                        <input
                          type="checkbox"
                          checked={editTypeHasSubtypes}
                          onChange={(e) => setEditTypeHasSubtypes(e.target.checked)}
                          className="accent-teal-600"
                        />
                        <span>Has Subtypes</span>
                      </label>
                      <input
                        type="text"
                        value={editTypeDesc}
                        onChange={(e) => setEditTypeDesc(e.target.value)}
                        className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg border border-teal-300 text-sm bg-white"
                        placeholder="Description"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveTypeEdit(t)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" /> Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingTypeId(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                      <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white font-mono text-xs font-bold shrink-0">
                        {t.code}
                      </span>
                      <h2 className="text-base sm:text-lg font-black text-slate-900">
                        {t.label}
                      </h2>
                      {t.label_ur && (
                        <span dir="rtl" className="font-urdu text-xl text-slate-700">
                          ({t.label_ur})
                        </span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-md text-xs font-bold border ${
                          t.category === "intelligence"
                            ? "bg-teal-50 text-teal-800 border-teal-200"
                            : "bg-blue-50 text-blue-800 border-blue-200"
                        }`}
                      >
                        {t.category === "intelligence" ? "Intelligence Bank" : "Academic"}
                      </span>
                      {t.is_system === 1 && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[11px] font-bold flex items-center gap-1">
                          <ShieldCheck className="w-3 h-3" /> Core
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {!isEditingType && (
                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    {hasChildren && (
                      <span className="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 border border-teal-200 text-xs font-bold">
                        {t.subtypes.length} Subtypes
                      </span>
                    )}
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                      {(t.question_count || 0).toLocaleString()} Qs
                    </span>

                    {hasChildren && (
                      <button
                        type="button"
                        onClick={() => openAddSubtype(t.code)}
                        className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1 transition cursor-pointer shadow-2xs"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add Subtype</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => startEditType(t)}
                      className="p-2 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition cursor-pointer"
                      title="Edit Question Type"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    {t.is_system === 0 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteType(t)}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                        title="Delete Custom Type"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Nested Subtypes Tree Branch */}
              {hasChildren && isExpanded && (
                <div className="mt-3 ml-3.5 pl-5 border-l-2 border-teal-200 space-y-2">
                  {/* Inline Add Subtype Form */}
                  {addingSubParent === t.code && (
                    <form
                      onSubmit={(e) => handleCreateSubtype(e, t.code)}
                      className="p-3 rounded-xl bg-teal-50/70 border border-teal-200 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                    >
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          required
                          value={subLabel}
                          onChange={(e) => setSubLabel(e.target.value)}
                          placeholder="Subtype Title (English) *"
                          className="w-full px-3 py-1.5 rounded-lg border border-teal-300 text-sm font-semibold bg-white"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          dir="rtl"
                          value={subLabelUr}
                          onChange={(e) => setSubLabelUr(e.target.value)}
                          placeholder="اردو عنوان (اختیاری)..."
                          className="w-full px-3 py-1 rounded-lg border border-emerald-300 font-urdu text-lg bg-white"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          value={subCode}
                          onChange={(e) => setSubCode(e.target.value)}
                          placeholder="code_slug (opt)"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-teal-300 text-xs font-mono bg-white"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          value={subDesc}
                          onChange={(e) => setSubDesc(e.target.value)}
                          placeholder="Short description"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-teal-300 text-sm bg-white"
                        />
                      </div>
                      <div className="sm:col-span-2 flex items-center gap-1.5">
                        <button
                          type="submit"
                          disabled={isSavingSub}
                          className="flex-1 py-1.5 px-3 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setAddingSubParent(null)}
                          className="py-1.5 px-2.5 rounded-lg bg-white border border-slate-300 text-slate-600 text-xs font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}

                  {t.subtypes.length === 0 ? (
                    <div className="py-2 text-xs text-slate-400 italic">
                      No subtypes defined under {t.label}. Click &ldquo;+ Add Subtype&rdquo; above.
                    </div>
                  ) : (
                    t.subtypes.map((st) => {
                      const isEditingSub = editingSubId === st.id;
                      const groups = st.direction_groups || [];
                      const isSubExpanded = !!expandedSubtypes[st.code];
                      return (
                        <div key={st.id} className="space-y-2">
                          <div
                            className="relative flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl border border-slate-200/90 bg-slate-50/70 hover:bg-white transition"
                          >
                            <span className="absolute -left-5 top-1/2 w-4 h-0.5 bg-teal-200" />

                            {isEditingSub ? (
                              <div className="flex flex-wrap items-center gap-2 flex-1">
                                <input
                                  type="text"
                                  value={editSubLabel}
                                  onChange={(e) => setEditSubLabel(e.target.value)}
                                  className="w-56 px-2.5 py-1.5 rounded-lg border border-teal-300 text-sm font-bold bg-white"
                                  placeholder="English Title"
                                />
                                <input
                                  type="text"
                                  dir="rtl"
                                  value={editSubLabelUr}
                                  onChange={(e) => setEditSubLabelUr(e.target.value)}
                                  className="w-56 px-2.5 py-1 rounded-lg border border-emerald-300 font-urdu text-lg bg-white"
                                  placeholder="اردو عنوان"
                                />
                                <input
                                  type="text"
                                  value={editSubDesc}
                                  onChange={(e) => setEditSubDesc(e.target.value)}
                                  className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg border border-teal-300 text-sm bg-white"
                                  placeholder="Description"
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveSubtypeEdit(st)}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" /> Save
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingSubId(null)}
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <>
                                <div className="flex flex-wrap items-center gap-2.5 min-w-0 flex-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedSubtypes((prev) => ({ ...prev, [st.code]: !prev[st.code] }))
                                    }
                                    className="w-6 h-6 rounded-md bg-white border border-slate-200 flex items-center justify-center text-slate-500 hover:text-indigo-600 cursor-pointer shrink-0"
                                    title={isSubExpanded ? "Collapse Direction Groups" : "Expand Direction Groups"}
                                  >
                                    {isSubExpanded ? (
                                      <ChevronDown className="w-3.5 h-3.5" />
                                    ) : (
                                      <ChevronRight className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                  <span className="px-2 py-0.5 rounded bg-teal-100 text-teal-900 font-mono text-xs font-bold shrink-0">
                                    {st.code}
                                  </span>
                                  <h4 className="text-sm font-bold text-slate-900">{st.label}</h4>
                                  {st.label_ur && (
                                    <span dir="rtl" className="font-urdu text-lg text-slate-700">
                                      ({st.label_ur})
                                    </span>
                                  )}
                                  {st.description && (
                                    <span className="text-xs text-slate-500 hidden xl:inline truncate max-w-md">
                                      — {st.description}
                                    </span>
                                  )}
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  {groups.length > 0 && (
                                    <span className="text-xs font-bold px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200">
                                      {groups.length} {groups.length === 1 ? "Group" : "Groups"}
                                    </span>
                                  )}
                                  <span
                                    className={`text-xs font-bold px-2.5 py-1 rounded-lg border ${
                                      (st.question_count || 0) > 0
                                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                        : "bg-slate-100 text-slate-500 border-slate-200"
                                    }`}
                                  >
                                    {(st.question_count || 0).toLocaleString()} Qs
                                  </span>

                                  <button
                                    type="button"
                                    onClick={() => openCreateGroupModal(st)}
                                    className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                                    title="Add Direction Group / Question Class"
                                  >
                                    <Plus className="w-3 h-3" />
                                    <span>Add Group</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => startEditSubtype(st)}
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition cursor-pointer"
                                    title="Edit Subtype"
                                  >
                                    <Edit3 className="w-4 h-4" />
                                  </button>

                                  {st.is_system === 0 && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteSubtype(st)}
                                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                      title="Delete Custom Subtype"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              </>
                            )}
                          </div>

                          {/* Level 3: Nested Direction Groups / Question Classes */}
                          {isSubExpanded && (
                            <div className="ml-6 pl-4 border-l-2 border-indigo-200 space-y-2">
                              {groups.length === 0 ? (
                                <div className="py-1.5 text-xs text-slate-400 italic flex items-center justify-between">
                                  <span>No direction groups defined yet for {st.label}.</span>
                                  <button
                                    type="button"
                                    onClick={() => openCreateGroupModal(st)}
                                    className="text-indigo-600 hover:underline font-bold cursor-pointer"
                                  >
                                    + Create first direction group
                                  </button>
                                </div>
                              ) : (
                                groups.map((g) => (
                                  <div
                                    key={g.id}
                                    className="relative p-3 rounded-xl border border-indigo-100 bg-indigo-50/35 hover:bg-white transition flex flex-wrap items-start justify-between gap-3"
                                  >
                                    <span className="absolute -left-4 top-5 w-3.5 h-0.5 bg-indigo-200" />
                                    <div className="min-w-0 flex-1 space-y-1">
                                      <div className="flex flex-wrap items-center gap-2">
                                        <FileText className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                        <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-mono text-[11px] font-bold">
                                          {g.code}
                                        </span>
                                        <h5 className="text-sm font-bold text-slate-900">{g.title}</h5>
                                        {g.title_ur && (
                                          <span dir="rtl" className="font-urdu text-base text-slate-700">
                                            ({g.title_ur})
                                          </span>
                                        )}
                                        {g.requires_stem === 0 && (
                                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold uppercase tracking-wider">
                                            Stemless (Options Only)
                                          </span>
                                        )}
                                      </div>
                                      <p className="text-xs text-slate-600 leading-relaxed">
                                        <span className="font-bold text-indigo-700">Directions:</span> {g.directions_en}
                                      </p>
                                      {g.directions_ur && (
                                        <p dir="rtl" className="font-urdu text-base text-slate-700">
                                          {g.directions_ur}
                                        </p>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                      <span className="text-xs font-bold px-2 py-0.5 rounded-lg bg-white border border-indigo-200 text-indigo-700">
                                        {(g.question_count || 0).toLocaleString()} Qs
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => openEditGroupModal(st, g)}
                                        className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition cursor-pointer"
                                        title="Edit Direction Group"
                                      >
                                        <Edit3 className="w-3.5 h-3.5" />
                                      </button>
                                      {g.is_system === 0 && (
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteGroup(g)}
                                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                          title="Delete Direction Group"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                ))
                              )}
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
        })}
      </div>

      {/* Direction Group Create / Edit Modal */}
      {groupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <form
            onSubmit={handleSaveGroup}
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {editingGroup ? "Edit Direction Group" : "New Direction Group"}
                </h3>
                <p className="text-xs text-slate-500">
                  Sub-Type: <span className="font-bold text-indigo-700">{groupSubtypeLabel}</span> ({groupSubtypeCode})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGroupModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Group Title (English) *</label>
                <input
                  type="text"
                  required
                  value={groupTitle}
                  onChange={(e) => setGroupTitle(e.target.value)}
                  placeholder="e.g. Word Cannot Be Formed"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Urdu Title (اختیاری)</label>
                <input
                  type="text"
                  dir="rtl"
                  value={groupTitleUr}
                  onChange={(e) => setGroupTitleUr(e.target.value)}
                  placeholder="اردو عنوان..."
                  className="w-full px-3 py-1.5 rounded-xl border border-emerald-200 font-urdu text-lg"
                />
              </div>
            </div>

            {!editingGroup && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Code Slug (Optional)</label>
                <input
                  type="text"
                  value={groupCode}
                  onChange={(e) => setGroupCode(e.target.value)}
                  placeholder="Auto-generated from title if blank"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Directions (English) *</label>
              <textarea
                required
                rows={2}
                value={groupDirEn}
                onChange={(e) => setGroupDirEn(e.target.value)}
                placeholder="e.g. Find one of the four words given that cannot be formed from the letters of the word in capital letters."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Directions (Urdu — Optional)</label>
              <textarea
                rows={2}
                dir="rtl"
                value={groupDirUr}
                onChange={(e) => setGroupDirUr(e.target.value)}
                placeholder="اردو ہدایات..."
                className="w-full px-3 py-2 rounded-xl border border-emerald-200 font-urdu text-lg"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Hint (English — Optional)</label>
                <input
                  type="text"
                  value={groupHintEn}
                  onChange={(e) => setGroupHintEn(e.target.value)}
                  placeholder="e.g. A Kangaroo word carries..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Hint (Urdu — Optional)</label>
                <input
                  type="text"
                  dir="rtl"
                  value={groupHintUr}
                  onChange={(e) => setGroupHintUr(e.target.value)}
                  placeholder="اشارہ..."
                  className="w-full px-3 py-1.5 rounded-xl border border-emerald-200 font-urdu text-lg"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                Worked Example (Optional)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={groupExPrompt}
                  onChange={(e) => setGroupExPrompt(e.target.value)}
                  placeholder="Example Prompt (e.g. OTHERWISE)"
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm bg-white"
                />
                <input
                  type="text"
                  value={groupExOptions}
                  onChange={(e) => setGroupExOptions(e.target.value)}
                  placeholder="Options comma-separated (e.g. there, three, wiser, sense)"
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm bg-white"
                />
                <input
                  type="text"
                  value={groupExAnswer}
                  onChange={(e) => setGroupExAnswer(e.target.value)}
                  placeholder="Answer (e.g. (d) sense)"
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm bg-white"
                />
                <input
                  type="text"
                  value={groupExExplanation}
                  onChange={(e) => setGroupExExplanation(e.target.value)}
                  placeholder="Explanation (e.g. 'n' is not in OTHERWISE)"
                  className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm bg-white"
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-sm font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={groupRequiresStem}
                onChange={(e) => setGroupRequiresStem(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-indigo-600"
              />
              <span>Requires Question Stem (uncheck for stemless/options-only groups like Kangaroo Words or General Word)</span>
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setGroupModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 text-sm font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingGroup}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold cursor-pointer disabled:opacity-60"
              >
                {isSavingGroup ? "Saving..." : editingGroup ? "Save Changes" : "Create Direction Group"}
              </button>
            </div>
          </form>
        </div>
      )}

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
