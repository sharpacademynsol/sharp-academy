"use client";

import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Plus, X, GripVertical } from "lucide-react";

export type ProblemSequenceItem =
  | { id: string; kind: "image"; image_url: string; label?: string }
  | { id: string; kind: "symbol"; text: string };

interface ProblemSequenceEditorProps {
  items: ProblemSequenceItem[];
  onChange: (next: ProblemSequenceItem[]) => void;
  title?: string;
  onAddShape?: () => string; // optional callback returning default SVG/image URL
}

const uid = () => `seq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

export function imagesToSequence(images: string[]): ProblemSequenceItem[] {
  return images.map((url, idx) => ({
    id: `img_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    kind: "image",
    image_url: url,
    label: `Fig ${idx + 1}`,
  }));
}

/**
 * Maps a question's own problemImages into a Direction Group's template problem_sequence
 * (preserving all symbol connectors like →, :, ::, ? from the group's example).
 */
export function applyGroupSequencePattern(
  templateSequence: ProblemSequenceItem[] | undefined | null,
  problemImages: string[]
): ProblemSequenceItem[] | null {
  if (!Array.isArray(templateSequence) || templateSequence.length === 0) return null;
  if (!templateSequence.some((i) => i.kind === "symbol")) return null;

  let imgIdx = 0;
  const mapped: ProblemSequenceItem[] = [];
  for (let i = 0; i < templateSequence.length; i++) {
    const item = templateSequence[i];
    if (item.kind === "image") {
      if (imgIdx < problemImages.length) {
        mapped.push({
          id: `mapped_img_${imgIdx}_${i}`,
          kind: "image",
          image_url: problemImages[imgIdx],
          label: `Fig ${imgIdx + 1}`,
        });
        imgIdx++;
      }
    } else {
      mapped.push({
        id: `mapped_sym_${i}`,
        kind: "symbol",
        text: item.text,
      });
    }
  }
  while (imgIdx < problemImages.length) {
    mapped.push({
      id: `mapped_extra_${imgIdx}`,
      kind: "image",
      image_url: problemImages[imgIdx],
      label: `Fig ${imgIdx + 1}`,
    });
    imgIdx++;
  }
  return mapped;
}

export default function ProblemSequenceEditor({
  items,
  onChange,
  title = "Problem Figures & Connectors (Drag or use arrows to arrange)",
  onAddShape,
}: ProblemSequenceEditorProps) {
  const [customText, setCustomText] = useState("");
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const addSymbol = (sym: string) => {
    const trimmed = sym.trim();
    if (!trimmed) return;
    onChange([...items, { id: uid(), kind: "symbol", text: trimmed }]);
  };

  const addShape = () => {
    if (!onAddShape) return;
    const url = onAddShape();
    if (!url) return;
    const imgCount = items.filter((i) => i.kind === "image").length;
    onChange([
      ...items,
      { id: uid(), kind: "image", image_url: url, label: `Fig ${imgCount + 1}` },
    ]);
  };

  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= items.length || from === to) return;
    const copy = [...items];
    const [moved] = copy.splice(from, 1);
    copy.splice(to, 0, moved);
    onChange(copy);
  };

  const removeItem = (idx: number) => {
    onChange(items.filter((_, i) => i !== idx));
  };

  return (
    <div className="p-3 rounded-xl bg-white border border-slate-200 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider">
          {title}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { label: "+ →", val: "→" },
            { label: "+ :", val: ":" },
            { label: "+ ::", val: "::" },
            { label: "+ ?", val: "?" },
            { label: "+ =", val: "=" },
          ].map((btn) => (
            <button
              key={btn.val}
              type="button"
              onClick={() => addSymbol(btn.val)}
              className="px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-extrabold cursor-pointer transition"
              title={`Insert "${btn.val}" connector`}
            >
              {btn.label}
            </button>
          ))}
          {onAddShape && (
            <button
              type="button"
              onClick={addShape}
              className="px-2.5 py-1 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-800 border border-orange-200 text-xs font-bold flex items-center gap-1 cursor-pointer transition"
            >
              <Plus className="w-3 h-3" />
              <span>Shape</span>
            </button>
          )}
        </div>
      </div>

      {/* Custom Text / Symbol Input */}
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={customText}
          onChange={(e) => setCustomText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addSymbol(customText);
              setCustomText("");
            }
          }}
          placeholder="Insert custom text or symbol (e.g. IS TO, AS, ➔)..."
          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-400"
        />
        <button
          type="button"
          onClick={() => {
            addSymbol(customText);
            setCustomText("");
          }}
          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer"
        >
          + Add Text
        </button>
      </div>

      {/* Draggable / Reorderable Horizontal Sequence */}
      {items.length === 0 ? (
        <div className="py-4 text-center text-xs text-slate-400 italic border border-dashed border-slate-200 rounded-xl">
          No items yet. Slice figures or insert arrows/symbols above.
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-slate-50/80 border border-slate-200/80">
          {items.map((item, idx) => (
            <div
              key={item.id}
              draggable
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIdx !== null) {
                  moveItem(dragIdx, idx);
                  setDragIdx(null);
                }
              }}
              className={`group relative flex flex-col items-center gap-1 p-1.5 rounded-xl border transition cursor-grab active:cursor-grabbing ${
                item.kind === "symbol" && item.text === "?"
                  ? "bg-amber-50 border-amber-300 border-dashed"
                  : item.kind === "symbol"
                  ? "bg-indigo-50/70 border-indigo-200 min-w-[44px]"
                  : "bg-white border-slate-200 shadow-2xs"
              }`}
            >
              <div className="flex items-center justify-between w-full gap-1">
                <GripVertical className="w-3 h-3 text-slate-300" />
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  className="text-slate-300 hover:text-rose-600 cursor-pointer"
                  title="Remove item"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>

              {item.kind === "image" ? (
                <div className="w-14 h-14 flex items-center justify-center p-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image_url}
                    alt={item.label || `Fig ${idx + 1}`}
                    className="max-h-full max-w-full object-contain pointer-events-none"
                  />
                </div>
              ) : (
                <div
                  className={`h-14 px-2 flex items-center justify-center font-black ${
                    item.text === "?"
                      ? "text-xl text-amber-600"
                      : "text-lg text-slate-800"
                  }`}
                >
                  {item.text}
                </div>
              )}

              <div className="flex items-center gap-1 pt-0.5">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveItem(idx, idx - 1)}
                  className="p-0.5 rounded hover:bg-slate-200 disabled:opacity-25 text-slate-500 cursor-pointer"
                  title="Move Left"
                >
                  <ArrowLeft className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  disabled={idx === items.length - 1}
                  onClick={() => moveItem(idx, idx + 1)}
                  className="p-0.5 rounded hover:bg-slate-200 disabled:opacity-25 text-slate-500 cursor-pointer"
                  title="Move Right"
                >
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
