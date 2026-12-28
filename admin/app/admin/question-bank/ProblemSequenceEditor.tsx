"use client";

import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Plus, X, GripVertical, Shapes, Edit3 } from "lucide-react";
import DiagramCanvasModal, { DiagramData, DiagramNode, DiagramSvgPreview } from "./DiagramCanvasModal";

export type ProblemSequenceItem =
  | { id: string; kind: "image"; image_url: string; label?: string }
  | { id: string; kind: "symbol"; text: string }
  | { id: string; kind: "diagram"; width: number; height: number; nodes: DiagramNode[] };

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
  if (!templateSequence.some((i) => i.kind === "symbol" || i.kind === "diagram")) return null;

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
    } else if (item.kind === "diagram") {
      mapped.push({
        id: `mapped_diag_${i}`,
        kind: "diagram",
        width: item.width,
        height: item.height,
        nodes: item.nodes.map((n) => ({ ...n })),
      });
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

/**
 * Extracts word/number tokens from question text (e.g. "? + [BELL, FRAME, STOP, KNOB]"
 * -> ["BELL", "FRAME", "STOP", "KNOB"]) to populate a Group's Visual Diagram template.
 */
export function extractQuestionTokensForDiagram(questionText?: string | null): string[] {
  const raw = String(questionText || "").trim();
  if (!raw) return [];
  const bracketMatch = raw.match(/\[([^\]]+)\]/);
  if (bracketMatch && bracketMatch[1]) {
    return bracketMatch[1]
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (raw.includes("::") || raw.includes(":")) {
    return raw
      .split(/::|:/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (raw.includes(",")) {
    return raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return raw
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Clones a Group's diagram item and replaces its `role === "value"` nodes
 * with the tokens extracted from `questionText`.
 */
export function applyDiagramTemplateWithValues(
  templateSequence: ProblemSequenceItem[] | undefined | null,
  questionText?: string | null
): Extract<ProblemSequenceItem, { kind: "diagram" }> | null {
  if (!Array.isArray(templateSequence)) return null;
  const diag = templateSequence.find(
    (i): i is Extract<ProblemSequenceItem, { kind: "diagram" }> => i.kind === "diagram"
  );
  if (!diag) return null;

  const tokens = extractQuestionTokensForDiagram(questionText);
  if (tokens.length === 0) return diag;

  const valueNodes = diag.nodes.filter((n) => n.role === "value");
  if (valueNodes.length === 0) return diag;

  // Exact match: keep exact positions
  if (tokens.length === valueNodes.length) {
    let tIdx = 0;
    return {
      ...diag,
      nodes: diag.nodes.map((n) =>
        n.role === "value" ? { ...n, text: tokens[tIdx++] } : { ...n }
      ),
    };
  }

  // Dynamic count (e.g. 3, 5, 6+ elements): re-distribute value nodes & their branch connectors
  const lineNodes = diag.nodes.filter((n) => n.type === "line" || n.type === "arrow");
  const baseNodes = diag.nodes.filter(
    (n) => n.role !== "value" && n.type !== "line" && n.type !== "arrow"
  );

  // If fewer tokens than template, trim excess value nodes & their closest lines
  if (tokens.length < valueNodes.length) {
    const keptValues = valueNodes.slice(0, tokens.length).map((n, i) => ({ ...n, text: tokens[i] }));
    const keptLines = lineNodes.slice(0, tokens.length).map((l) => ({ ...l }));
    return {
      ...diag,
      nodes: [...baseNodes.map((n) => ({ ...n })), ...keptLines, ...keptValues],
    };
  }

  // More tokens than template (e.g. 5 or 6 elements): space evenly vertically
  const sampleVal = valueNodes[0];
  const sampleLine = lineNodes[0];
  const stepY = 58;
  const padY = 24;
  const neededH = Math.max(diag.height || 280, padY * 2 + (tokens.length - 1) * stepY + 34);
  const startY = Math.round((neededH - (tokens.length - 1) * stepY - (sampleVal.fontSize || 24)) / 2);

  // Center base shapes vertically if height grew
  const dyBase = (neededH - (diag.height || 280)) / 2;
  const shiftedBase = baseNodes.map((n) => ({ ...n, y: Math.round(n.y + dyBase) }));

  const newLines: typeof lineNodes = [];
  const newValues: typeof valueNodes = [];
  const anchorX = sampleLine ? sampleLine.x : 210;
  const anchorY = sampleLine ? Math.round(sampleLine.y + dyBase) : Math.round(neededH / 2);
  const lineEndX = sampleLine ? (sampleLine.x2 ?? 420) : 420;

  tokens.forEach((tok, idx) => {
    const yPos = startY + idx * stepY;
    const lineY = yPos + Math.round((sampleVal.fontSize || 24) * 0.55);
    if (sampleLine) {
      newLines.push({
        ...sampleLine,
        id: `${sampleLine.id}_dyn_${idx}`,
        x: anchorX,
        y: anchorY,
        x2: lineEndX,
        y2: lineY,
      });
    }
    newValues.push({
      ...sampleVal,
      id: `${sampleVal.id}_dyn_${idx}`,
      y: yPos,
      text: tok,
    });
  });

  return {
    ...diag,
    height: neededH,
    nodes: [...shiftedBase, ...newLines, ...newValues],
  };
}

export default function ProblemSequenceEditor({
  items,
  onChange,
  title = "Problem Figures & Connectors (Drag or use arrows to arrange)",
  onAddShape,
}: ProblemSequenceEditorProps) {
  const [customText, setCustomText] = useState("");
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editingText, setEditingText] = useState("");
  const [diagramModalIdx, setDiagramModalIdx] = useState<number | "new" | null>(null);

  const addSymbol = (sym: string) => {
    const trimmed = sym.trim();
    if (!trimmed) return;
    onChange([...items, { id: uid(), kind: "symbol", text: trimmed }]);
  };

  const updateSymbolText = (idx: number, nextText: string) => {
    const trimmed = nextText.trim();
    if (!trimmed) return;
    onChange(
      items.map((it, i) =>
        i === idx && it.kind === "symbol" ? { ...it, text: trimmed } : it
      )
    );
    setEditingIdx(null);
    setEditingText("");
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
          <button
            type="button"
            onClick={() => setDiagramModalIdx("new")}
            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1 cursor-pointer transition"
            title="Design a graphical arrangement with boxes, lines, arrows, triangles, circles, and text values"
          >
            <Shapes className="w-3.5 h-3.5" />
            <span>+ Visual Diagram Canvas</span>
          </button>
        </div>
      </div>

      {/* Custom Multi-Line Text / Symbol Input */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
        <textarea
          rows={3}
          value={customText}
          onChange={(e) => setCustomText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              addSymbol(customText);
              setCustomText("");
            }
          }}
          onBlur={() => {
            if (customText.trim()) {
              addSymbol(customText);
              setCustomText("");
            }
          }}
          placeholder="Insert custom text or multi-line statement (press Enter for new line, Ctrl+Enter or '+ Add Text' to insert)..."
          className="flex-1 min-h-[76px] px-3 py-2 rounded-xl border border-slate-200 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 resize-y leading-relaxed"
        />
        <button
          type="button"
          onClick={() => {
            addSymbol(customText);
            setCustomText("");
          }}
          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer shrink-0 transition"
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
          {items.map((item, idx) => {
            const isWideBlock =
              item.kind === "diagram" ||
              (item.kind === "symbol" &&
                (item.text.includes("\n") || item.text.length > 20 || editingIdx === idx));
            return (
            <div
              key={item.id}
              draggable={editingIdx !== idx}
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragIdx !== null) {
                  moveItem(dragIdx, idx);
                  setDragIdx(null);
                }
              }}
              className={`group relative flex flex-col gap-1 p-2 rounded-xl border transition ${
                editingIdx === idx ? "" : "cursor-grab active:cursor-grabbing"
              } ${
                isWideBlock ? "w-full items-stretch" : "items-center"
              } ${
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

              {item.kind === "diagram" ? (
                <div className="w-full space-y-2 p-1">
                  <div className="max-w-lg">
                    <DiagramSvgPreview width={item.width} height={item.height} nodes={item.nodes} />
                  </div>
                  <button
                    type="button"
                    onClick={() => setDiagramModalIdx(idx)}
                    className="px-3 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>Edit Diagram on Canvas</span>
                  </button>
                </div>
              ) : item.kind === "image" ? (
                <div className="min-w-[100px] max-w-xs h-28 sm:h-36 flex items-center justify-center p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image_url}
                    alt={item.label || `Fig ${idx + 1}`}
                    className="max-h-full max-w-full object-contain pointer-events-none"
                  />
                </div>
              ) : editingIdx === idx ? (
                <div className="p-1.5 space-y-2 w-full" onMouseDown={(e) => e.stopPropagation()}>
                  <textarea
                    rows={8}
                    value={editingText}
                    onChange={(e) => setEditingText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault();
                        updateSymbolText(idx, editingText);
                      } else if (e.key === "Escape") {
                        setEditingIdx(null);
                      }
                    }}
                    onBlur={() => {
                      if (editingText.trim()) {
                        updateSymbolText(idx, editingText);
                      } else {
                        setEditingIdx(null);
                      }
                    }}
                    className="w-full min-h-[140px] px-3 py-2 text-xs sm:text-sm font-mono font-semibold text-slate-800 bg-white border border-indigo-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-y leading-relaxed"
                    autoFocus
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditingIdx(null)}
                      className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => updateSymbolText(idx, editingText)}
                      className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => {
                    setEditingIdx(idx);
                    setEditingText(item.text);
                  }}
                  title="Click to edit text"
                  className={`min-h-14 flex items-center cursor-text hover:bg-white/70 rounded-lg transition ${
                    item.text === "?"
                      ? "px-2 py-1.5 justify-center text-xl font-black text-amber-600"
                      : item.text.length <= 3 && !item.text.includes("\n")
                      ? "px-2 py-1.5 justify-center text-lg font-black text-slate-800"
                      : "w-full px-4 py-3 justify-start font-mono text-xs sm:text-sm font-semibold text-slate-800 whitespace-pre overflow-x-auto bg-white/60 border border-indigo-100"
                  }`}
                >
                  {item.text}
                </div>
              )}

              <div className={`flex items-center gap-1 pt-0.5 ${isWideBlock ? "justify-end" : ""}`}>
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
          );
          })}
        </div>
      )}

      {diagramModalIdx !== null && (
        <DiagramCanvasModal
          initialData={
            diagramModalIdx !== "new" && items[diagramModalIdx]?.kind === "diagram"
              ? {
                  width: (items[diagramModalIdx] as any).width,
                  height: (items[diagramModalIdx] as any).height,
                  nodes: (items[diagramModalIdx] as any).nodes,
                }
              : null
          }
          onClose={() => setDiagramModalIdx(null)}
          onSave={(data: DiagramData) => {
            if (diagramModalIdx === "new") {
              onChange([
                ...items,
                { id: uid(), kind: "diagram", width: data.width, height: data.height, nodes: data.nodes },
              ]);
            } else {
              onChange(
                items.map((it, i) =>
                  i === diagramModalIdx
                    ? { id: it.id, kind: "diagram", width: data.width, height: data.height, nodes: data.nodes }
                    : it
                )
              );
            }
            setDiagramModalIdx(null);
          }}
        />
      )}
    </div>
  );
}
