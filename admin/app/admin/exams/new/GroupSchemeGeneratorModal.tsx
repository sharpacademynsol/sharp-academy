"use client";

import React, { useEffect, useMemo, useState } from "react";
import { X, Layers, Sparkles, Check, AlertCircle, Loader2, BookOpen } from "lucide-react";
import { Question } from "./ExamEditor";
import { convertBankItemToExamQuestion } from "./QuestionBankDrawer";

interface DirectionGroupItem {
  id: number;
  parent_type: string;
  subtype_code: string;
  code: string;
  title: string;
  title_ur?: string;
  directions_en: string;
  directions_ur?: string;
  hint_en?: string;
  example_json?: string;
  question_count?: number;
}

interface SubtypeItem {
  code: string;
  parent_type: string;
  title: string;
  title_ur?: string;
  groups?: DirectionGroupItem[];
}

interface GroupSchemeConfig {
  selected: boolean;
  count: number;
  showDirections: boolean;
  showExample: boolean;
}

interface GroupSchemeGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onGenerateQuestions: (questions: Question[], mode: "append" | "replace") => void;
  alreadyImportedIds: number[];
}

export default function GroupSchemeGeneratorModal({
  isOpen,
  onClose,
  onGenerateQuestions,
  alreadyImportedIds,
}: GroupSchemeGeneratorModalProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [subtypes, setSubtypes] = useState<SubtypeItem[]>([]);
  const [groups, setGroups] = useState<DirectionGroupItem[]>([]);

  const [filterParentType, setFilterParentType] = useState<"all" | "verbal_reasoning" | "non_verbal">("all");
  const [filterSubtype, setFilterSubtype] = useState<string>("all");
  const [schemeMap, setSchemeMap] = useState<Record<string, GroupSchemeConfig>>({});
  const [insertMode, setInsertMode] = useState<"append" | "replace">("append");

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    async function loadTaxonomy() {
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch("/api/admin/question-types");
        const data = (await res.json()) as any;
        if (!res.ok || !data?.success) throw new Error(data?.error || "Failed to load question groups");
        if (!active) return;

        const allSubtypes: SubtypeItem[] = [];
        const allGroups: DirectionGroupItem[] = [];
        for (const t of data.types || []) {
          for (const st of t.subtypes || []) {
            allSubtypes.push({
              code: st.code,
              parent_type: st.parent_type || t.code,
              title: st.title,
              title_ur: st.title_ur,
              groups: st.groups || [],
            });
            for (const g of st.groups || []) {
              allGroups.push(g);
            }
          }
        }
        setSubtypes(allSubtypes);
        setGroups(allGroups);
      } catch (err: any) {
        if (active) setErrorMsg(err.message || "Failed to load taxonomy");
      } finally {
        if (active) setIsLoading(false);
      }
    }
    loadTaxonomy();
    return () => {
      active = false;
    };
  }, [isOpen]);

  const visibleSubtypes = useMemo(() => {
    return subtypes.filter((st) => filterParentType === "all" || st.parent_type === filterParentType);
  }, [subtypes, filterParentType]);

  const visibleGroups = useMemo(() => {
    return groups.filter((g) => {
      if (filterParentType !== "all" && g.parent_type !== filterParentType) return false;
      if (filterSubtype !== "all" && g.subtype_code !== filterSubtype) return false;
      return true;
    });
  }, [groups, filterParentType, filterSubtype]);

  const getGroupConfig = (code: string): GroupSchemeConfig => {
    return (
      schemeMap[code] || {
        selected: false,
        count: 5,
        showDirections: true,
        showExample: false,
      }
    );
  };

  const updateGroupConfig = (code: string, patch: Partial<GroupSchemeConfig>) => {
    setSchemeMap((prev) => ({
      ...prev,
      [code]: {
        ...(prev[code] || { selected: false, count: 5, showDirections: true, showExample: false }),
        ...patch,
      },
    }));
  };

  const selectedGroups = useMemo(() => {
    return groups.filter((g) => schemeMap[g.code]?.selected);
  }, [groups, schemeMap]);

  const totalPlannedQuestions = useMemo(() => {
    return selectedGroups.reduce((sum, g) => sum + Math.max(1, Number(schemeMap[g.code]?.count || 5)), 0);
  }, [selectedGroups, schemeMap]);

  const handleGenerate = async () => {
    if (selectedGroups.length === 0) return;
    setIsGenerating(true);
    setErrorMsg(null);
    try {
      const generated: Question[] = [];
      const usedIds = new Set<number>(insertMode === "append" ? alreadyImportedIds : []);

      for (const grp of selectedGroups) {
        const cfg = getGroupConfig(grp.code);
        const targetCount = Math.max(1, Number(cfg.count) || 5);

        const res = await fetch(`/api/admin/question-bank?group_code=${encodeURIComponent(grp.code)}&limit=all`);
        const data = (await res.json()) as any;
        if (!res.ok) throw new Error(data?.error || `Failed to load questions for ${grp.title}`);

        const pool = ((data.questions || []) as any[]).filter((item) => !usedIds.has(Number(item.id)));
        // Shuffle pool cleanly
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }

        const picked = pool.slice(0, targetCount);
        for (const item of picked) {
          usedIds.add(Number(item.id));
          const q = convertBankItemToExamQuestion(item);
          q.group_code = grp.code;
          q.group_title = grp.title;
          q.group_title_ur = grp.title_ur || "";
          q.group_directions_en = grp.directions_en;
          q.group_directions_ur = grp.directions_ur || "";
          q.group_hint_en = grp.hint_en || "";
          q.group_example_json = grp.example_json || "";
          q.show_group_directions = cfg.showDirections;
          q.show_group_example = cfg.showExample;
          generated.push(q);
        }
      }

      if (generated.length === 0) {
        setErrorMsg("No available questions were found in the selected direction groups.");
        setIsGenerating(false);
        return;
      }

      onGenerateQuestions(generated, insertMode);
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to generate questions from scheme");
    } finally {
      setIsGenerating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-5xl max-h-[90vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-indigo-600 to-teal-600 text-white flex items-center justify-center shadow-md">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900">
                Group-Based Exam Scheme Generator
              </h2>
              <p className="text-xs text-slate-500">
                Select Question Groups, set 5–10 questions per group, and optionally include Directions &amp; Worked Example headers.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Filters */}
        <div className="px-6 py-3 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: "all", label: "All Intelligence Groups" },
                { id: "verbal_reasoning", label: "Verbal Reasoning" },
                { id: "non_verbal", label: "Non-Verbal Intelligence" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFilterParentType(tab.id);
                  setFilterSubtype("all");
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  filterParentType === tab.id
                    ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                    : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            value={filterSubtype}
            onChange={(e) => setFilterSubtype(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="all">All Sub-Types ({visibleSubtypes.length})</option>
            {visibleSubtypes.map((st) => (
              <option key={st.code} value={st.code}>
                {st.title}
              </option>
            ))}
          </select>
        </div>

        {/* Group List */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 bg-slate-50/60 space-y-2.5">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center text-slate-400 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
              <span className="text-xs font-semibold">Loading Direction Groups...</span>
            </div>
          ) : visibleGroups.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No direction groups found for the selected filter.
            </div>
          ) : (
            visibleGroups.map((grp) => {
              const cfg = getGroupConfig(grp.code);
              const availableCount = grp.question_count || 0;
              let hasExample = false;
              if (grp.example_json) {
                try {
                  const parsed = JSON.parse(grp.example_json);
                  hasExample = Boolean(
                    parsed && (parsed.prompt || parsed.prompt_ur || parsed.options || parsed.answer || parsed.explanation || (Array.isArray(parsed.problem_images) && parsed.problem_images.length > 0))
                  );
                } catch {}
              }

              return (
                <div
                  key={grp.code}
                  className={`p-4 rounded-2xl border transition ${
                    cfg.selected
                      ? "bg-white border-indigo-400 ring-2 ring-indigo-500/15 shadow-sm"
                      : "bg-white border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <label className="flex items-start gap-3 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={cfg.selected}
                        onChange={(e) => updateGroupConfig(grp.code, { selected: e.target.checked })}
                        className="mt-1 w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-extrabold text-slate-900">{grp.title}</span>
                          {grp.title_ur && (
                            <span dir="rtl" className="font-urdu text-base text-slate-600 leading-none">
                              ({grp.title_ur})
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                              availableCount > 0
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-slate-100 text-slate-400 border-slate-200"
                            }`}
                          >
                            {availableCount} Qs in Bank
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 line-clamp-2 mt-1">
                          {grp.directions_en}
                        </p>
                      </div>
                    </label>

                    <div className="flex flex-wrap items-center gap-3 shrink-0 pl-7 lg:pl-0">
                      {/* Count selector */}
                      <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5">
                        <span className="text-[10px] font-bold text-slate-500 uppercase">Qty:</span>
                        {[5, 10].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => updateGroupConfig(grp.code, { selected: true, count: preset })}
                            className={`px-2 py-0.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                              cfg.count === preset && cfg.selected
                                ? "bg-indigo-600 text-white"
                                : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                            }`}
                          >
                            {preset}
                          </button>
                        ))}
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={cfg.count}
                          onChange={(e) =>
                            updateGroupConfig(grp.code, {
                              selected: true,
                              count: Math.max(1, Number(e.target.value) || 1),
                            })
                          }
                          className="w-12 px-1.5 py-0.5 text-xs font-bold text-center bg-white border border-slate-200 rounded-lg"
                        />
                      </div>

                      {/* Show Directions toggle */}
                      <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer bg-indigo-50/70 px-2.5 py-1.5 rounded-xl border border-indigo-200/70">
                        <input
                          type="checkbox"
                          checked={cfg.showDirections}
                          onChange={(e) => updateGroupConfig(grp.code, { showDirections: e.target.checked })}
                          className="w-3.5 h-3.5 rounded text-indigo-600 cursor-pointer"
                        />
                        <span>Directions</span>
                      </label>

                      {/* Optional Example toggle */}
                      <label
                        className={`flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-1.5 rounded-xl border ${
                          hasExample
                            ? "text-emerald-800 bg-emerald-50/70 border-emerald-200 cursor-pointer"
                            : "text-slate-400 bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed"
                        }`}
                        title={hasExample ? "Show worked example at the start of this group" : "No worked example defined for this group"}
                      >
                        <input
                          type="checkbox"
                          disabled={!hasExample}
                          checked={hasExample && cfg.showExample}
                          onChange={(e) => updateGroupConfig(grp.code, { showExample: e.target.checked })}
                          className="w-3.5 h-3.5 rounded text-emerald-600 cursor-pointer"
                        />
                        <span>Example (Optional)</span>
                      </label>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 text-xs">
            <span className="font-bold text-slate-700">
              {selectedGroups.length} Group(s) • ~{totalPlannedQuestions} Questions
            </span>
            <div className="flex items-center bg-slate-100 p-0.5 rounded-xl text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setInsertMode("append")}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                  insertMode === "append" ? "bg-white text-indigo-700 shadow-2xs" : "text-slate-500"
                }`}
              >
                Append to Exam
              </button>
              <button
                type="button"
                onClick={() => setInsertMode("replace")}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                  insertMode === "replace" ? "bg-white text-rose-700 shadow-2xs" : "text-slate-500"
                }`}
              >
                Replace Existing
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-bold transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={selectedGroups.length === 0 || isGenerating}
              onClick={handleGenerate}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-teal-600 hover:from-indigo-700 hover:to-teal-700 disabled:opacity-50 text-white text-xs font-black flex items-center gap-2 shadow-md transition cursor-pointer"
            >
              {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              <span>Generate &amp; Add to Exam</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
