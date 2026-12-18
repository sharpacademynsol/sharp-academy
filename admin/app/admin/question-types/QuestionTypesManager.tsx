"use client";

import React, { useState, useMemo } from "react";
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
  FileText,
  Search,
  Scissors
} from "lucide-react";
import NonVerbalSlicerModal from "../question-bank/NonVerbalSlicerModal";
import ProblemSequenceEditor, { ProblemSequenceItem, imagesToSequence } from "../question-bank/ProblemSequenceEditor";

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

function renderUrduWithLtrRuns(text: string) {
  // Replace ASCII commas between single English letters (e.g. "A, B, C, D") with RTL flow
  // so that in dir="rtl" the sequence reads A first from the right -> visually "D, C, B, A".
  // Keep multi-letter English words/phrases (e.g. "Problem Figures", "Option A", "Fig 1") LTR.
  const parts = text.split(/([A-Za-z]{2,}(?:[\s\-:/()]+[A-Za-z0-9]+)*)/g);
  return parts.map((part, idx) => {
    if (/^[A-Za-z]{2,}/.test(part)) {
      return (
        <bdi key={idx} dir="ltr" className="inline-block font-sans text-[0.88em] mx-0.5">
          {part}
        </bdi>
      );
    }
    // For any remaining single-letter lists like "A, B, C, D", isolate each single letter so commas flow RTL
    const subParts = part.split(/(\b[A-Za-z0-9]+\b)/g);
    return (
      <React.Fragment key={idx}>
        {subParts.map((sp, sIdx) =>
          /^[A-Za-z0-9]+$/.test(sp) ? (
            <bdi key={sIdx} dir="ltr" className="inline-block font-sans text-[0.88em] mx-0.5">
              {sp}
            </bdi>
          ) : (
            <React.Fragment key={sIdx}>{sp}</React.Fragment>
          )
        )}
      </React.Fragment>
    );
  });
}

