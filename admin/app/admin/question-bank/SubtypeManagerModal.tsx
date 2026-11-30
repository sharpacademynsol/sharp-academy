"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  X,
  Plus,
  Search,
  Layers,
  BrainCircuit,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Tag,
  Hash,
  HelpCircle,
  Sparkles,
  Info,
  Check
} from "lucide-react";
import { QuestionSubtype } from "@/lib/dynamicSubtypes";

interface SubtypeManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialParentType?: "non_verbal" | "verbal_reasoning";
  onSubtypesUpdated?: () => void;
}

export default function SubtypeManagerModal({
  isOpen,
  onClose,
  initialParentType = "non_verbal",
  onSubtypesUpdated
}: SubtypeManagerModalProps) {
  const [activeTab, setActiveTab] = useState<"non_verbal" | "verbal_reasoning">(initialParentType);
  const [subtypes, setSubtypes] = useState<QuestionSubtype[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Create Form State
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newLabelUr, setNewLabelUr] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Status Feedback
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    if (initialParentType) {
      setActiveTab(initialParentType);
    }
  }, [initialParentType]);

  // Fetch Subtypes
  const fetchSubtypes = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/admin/question-subtypes`);
      if (res.ok) {
        const data = (await res.json()) as any;
        setSubtypes(data.subtypes || []);
      }
    } catch (err) {
      console.error("[Fetch Subtypes Error]", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchSubtypes();
      setNotice(null);
      setIsAddingNew(false);
    }
  }, [isOpen]);

  // Filter Subtypes
  const filteredSubtypes = useMemo(() => {
    return subtypes.filter((s) => {
      if (s.parent_type !== activeTab) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase().trim();
      return (
        s.label.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        (s.label_ur && s.label_ur.includes(q)) ||
        (s.description && s.description.toLowerCase().includes(q))
      );
    });
  }, [subtypes, activeTab, searchQuery]);

  // Handle Add New Subtype
  const handleCreateSubtype = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;

    setIsSubmitting(true);
    setNotice(null);

    const autoCode = (newCode || newLabel)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_-]/g, "_")
      .replace(/_+/g, "_")
      .slice(0, 40);

    try {
      const res = await fetch("/api/admin/question-subtypes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          parent_type: activeTab,
          code: autoCode,
          label: newLabel.trim(),
          label_ur: newLabelUr.trim(),
          description: newDesc.trim(),
          icon: activeTab === "non_verbal" ? "Layers" : "BrainCircuit"
        })
      });

      const data = (await res.json()) as any;
      if (!res.ok) {
        throw new Error(data.error || "Failed to create subtype.");
      }

      setNotice({ type: "success", message: `Sub-type '${newLabel}' created successfully!` });
      setNewLabel("");
      setNewCode("");
      setNewLabelUr("");
      setNewDesc("");
      setIsAddingNew(false);
      fetchSubtypes();
      if (onSubtypesUpdated) onSubtypesUpdated();
    } catch (err: any) {
      setNotice({ type: "error", message: err.message || "Failed to add sub-type." });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Delete Subtype
  const handleDeleteSubtype = async (subtype: QuestionSubtype) => {
    if (subtype.is_system === 1) {
      alert("Core system sub-types cannot be deleted.");
      return;
    }

    if (!confirm(`Are you sure you want to delete custom sub-type '${subtype.label}'?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/question-subtypes?id=${subtype.id}`, {
        method: "DELETE"
      });
      const data = (await res.json()) as any;
      if (!res.ok) {
        throw new Error(data.error || "Failed to delete sub-type.");
      }
      setNotice({ type: "success", message: `Sub-type '${subtype.label}' deleted.` });
      fetchSubtypes();
      if (onSubtypesUpdated) onSubtypesUpdated();
    } catch (err: any) {
      setNotice({ type: "error", message: err.message });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/80 backdrop-blur-md overflow-hidden animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-5xl h-[88vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-200">
        
        {/* Header */}
        <header className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md">
              <Tag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900 tracking-tight">
                Manage Question Sub-Types
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Configure and define dynamic reasoning sub-types for Non-Verbal and Verbal question banks.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Tab Switcher & Search Bar */}
        <div className="px-6 py-3 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-2xl border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setActiveTab("non_verbal");
                setIsAddingNew(false);
              }}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                activeTab === "non_verbal"
                  ? "bg-orange-600 text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Non-Verbal Intelligence ({subtypes.filter((s) => s.parent_type === "non_verbal").length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab("verbal_reasoning");
                setIsAddingNew(false);
              }}
              className={`px-4 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                activeTab === "verbal_reasoning"
                  ? "bg-teal-600 text-white shadow-2xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <BrainCircuit className="w-4 h-4" />
              <span>Verbal Reasoning ({subtypes.filter((s) => s.parent_type === "verbal_reasoning").length})</span>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-1 max-w-md justify-end">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search sub-types by title, code or Urdu..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-slate-50"
              />
            </div>

            <button
              type="button"
              onClick={() => setIsAddingNew(!isAddingNew)}
              className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs transition shrink-0 active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>+ Add Sub-Type</span>
            </button>
          </div>
        </div>

        {/* Feedback Alert */}
        {notice && (
          <div
            className={`mx-6 mt-3 p-3 rounded-2xl border text-xs font-bold flex items-center justify-between gap-2 shrink-0 ${
              notice.type === "success"
                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                : "bg-rose-50 text-rose-800 border-rose-200"
            }`}
          >
            <div className="flex items-center gap-2">
              {notice.type === "success" ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600" />
              )}
              <span>{notice.message}</span>
            </div>
            <button onClick={() => setNotice(null)} className="p-1 hover:opacity-75">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Add New Subtype Form Drawer */}
        {isAddingNew && (
          <form
            onSubmit={handleCreateSubtype}
            className="mx-6 mt-4 p-5 rounded-3xl bg-blue-50/50 border border-blue-200 space-y-4 shrink-0 shadow-sm animate-in slide-in-from-top-2 duration-200"
          >
            <div className="flex items-center justify-between pb-2 border-b border-blue-200/60">
              <span className="text-xs font-black text-blue-950 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-blue-600" />
                <span>Add Custom {activeTab === "non_verbal" ? "Non-Verbal" : "Verbal"} Sub-Type</span>
              </span>
              <button
                type="button"
                onClick={() => setIsAddingNew(false)}
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                Cancel
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700">Sub-Type Title (English) *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Lateral Inversion, Paper Folding..."
                  value={newLabel}
                  onChange={(e) => {
                    setNewLabel(e.target.value);
                    if (!newCode) {
                      setNewCode(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9_-]/g, "_")
                          .replace(/_+/g, "_")
                      );
                    }
                  }}
                  className="w-full px-3 py-2 bg-white rounded-xl border border-slate-300 text-xs font-medium focus:ring-1 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700">Code Slug *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. lateral_inversion"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  className="w-full px-3 py-2 bg-white rounded-xl border border-slate-300 text-xs font-mono font-medium focus:ring-1 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-700">Urdu Title (اردو عنوان)</label>
                <input
                  type="text"
                  dir="rtl"
                  placeholder="مثال: آئینہ دار عکس"
                  value={newLabelUr}
                  onChange={(e) => setNewLabelUr(e.target.value)}
                  className="w-full px-3 py-2 bg-white rounded-xl border border-slate-300 text-xs font-medium focus:ring-1 focus:ring-blue-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-700">Description & Evaluation Rule</label>
              <input
                type="text"
                placeholder="Brief explanation of how questions in this category are solved..."
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="w-full px-3 py-2 bg-white rounded-xl border border-slate-300 text-xs font-medium focus:ring-1 focus:ring-blue-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setIsAddingNew(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !newLabel.trim()}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold shadow-md transition"
              >
                {isSubmitting ? "Creating..." : "Save Sub-Type"}
              </button>
            </div>
          </form>
        )}

        {/* Main Subtype Cards Grid */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {isLoading ? (
            <div className="p-12 text-center text-xs font-bold text-slate-400">
              Loading dynamic sub-types...
            </div>
          ) : filteredSubtypes.length === 0 ? (
            <div className="p-12 text-center text-xs text-slate-500 bg-slate-50 rounded-2xl border border-slate-200">
              No sub-types found matching your search.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {filteredSubtypes.map((st) => (
                <div
                  key={st.code}
                  className="p-4 rounded-2xl border border-slate-200 bg-white hover:border-slate-300 shadow-2xs hover:shadow-xs transition flex flex-col justify-between gap-3 group"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center text-xs font-bold">
                          {activeTab === "non_verbal" ? (
                            <Layers className="w-3.5 h-3.5 text-orange-600" />
                          ) : (
                            <BrainCircuit className="w-3.5 h-3.5 text-teal-600" />
                          )}
                        </span>
                        <h4 className="text-xs font-black text-slate-900">{st.label}</h4>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {st.is_system === 1 ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                            Core
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleDeleteSubtype(st)}
                            title="Delete custom sub-type"
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {st.label_ur && (
                      <p dir="rtl" className="text-xs font-bold text-slate-600 pr-1">
                        {st.label_ur}
                      </p>
                    )}

                    <p className="text-[11px] text-slate-500 leading-relaxed line-clamp-2">
                      {st.description || "Custom reasoning sub-type."}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                    <span className="bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                      code: {st.code}
                    </span>
                    <span className="font-bold text-slate-600">
                      {st.question_count ? `${st.question_count} questions` : "0 questions"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <span className="text-xs text-slate-500 font-medium">
            Showing {filteredSubtypes.length} of {subtypes.filter((s) => s.parent_type === activeTab).length} sub-types
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition"
          >
            Done
          </button>
        </footer>

      </div>
    </div>
  );
}
