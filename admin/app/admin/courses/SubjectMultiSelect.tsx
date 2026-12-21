"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, Check } from "lucide-react";

export default function SubjectMultiSelect({
  subjects,
}: {
  subjects: Array<{
    id: number;
    code: string;
    name: string;
    chapter_count?: number;
    topic_count?: number;
  }>;
}) {
  const [open, setOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggle = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectedCodes = subjects
    .filter((s) => selectedIds.includes(Number(s.id)))
    .map((s) => s.code);

  return (
    <div ref={containerRef} className="relative">
      {selectedIds.map((id) => (
        <input key={id} type="hidden" name="subject_ids" value={id} />
      ))}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs bg-white flex items-center justify-between gap-2 text-left hover:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 cursor-pointer"
      >
        <span className={`truncate ${selectedCodes.length > 0 ? "font-bold text-slate-900" : "text-slate-500 font-medium"}`}>
          {selectedCodes.length > 0
            ? `Subjects (${selectedCodes.length}): ${selectedCodes.join(", ")}`
            : "Assign Subjects (Optional)"}
        </span>
        <ChevronDown className={`w-4 h-4 text-slate-400 shrink-0 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute right-0 left-0 mt-1.5 z-40 bg-white border border-slate-200 rounded-2xl shadow-xl p-2 max-h-64 overflow-y-auto space-y-1">
          {subjects.map((s) => {
            const sid = Number(s.id);
            const checked = selectedIds.includes(sid);
            return (
              <button
                key={sid}
                type="button"
                onClick={() => toggle(sid)}
                className={`w-full px-2.5 py-2 rounded-xl text-xs flex items-center justify-between gap-2 text-left transition cursor-pointer ${
                  checked ? "bg-blue-50 text-blue-900 font-bold" : "hover:bg-slate-50 text-slate-700"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                      checked ? "bg-blue-600 border-blue-600 text-white" : "border-slate-300 bg-white"
                    }`}
                  >
                    {checked && <Check className="w-3 h-3" />}
                  </span>
                  <span className="font-mono text-[10px] font-black text-blue-600 shrink-0">{s.code}</span>
                  <span className="truncate">{s.name}</span>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0">
                  {Number(s.chapter_count || 0)} {Number(s.topic_count || 0) > 0 ? `Ch / ${s.topic_count}T` : "Units"}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