function renderBilingualLines(text: string, isExplanation = false) {
  // Split combined "English / Urdu" or newline-separated bilingual text onto separate lines
  const segments = text
    .split(/\s+\/\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (segments.length <= 1) {
    const isUrdu = /[\u0600-\u06FF]/.test(text);
    return isUrdu ? (
      <div dir="rtl" className="font-urdu text-base sm:text-lg leading-loose text-slate-800">
        {renderUrduWithLtrRuns(text)}
      </div>
    ) : (
      <span>{text}</span>
    );
  }

  return (
    <div className="space-y-1.5">
      {segments.map((seg, i) => {
        const isUrdu = /[\u0600-\u06FF]/.test(seg);
        if (isUrdu) {
          return (
            <div key={i} dir="rtl" className="font-urdu text-base sm:text-lg leading-loose text-slate-800">
              {renderUrduWithLtrRuns(seg)}
            </div>
          );
        }
        return (
          <div key={i} className={isExplanation ? "text-slate-700" : "font-bold text-slate-900"}>
            {seg}
          </div>
        );
      })}
    </div>
  );
}

export default function QuestionTypesManager({
  initialTypes,
  initialFocusType,
  initialFocusSubtype
}: {
  initialTypes: QuestionTypeNode[];
  initialFocusType?: string;
  initialFocusSubtype?: string;
}) {
  const [types, setTypes] = useState<QuestionTypeNode[]>(initialTypes);
  const [searchQuery, setSearchQuery] = useState("");
  const [focusSubtype, setFocusSubtype] = useState<string>(initialFocusSubtype || "");
  const [focusType, setFocusType] = useState<string>(initialFocusType || "");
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
  const [editSubCode, setEditSubCode] = useState("");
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
  const [groupExPromptUr, setGroupExPromptUr] = useState("");
  const [groupExOptionList, setGroupExOptionList] = useState<Array<{ id: string; label: string; text: string }>>([
    { id: "1", label: "A", text: "" },
    { id: "2", label: "B", text: "" },
    { id: "3", label: "C", text: "" },
    { id: "4", label: "D", text: "" },
  ]);
  const [groupExCorrectId, setGroupExCorrectId] = useState<string>("1");
  const [groupExExplanation, setGroupExExplanation] = useState("");
  const [groupExExplanationUr, setGroupExExplanationUr] = useState("");
  const [groupExProblemImages, setGroupExProblemImages] = useState<string[]>([]);
  const [groupExProblemSequence, setGroupExProblemSequence] = useState<ProblemSequenceItem[]>([]);
  const [groupExVisualOptions, setGroupExVisualOptions] = useState<Array<{ id: string; label: string; image_url: string; text?: string }>>([]);
  const [isExampleSlicerOpen, setIsExampleSlicerOpen] = useState(false);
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
    setGroupExPromptUr("");
    setGroupExOptionList([
      { id: "1", label: "A", text: "" },
      { id: "2", label: "B", text: "" },
      { id: "3", label: "C", text: "" },
      { id: "4", label: "D", text: "" },
    ]);
    setGroupExCorrectId("1");
    setGroupExExplanation("");
    setGroupExExplanationUr("");
    setGroupExProblemImages([]);
    setGroupExProblemSequence([]);
    setGroupExVisualOptions([]);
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
    setGroupExPromptUr(ex.prompt_ur || "");
    const visualOpts = Array.isArray(ex.options) && ex.options.some((o: any) => typeof o === "object" && o?.image_url)
      ? ex.options
      : [];
    setGroupExVisualOptions(visualOpts);
    const pImgs = Array.isArray(ex.problem_images) ? ex.problem_images : [];
    setGroupExProblemImages(pImgs);
    setGroupExProblemSequence(
      Array.isArray(ex.problem_sequence) && ex.problem_sequence.length > 0
        ? ex.problem_sequence
        : imagesToSequence(pImgs)
    );
    const parsedTextOpts: Array<{ id: string; label: string; text: string }> =
      visualOpts.length > 0
        ? []
        : Array.isArray(ex.options)
        ? ex.options.map((o: any, idx: number) => ({
            id: String(o?.id || idx + 1),
            label: String(o?.label || String.fromCharCode(65 + idx)),
            text: typeof o === "string" ? o : String(o?.text ?? o?.label ?? ""),
          }))
        : [];
    while (parsedTextOpts.length < 4 && visualOpts.length === 0) {
      const idx = parsedTextOpts.length;
      parsedTextOpts.push({ id: String(idx + 1), label: String.fromCharCode(65 + idx), text: "" });
    }
    setGroupExOptionList(parsedTextOpts);

    const ansRaw = String(ex.correct_answer || ex.answer || "").trim().toLowerCase();
    const activeOptsForMatch = visualOpts.length > 0 ? visualOpts : parsedTextOpts;
    const matchedOpt = activeOptsForMatch.find((o: any) => {
      if (ex.correct_answer && String(o.id) === String(ex.correct_answer)) return true;
      const t = String(o.text || "").trim().toLowerCase();
      const lbl = String(o.label || "").trim().toLowerCase();
      return (
        (t && t === ansRaw) ||
        ansRaw === lbl ||
        ansRaw === `(${lbl})` ||
        ansRaw === `option ${lbl}` ||
        ansRaw.startsWith(`(${lbl}) `)
      );
    });
    setGroupExCorrectId(matchedOpt ? String(matchedOpt.id) : String(activeOptsForMatch[0]?.id || "1"));
    setGroupExExplanation(ex.explanation || "");
    setGroupExExplanationUr(ex.explanation_ur || "");
    setGroupRequiresStem(g.requires_stem !== 0);
    setGroupModalOpen(true);
  };

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupTitle.trim() || !groupDirEn.trim()) return;
    setIsSavingGroup(true);
    try {
      const seqImages = groupExProblemSequence
        .filter((item): item is Extract<ProblemSequenceItem, { kind: "image" }> => item.kind === "image")
        .map((item) => item.image_url);
      const effectiveProblemImages = seqImages.length > 0 ? seqImages : groupExProblemImages;
      const filledTextOpts = groupExOptionList
        .map((o, idx) => ({
          id: String(idx + 1),
          label: o.label || String.fromCharCode(65 + idx),
          text: o.text.trim(),
        }))
        .filter((o) => o.text.length > 0);
      const hasVisualExample = effectiveProblemImages.length > 0 || groupExProblemSequence.length > 0 || groupExVisualOptions.length > 0;
      const activeOptsForAnswer = groupExVisualOptions.length > 0 ? groupExVisualOptions : filledTextOpts;
      const chosenOpt = activeOptsForAnswer.find((o: any) => String(o.id) === String(groupExCorrectId)) || activeOptsForAnswer[0];
      const computedAnswer = chosenOpt
        ? (chosenOpt.text ? String(chosenOpt.text) : `(${chosenOpt.label}) Option ${chosenOpt.label}`)
        : "";
      const exampleObj =
        groupExPrompt.trim() || groupExPromptUr.trim() || filledTextOpts.length > 0 || groupExExplanation.trim() || hasVisualExample
          ? {
              prompt: groupExPrompt.trim(),
              ...(groupExPromptUr.trim() ? { prompt_ur: groupExPromptUr.trim() } : {}),
              ...(effectiveProblemImages.length > 0 ? { problem_images: effectiveProblemImages } : {}),
              ...(groupExProblemSequence.length > 0 ? { problem_sequence: groupExProblemSequence } : {}),
              options: groupExVisualOptions.length > 0 ? groupExVisualOptions : filledTextOpts,
              correct_answer: chosenOpt ? String(chosenOpt.id) : groupExCorrectId,
              answer: computedAnswer,
              explanation: groupExExplanation.trim(),
              ...(groupExExplanationUr.trim() ? { explanation_ur: groupExExplanationUr.trim() } : {}),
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
    const qCount = g.question_count || 0;
    const msg = qCount > 0
      ? `Direction group "${g.title}" has ${qCount} question(s) linked. Are you sure you want to delete this group?`
      : `Delete direction group "${g.title}"?`;
    if (!confirm(msg)) return;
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
    setEditSubCode(st.code);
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
          code: editSubCode.trim(),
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

  const filteredTypes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let base = types;

    if (!q && (focusSubtype || focusType)) {
      base = types
        .map((t) => {
          if (focusSubtype) {
            const matchingSubs = t.subtypes.filter((st) => st.code === focusSubtype);
            if (matchingSubs.length > 0) {
              return { ...t, subtypes: matchingSubs };
            }
            return null;
          }
          if (focusType && t.code === focusType) {
            return t;
          }
          return null;
        })
        .filter(Boolean) as QuestionTypeNode[];
    }

    if (!q) return base;

    return base
      .map((t) => {
        const typeMatches =
          t.code.toLowerCase().includes(q) ||
          t.label.toLowerCase().includes(q) ||
          (t.label_ur || "").toLowerCase().includes(q) ||
          (t.description || "").toLowerCase().includes(q);

        const matchedSubtypes = t.subtypes
          .map((st) => {
            const subMatches =
              st.code.toLowerCase().includes(q) ||
              st.label.toLowerCase().includes(q) ||
              (st.label_ur || "").toLowerCase().includes(q) ||
              (st.description || "").toLowerCase().includes(q);

            const allGroups = st.direction_groups || [];
            const matchedGroups = allGroups.filter(
              (g) =>
                g.code.toLowerCase().includes(q) ||
                g.title.toLowerCase().includes(q) ||
                (g.title_ur || "").toLowerCase().includes(q) ||
                g.directions_en.toLowerCase().includes(q) ||
                (g.directions_ur || "").toLowerCase().includes(q) ||
                (g.hint_en || "").toLowerCase().includes(q)
            );

            if (subMatches || matchedGroups.length > 0) {
              return {
                ...st,
                direction_groups: matchedGroups.length > 0 ? matchedGroups : allGroups
              };
            }
            return null;
          })
          .filter(Boolean) as QuestionSubtypeNode[];

        if (typeMatches || matchedSubtypes.length > 0) {
          return {
            ...t,
            subtypes: matchedSubtypes.length > 0 ? matchedSubtypes : t.subtypes
          };
        }
        return null;
      })
      .filter(Boolean) as QuestionTypeNode[];
  }, [types, searchQuery, focusSubtype, focusType]);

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

      {/* Focused Subtype Context Banner */}
      {(focusSubtype || focusType) && !searchQuery.trim() && (
        <div className="bg-indigo-50 border border-indigo-200 px-4 py-3 rounded-2xl flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs sm:text-sm font-bold text-indigo-950 flex items-center gap-2">
            <Layers className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>
              {focusSubtype
                ? `Focused on Sub-Type "${focusSubtype}" — manage its Direction Groups below.`
                : `Focused on Question Type "${focusType}".`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setFocusSubtype("");
              setFocusType("");
            }}
            className="px-3 py-1.5 rounded-xl bg-white hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold cursor-pointer transition"
          >
            Show All Types &amp; Sub-Types
          </button>
        </div>
      )}

      {/* Search Bar across Types, Sub-Types & Direction Groups */}
      <div className="bg-white px-4 py-3 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search types, sub-types, direction groups, Urdu labels, or directions..."
            className="w-full pl-10 pr-9 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 cursor-pointer"
              title="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        {searchQuery.trim() && (
          <span className="text-xs font-bold text-teal-700 bg-teal-50 border border-teal-200 px-3 py-1.5 rounded-xl">
            {filteredTypes.length} {filteredTypes.length === 1 ? "Type" : "Types"} matched
          </span>
        )}
      </div>

      {/* Hierarchical Tree Container */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs divide-y divide-slate-100">
        {filteredTypes.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No question types, sub-types, or direction groups match &ldquo;{searchQuery}&rdquo;.
          </div>
        ) : (
          filteredTypes.map((t) => {
          const hasChildren = Boolean(t.has_subtypes) || t.subtypes.length > 0;
          const isExpanded = searchQuery.trim() || focusSubtype || focusType ? true : !!expandedCodes[t.code];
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
                      const isSubExpanded = searchQuery.trim() || focusSubtype === st.code ? true : !!expandedSubtypes[st.code];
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
                                  value={editSubCode}
                                  onChange={(e) => setEditSubCode(e.target.value)}
                                  className="w-44 px-2.5 py-1.5 rounded-lg border border-teal-300 text-xs font-mono font-bold bg-white"
                                  placeholder="sub_type_code"
                                  title="Sub-Type Code Slug"
                                />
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
                                        <p dir="rtl" className="font-urdu text-lg leading-loose text-slate-700">
                                          {renderUrduWithLtrRuns(g.directions_ur)}
                                        </p>
                                      )}
                                      {(() => {
                                        let ex: any = null;
                                        try {
                                          if (g.example_json) ex = JSON.parse(g.example_json);
                                        } catch {}
                                         if (!ex || (!ex.prompt && !ex.prompt_ur && !ex.answer && !(Array.isArray(ex.problem_images) && ex.problem_images.length > 0) && !(Array.isArray(ex.problem_sequence) && ex.problem_sequence.length > 0))) {
                                          return null;
                                        }
                                        return (
                                          <details className="pt-1 text-xs">
                                            <summary className="inline-flex items-center gap-1.5 font-bold text-indigo-700 hover:text-indigo-900 cursor-pointer select-none">
                                              <span>View Worked Example &amp; Solution</span>
                                            </summary>
                                            <div className="mt-2 p-3 rounded-xl bg-white border border-indigo-100 space-y-2.5">
                                              {ex.prompt && <div className="text-slate-900">{renderBilingualLines(ex.prompt)}</div>}
                                              {ex.prompt_ur && (
                                                <div dir="rtl" className="font-urdu text-lg leading-loose text-slate-900">
                                                  {renderUrduWithLtrRuns(ex.prompt_ur)}
                                                </div>
                                              )}
                                              {Array.isArray(ex.problem_sequence) && ex.problem_sequence.length > 0 ? (
                                                <div className="space-y-1">
                                                  <div className="text-[10px] font-bold uppercase text-slate-500">Problem Figures:</div>
                                                  <div className="flex flex-wrap items-center gap-2">
                                                    {ex.problem_sequence.map((item: any, sIdx: number) =>
                                                      item.kind === "image" ? (
                                                        <div key={item.id || sIdx} className="w-14 h-14 rounded-lg border border-slate-200 bg-slate-50 p-1 flex items-center justify-center">
                                                          <img src={item.image_url} alt={item.label || `Fig ${sIdx + 1}`} className="max-h-full max-w-full object-contain" />
                                                        </div>
                                                      ) : (
                                                        <span
                                                          key={item.id || sIdx}
                                                          className={`px-2 py-1 rounded-lg font-black ${
                                                            item.text === "?"
                                                              ? "w-14 h-14 border-2 border-dashed border-amber-400 bg-amber-50 text-amber-600 text-lg flex items-center justify-center"
                                                              : "text-lg text-slate-700"
                                                          }`}
                                                        >
                                                          {item.text}
                                                        </span>
                                                      )
                                                    )}
                                                  </div>
                                                </div>
                                              ) : Array.isArray(ex.problem_images) && ex.problem_images.length > 0 ? (
                                                <div className="space-y-1">
                                                  <div className="text-[10px] font-bold uppercase text-slate-500">Problem Figures:</div>
                                                  <div className="flex flex-wrap gap-2">
                                                    {ex.problem_images.map((img: string, pIdx: number) => (
                                                      <div key={pIdx} className="w-14 h-14 rounded-lg border border-slate-200 bg-slate-50 p-1 flex items-center justify-center">
                                                        <img src={img} alt={`Fig ${pIdx + 1}`} className="max-h-full max-w-full object-contain" />
                                                      </div>
                                                    ))}
                                                  </div>
                                                </div>
                                              ) : null}
                                              {Array.isArray(ex.options) && ex.options.length > 0 && (
                                                ex.options.some((o: any) => typeof o === "object" && o?.image_url) ? (
                                                  <div className="space-y-1">
                                                    <div className="text-[10px] font-bold uppercase text-slate-500">Answer Figures:</div>
                                                    <div className="flex flex-wrap gap-2">
                                                      {ex.options.map((o: any, oIdx: number) => (
                                                        <div key={o.id || oIdx} className="w-14 rounded-lg border border-slate-200 bg-slate-50 p-1 flex flex-col items-center">
                                                          <span className="text-[10px] font-black text-slate-700">{o.label || String.fromCharCode(65 + oIdx)}</span>
                                                          {o.image_url && <img src={o.image_url} alt={o.label || "Opt"} className="h-10 w-10 object-contain" />}
                                                        </div>
                                                      ))}
                                                    </div>
                                                  </div>
                                                ) : (
                                                  <div className="text-slate-600">
                                                    <span className="font-bold">Options:</span>{" "}
                                                    {ex.options.map((o: any) => (typeof o === "string" ? o : o?.text || o?.label)).join(" | ")}
                                                  </div>
                                                )
                                              )}
                                              {ex.answer && <div className="font-bold text-emerald-700">Answer: {ex.answer}</div>}
                                              {(ex.explanation || ex.explanation_ur) && (
                                                <div className="text-slate-600 space-y-1">
                                                  <div className="font-bold text-slate-700">Solution:</div>
                                                  {ex.explanation && renderBilingualLines(ex.explanation, true)}
                                                  {ex.explanation_ur && (
                                                    <div dir="rtl" className="font-urdu text-base sm:text-lg leading-loose text-slate-800">
                                                      {renderUrduWithLtrRuns(ex.explanation_ur)}
                                                    </div>
                                                  )}
                                                </div>
                                              )}
                                            </div>
                                          </details>
                                        );
                                      })()}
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
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteGroup(g)}
                                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                                        title="Delete Direction Group"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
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
        })
        )}
      </div>

      {/* Direction Group Create / Edit Modal */}
      {groupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-3 sm:p-5">
          <form
            onSubmit={handleSaveGroup}
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] overflow-y-auto p-6 space-y-4"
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

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Code Slug {editingGroup ? "(Editable — updates linked questions)" : "(Optional)"}
              </label>
              <input
                type="text"
                value={groupCode}
                onChange={(e) => setGroupCode(e.target.value)}
                placeholder="Auto-generated from title if blank"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Directions (English) *</label>
                <textarea
                  required
                  rows={3}
                  value={groupDirEn}
                  onChange={(e) => setGroupDirEn(e.target.value)}
                  placeholder="e.g. Find one of the four words given that cannot be formed from the letters of the word in capital letters."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm leading-relaxed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Directions (Urdu — Optional)</label>
                <textarea
                  rows={3}
                  dir="rtl"
                  value={groupDirUr}
                  onChange={(e) => setGroupDirUr(e.target.value)}
                  placeholder="اردو ہدایات..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-emerald-200 font-urdu text-xl leading-loose"
                />
              </div>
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

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                  Worked Example (Optional)
                </div>
                <button
                  type="button"
                  onClick={() => setIsExampleSlicerOpen(true)}
                  className="px-3 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>Slice Example Figures (Non-Verbal Slicer)</span>
                </button>
              </div>

              {/* Flexible Problem Figures & Connectors Sequence Builder */}
              <ProblemSequenceEditor
                items={groupExProblemSequence}
                onChange={(next) => {
                  setGroupExProblemSequence(next);
                  setGroupExProblemImages(
                    next
                      .filter((i): i is Extract<ProblemSequenceItem, { kind: "image" }> => i.kind === "image")
                      .map((i) => i.image_url)
                  );
                }}
              />

              {groupExVisualOptions.length > 0 && (
                <div className="p-3 rounded-xl bg-white border border-orange-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-orange-800 uppercase">
                      Answer Figures (Options)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setGroupExProblemImages([]);
                        setGroupExProblemSequence([]);
                        setGroupExVisualOptions([]);
                      }}
                      className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      Clear Visuals
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {groupExVisualOptions.map((opt, idx) => {
                      const optLabel = opt.label || String.fromCharCode(65 + idx);
                      const isCorrectOpt =
                        String(groupExCorrectId) === String(opt.id) ||
                        String(groupExCorrectId).toLowerCase() === optLabel.toLowerCase();
                      return (
                        <div
                          key={opt.id || idx}
                          className={`w-16 rounded-lg border p-1 flex flex-col items-center gap-0.5 ${
                            isCorrectOpt
                              ? "border-emerald-400 bg-emerald-50 ring-1 ring-emerald-400"
                              : "border-slate-200 bg-slate-50"
                          }`}
                        >
                          <span className={`text-[10px] font-black ${isCorrectOpt ? "text-emerald-700" : "text-slate-600"}`}>
                            {optLabel} {isCorrectOpt ? "✓" : ""}
                          </span>
                          {opt.image_url && (
                            <img src={opt.image_url} alt={optLabel} className="h-12 w-12 object-contain" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-600 uppercase">Example Question / Prompt (English)</label>
                  <textarea
                    rows={2}
                    value={groupExPrompt}
                    onChange={(e) => setGroupExPrompt(e.target.value)}
                    placeholder="e.g. 4 : 16 :: 7 : ? or Examine the sequence below..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-emerald-700 uppercase">Example Question / Prompt (Urdu — Optional)</label>
                  <textarea
                    rows={2}
                    dir="rtl"
                    value={groupExPromptUr}
                    onChange={(e) => setGroupExPromptUr(e.target.value)}
                    placeholder="اردو مثال کا سوال (اختیاری)..."
                    className="w-full px-3 py-1.5 rounded-xl border border-emerald-200 font-urdu text-lg bg-white"
                  />
                </div>

                {groupExVisualOptions.length === 0 ? (
                  <div className="lg:col-span-2 space-y-2 bg-white p-3.5 rounded-xl border border-teal-200">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                        Example Answer Choices (Option A to {String.fromCharCode(64 + groupExOptionList.length)}):
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-teal-700 font-bold bg-teal-50 px-2 py-0.5 rounded border border-teal-200">
                          Click radio button to mark correct answer
                        </span>
                        {groupExOptionList.length < 5 && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextIdx = groupExOptionList.length;
                              setGroupExOptionList((prev) => [
                                ...prev,
                                { id: String(nextIdx + 1), label: String.fromCharCode(65 + nextIdx), text: "" },
                              ]);
                            }}
                            className="text-[10px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded border border-emerald-200 cursor-pointer"
                          >
                            + Add Option
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {groupExOptionList.map((opt, oIdx) => {
                        const isCorrect = String(groupExCorrectId) === String(opt.id);
                        return (
                          <div
                            key={opt.id}
                            className={`flex items-center gap-2 p-2 rounded-xl border transition ${
                              isCorrect
                                ? "bg-emerald-50/70 border-emerald-400 ring-1 ring-emerald-500/20"
                                : "bg-slate-50/50 border-slate-200"
                            }`}
                          >
                            <input
                              type="radio"
                              name="group_ex_correct"
                              checked={isCorrect}
                              onChange={() => setGroupExCorrectId(opt.id)}
                              className="w-4 h-4 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                            />
                            <span
                              className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center shrink-0 ${
                                isCorrect ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {opt.label}
                            </span>
                            <input
                              type="text"
                              value={opt.text}
                              onChange={(e) => {
                                const copy = [...groupExOptionList];
                                copy[oIdx] = { ...copy[oIdx], text: e.target.value };
                                setGroupExOptionList(copy);
                              }}
                              placeholder={`Option ${opt.label}`}
                              className="flex-1 min-w-0 px-2.5 py-1.5 text-sm font-medium bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-teal-500"
                            />
                            {isCorrect && (
                              <span className="text-[9px] font-black text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded uppercase shrink-0">
                                Correct
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="lg:col-span-2 space-y-1">
                    <label className="block text-[11px] font-bold text-emerald-700 uppercase">Correct Visual Option</label>
                    <div className="flex flex-wrap gap-2">
                      {groupExVisualOptions.map((vo) => (
                        <label
                          key={vo.id}
                          className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                            String(groupExCorrectId) === String(vo.id)
                              ? "bg-emerald-50 border-emerald-400 text-emerald-800"
                              : "bg-white border-slate-200 text-slate-700"
                          }`}
                        >
                          <input
                            type="radio"
                            name="group_ex_visual_correct"
                            checked={String(groupExCorrectId) === String(vo.id)}
                            onChange={() => setGroupExCorrectId(String(vo.id))}
                            className="w-3.5 h-3.5 text-emerald-600"
                          />
                          <span>Option {vo.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-600 uppercase">Solution / Explanation (English)</label>
                  <textarea
                    rows={2}
                    value={groupExExplanation}
                    onChange={(e) => setGroupExExplanation(e.target.value)}
                    placeholder="Step-by-step explanation for the example"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-emerald-700 uppercase">Solution / Explanation (Urdu — Optional)</label>
                  <textarea
                    rows={2}
                    dir="rtl"
                    value={groupExExplanationUr}
                    onChange={(e) => setGroupExExplanationUr(e.target.value)}
                    placeholder="مثال کی وضاحت اردو میں (اختیاری)..."
                    className="w-full px-3 py-2 rounded-xl border border-emerald-200 font-urdu text-lg leading-loose bg-white"
                  />
                </div>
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

      {/* Non-Verbal Slicer Modal for Direction Group Worked Example */}
      <NonVerbalSlicerModal
        isOpen={isExampleSlicerOpen}
        onClose={() => setIsExampleSlicerOpen(false)}
        courses={[]}
        exampleMode={true}
        onApplyToManualEditor={(data) => {
          const imgs = data.problemImages || [];
          setGroupExProblemImages(imgs);
          setGroupExProblemSequence(imagesToSequence(imgs));
          setGroupExVisualOptions(data.options || []);
          const matchedOpt = (data.options || []).find((o) => String(o.id) === String(data.correctAnswer));
          if (matchedOpt) {
            setGroupExCorrectId(String(matchedOpt.id));
          } else if (data.correctAnswer) {
            setGroupExCorrectId(String(data.correctAnswer));
          }
          if (data.questionText) {
            const parts = data.questionText.split(/\s+\/\s+|\n+/).map((s) => s.trim()).filter(Boolean);
            const enParts = parts.filter((p) => !/[\u0600-\u06FF]/.test(p));
            const urParts = parts.filter((p) => /[\u0600-\u06FF]/.test(p));
            setGroupExPrompt(enParts.join(" ") || data.questionText);
            if (urParts.length > 0) setGroupExPromptUr(urParts.join(" "));
          }
          if (data.explanation) {
            const parts = data.explanation.split(/\s+\/\s+|\n+/).map((s) => s.trim()).filter(Boolean);
            const enParts = parts.filter((p) => !/[\u0600-\u06FF]/.test(p));
            const urParts = parts.filter((p) => /[\u0600-\u06FF]/.test(p));
            setGroupExExplanation(enParts.join(" ") || data.explanation);
            if (urParts.length > 0) setGroupExExplanationUr(urParts.join(" "));
          }
          setIsExampleSlicerOpen(false);
        }}
      />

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
