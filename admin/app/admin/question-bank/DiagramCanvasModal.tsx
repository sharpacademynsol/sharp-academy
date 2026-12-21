"use client";

import React, { useRef, useState } from "react";
import {
  MousePointer,
  Minus,
  ArrowRight,
  Square,
  Circle,
  Triangle,
  Type,
  Trash2,
  Copy,
  Sparkles,
  Check,
  X,
} from "lucide-react";

export type DiagramNodeType = "line" | "arrow" | "box" | "circle" | "triangle" | "text";

export interface DiagramNode {
  id: string;
  type: DiagramNodeType;
  x: number;
  y: number;
  w: number;
  h: number;
  x2?: number;
  y2?: number;
  text?: string;
  fontSize?: number;
  stroke?: string;
  fill?: string;
  strokeWidth?: number;
  role?: "static" | "value";
}

export interface DiagramData {
  width: number;
  height: number;
  nodes: DiagramNode[];
}

const uid = () => `dn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

export function DiagramSvgPreview({
  width = 640,
  height = 280,
  nodes = [],
  className = "",
}: {
  width?: number;
  height?: number;
  nodes: DiagramNode[];
  className?: string;
}) {
  const markerId = React.useId().replace(/:/g, "");
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={`w-full h-auto bg-white rounded-xl border border-slate-200 ${className}`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <marker
          id={`arrow_${markerId}`}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
        </marker>
      </defs>
      {(nodes || []).map((n) => {
        const stroke = n.stroke || "#475569";
        const sw = n.strokeWidth || 2;
        if (n.type === "line" || n.type === "arrow") {
          return (
            <line
              key={n.id}
              x1={n.x}
              y1={n.y}
              x2={n.x2 ?? n.x + 120}
              y2={n.y2 ?? n.y}
              stroke={stroke}
              strokeWidth={sw}
              strokeLinecap="round"
              markerEnd={n.type === "arrow" ? `url(#arrow_${markerId})` : undefined}
            />
          );
        }
        if (n.type === "box") {
          return (
            <g key={n.id}>
              <rect
                x={n.x}
                y={n.y}
                width={n.w}
                height={n.h}
                rx={12}
                ry={12}
                fill={n.fill || "#f8fafc"}
                stroke={stroke}
                strokeWidth={sw}
              />
              {n.text && (
                <text
                  x={n.x + n.w / 2}
                  y={n.y + n.h / 2}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={n.fontSize || 24}
                  fontWeight="800"
                  fill="#0f172a"
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                >
                  {n.text}
                </text>
              )}
            </g>
          );
        }
        if (n.type === "circle") {
          const cx = n.x + n.w / 2;
          const cy = n.y + n.h / 2;
          return (
            <g key={n.id}>
              <ellipse
                cx={cx}
                cy={cy}
                rx={n.w / 2}
                ry={n.h / 2}
                fill={n.fill || "#f8fafc"}
                stroke={stroke}
                strokeWidth={sw}
              />
              {n.text && (
                <text
                  x={cx}
                  y={cy}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={n.fontSize || 20}
                  fontWeight="800"
                  fill="#0f172a"
                  fontFamily="ui-sans-serif, system-ui, sans-serif"
                >
                  {n.text}
                </text>
              )}
            </g>
          );
        }
        if (n.type === "triangle") {
          const p1 = `${n.x + n.w / 2},${n.y}`;
          const p2 = `${n.x + n.w},${n.y + n.h}`;
          const p3 = `${n.x},${n.y + n.h}`;
          return (
            <g key={n.id}>
              <polygon
                points={`${p1} ${p2} ${p3}`}
                fill={n.fill || "#f8fafc"}
                stroke={stroke}
                strokeWidth={sw}
                strokeLinejoin="round"
              />
              {n.text && (
                <text
                  x={n.x + n.w / 2}
                  y={n.y + n.h * 0.65}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize={n.fontSize || 18}
                  fontWeight="800"
                  fill="#0f172a"
                >
                  {n.text}
                </text>
              )}
            </g>
          );
        }
        return (
          <text
            key={n.id}
            x={n.x}
            y={n.y}
            dominantBaseline="hanging"
            fontSize={n.fontSize || 24}
            fontWeight="800"
            fill={n.stroke || "#0f172a"}
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            {n.text || "TEXT"}
          </text>
        );
      })}
    </svg>
  );
}

export default function DiagramCanvasModal({
  initialData,
  onSave,
  onClose,
}: {
  initialData?: DiagramData | null;
  onSave: (data: DiagramData) => void;
  onClose: () => void;
}) {
  const W = initialData?.width || 640;
  const H = initialData?.height || 280;
  const [nodes, setNodes] = useState<DiagramNode[]>(
    initialData?.nodes && initialData.nodes.length > 0
      ? initialData.nodes
      : []
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [snapGrid, setSnapGrid] = useState(true);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragState = useRef<{
    id: string;
    mode: "move" | "resize" | "p1" | "p2";
    startX: number;
    startY: number;
    orig: DiagramNode;
  } | null>(null);

  const selected = nodes.find((n) => n.id === selectedId) || null;

  const snap = (v: number) => (snapGrid ? Math.round(v / 10) * 10 : Math.round(v));

  const toSvgCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * W,
      y: ((clientY - rect.top) / rect.height) * H,
    };
  };

  const addNode = (type: DiagramNodeType) => {
    const id = uid();
    let node: DiagramNode;
    if (type === "line" || type === "arrow") {
      node = { id, type, x: 180, y: 140, w: 140, h: 0, x2: 360, y2: 140, stroke: "#64748b", strokeWidth: 2.5, role: "static" };
    } else if (type === "box") {
      node = { id, type, x: 40, y: 100, w: 160, h: 70, text: "?", fontSize: 28, stroke: "#475569", fill: "#f1f5f9", strokeWidth: 2.5, role: "static" };
    } else if (type === "circle") {
      node = { id, type, x: 240, y: 90, w: 90, h: 90, text: "?", fontSize: 24, stroke: "#475569", fill: "#f8fafc", strokeWidth: 2.5, role: "static" };
    } else if (type === "triangle") {
      node = { id, type, x: 240, y: 90, w: 100, h: 90, text: "", fontSize: 18, stroke: "#475569", fill: "#f8fafc", strokeWidth: 2.5, role: "static" };
    } else {
      node = { id, type: "text", x: 420, y: 120, w: 120, h: 32, text: "WORD", fontSize: 24, stroke: "#0f172a", role: "value" };
    }
    setNodes((prev) => [...prev, node]);
    setSelectedId(id);
  };

  const applyFanPreset = () => {
    const preset: DiagramNode[] = [
      { id: uid(), type: "box", x: 40, y: 100, w: 170, h: 76, text: "?", fontSize: 30, stroke: "#64748b", fill: "#f1f5f9", strokeWidth: 2.5, role: "static" },
      { id: uid(), type: "line", x: 210, y: 138, w: 0, h: 0, x2: 420, y2: 42, stroke: "#64748b", strokeWidth: 2.5, role: "static" },
      { id: uid(), type: "line", x: 210, y: 138, w: 0, h: 0, x2: 420, y2: 106, stroke: "#64748b", strokeWidth: 2.5, role: "static" },
      { id: uid(), type: "line", x: 210, y: 138, w: 0, h: 0, x2: 420, y2: 170, stroke: "#64748b", strokeWidth: 2.5, role: "static" },
      { id: uid(), type: "line", x: 210, y: 138, w: 0, h: 0, x2: 420, y2: 234, stroke: "#64748b", strokeWidth: 2.5, role: "static" },
      { id: uid(), type: "text", x: 440, y: 28, w: 140, h: 32, text: "CLOSE", fontSize: 24, stroke: "#0f172a", role: "value" },
      { id: uid(), type: "text", x: 440, y: 92, w: 140, h: 32, text: "MISS", fontSize: 24, stroke: "#0f172a", role: "value" },
      { id: uid(), type: "text", x: 440, y: 156, w: 140, h: 32, text: "ABLE", fontSize: 24, stroke: "#0f172a", role: "value" },
      { id: uid(), type: "text", x: 440, y: 220, w: 140, h: 32, text: "COUNT", fontSize: 24, stroke: "#0f172a", role: "value" },
    ];
    setNodes(preset);
    setSelectedId(preset[5].id);
  };

  const updateSelected = (patch: Partial<DiagramNode>) => {
    if (!selectedId) return;
    setNodes((prev) => prev.map((n) => (n.id === selectedId ? { ...n, ...patch } : n)));
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    setNodes((prev) => prev.filter((n) => n.id !== selectedId));
    setSelectedId(null);
  };

  const duplicateSelected = () => {
    if (!selected) return;
    const copy: DiagramNode = {
      ...selected,
      id: uid(),
      x: selected.x + 20,
      y: selected.y + 20,
      x2: selected.x2 !== undefined ? selected.x2 + 20 : undefined,
      y2: selected.y2 !== undefined ? selected.y2 + 20 : undefined,
    };
    setNodes((prev) => [...prev, copy]);
    setSelectedId(copy.id);
  };

  const onPointerDownNode = (e: React.PointerEvent, node: DiagramNode, mode: "move" | "resize" | "p1" | "p2") => {
    e.stopPropagation();
    setSelectedId(node.id);
    const pt = toSvgCoords(e.clientX, e.clientY);
    dragState.current = { id: node.id, mode, startX: pt.x, startY: pt.y, orig: { ...node } };
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const st = dragState.current;
    if (!st) return;
    const pt = toSvgCoords(e.clientX, e.clientY);
    const dx = pt.x - st.startX;
    const dy = pt.y - st.startY;
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== st.id) return n;
        if (st.mode === "move") {
          const nx = snap(st.orig.x + dx);
          const ny = snap(st.orig.y + dy);
          if (n.type === "line" || n.type === "arrow") {
            const ddx = nx - st.orig.x;
            const ddy = ny - st.orig.y;
            return { ...n, x: nx, y: ny, x2: (st.orig.x2 ?? st.orig.x + 120) + ddx, y2: (st.orig.y2 ?? st.orig.y) + ddy };
          }
          return { ...n, x: nx, y: ny };
        }
        if (st.mode === "p1") {
          return { ...n, x: snap(st.orig.x + dx), y: snap(st.orig.y + dy) };
        }
        if (st.mode === "p2") {
          return { ...n, x2: snap((st.orig.x2 ?? st.orig.x + 120) + dx), y2: snap((st.orig.y2 ?? st.orig.y) + dy) };
        }
        if (st.mode === "resize") {
          return { ...n, w: Math.max(20, snap(st.orig.w + dx)), h: Math.max(20, snap(st.orig.h + dy)) };
        }
        return n;
      })
    );
  };

  const onPointerUp = () => {
    dragState.current = null;
  };

  return (
    <div className="fixed inset-0 z-[70] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white w-full max-w-5xl max-h-[94vh] rounded-3xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="px-6 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
              Visual Diagram Designer
            </span>
            <h3 className="text-base font-extrabold text-slate-900 mt-0.5">
              Design Graphical Arrangement (Boxes, Lines, Arrows, Shapes &amp; Question Values)
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={applyFanPreset}
              className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Preset: [?] → 4 Words Fan</span>
            </button>
            <button type="button" onClick={onClose} className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 cursor-pointer">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Shape Toolbar */}
        <div className="px-6 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold text-slate-400 uppercase mr-1">Insert Object:</span>
            <button type="button" onClick={() => addNode("box")} className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 font-bold flex items-center gap-1 cursor-pointer">
              <Square className="w-3.5 h-3.5" /> Box
            </button>
            <button type="button" onClick={() => addNode("line")} className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 font-bold flex items-center gap-1 cursor-pointer">
              <Minus className="w-3.5 h-3.5" /> Line
            </button>
            <button type="button" onClick={() => addNode("arrow")} className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 font-bold flex items-center gap-1 cursor-pointer">
              <ArrowRight className="w-3.5 h-3.5" /> Arrow
            </button>
            <button type="button" onClick={() => addNode("circle")} className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 font-bold flex items-center gap-1 cursor-pointer">
              <Circle className="w-3.5 h-3.5" /> Circle
            </button>
            <button type="button" onClick={() => addNode("triangle")} className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 font-bold flex items-center gap-1 cursor-pointer">
              <Triangle className="w-3.5 h-3.5" /> Triangle
            </button>
            <button type="button" onClick={() => addNode("text")} className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold flex items-center gap-1 cursor-pointer">
              <Type className="w-3.5 h-3.5" /> Text / Value
            </button>
          </div>
          <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 cursor-pointer">
            <input type="checkbox" checked={snapGrid} onChange={(e) => setSnapGrid(e.target.checked)} className="accent-blue-600" />
            <span>Snap to Grid</span>
          </label>
        </div>

        {/* Canvas + Inspector */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 bg-slate-100 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-3 shadow-xs">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${W} ${H}`}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onClick={() => setSelectedId(null)}
              className="w-full h-auto rounded-xl border border-slate-200 select-none touch-none"
              style={{
                backgroundImage: "radial-gradient(#cbd5e1 1px, transparent 1px)",
                backgroundSize: "16px 16px",
              }}
            >
              <defs>
                <marker id="canvas_arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
                </marker>
              </defs>

              {nodes.map((n) => {
                const isSel = n.id === selectedId;
                const stroke = n.stroke || "#475569";
                const sw = n.strokeWidth || 2;
                if (n.type === "line" || n.type === "arrow") {
                  const x2 = n.x2 ?? n.x + 120;
                  const y2 = n.y2 ?? n.y;
                  return (
                    <g key={n.id} onClick={(e) => e.stopPropagation()}>
                      <line
                        x1={n.x}
                        y1={n.y}
                        x2={x2}
                        y2={y2}
                        stroke="transparent"
                        strokeWidth={14}
                        className="cursor-move"
                        onPointerDown={(e) => onPointerDownNode(e, n, "move")}
                      />
                      <line
                        x1={n.x}
                        y1={n.y}
                        x2={x2}
                        y2={y2}
                        stroke={isSel ? "#2563eb" : stroke}
                        strokeWidth={sw}
                        strokeLinecap="round"
                        markerEnd={n.type === "arrow" ? "url(#canvas_arrow)" : undefined}
                        className="pointer-events-none"
                      />
                      {isSel && (
                        <>
                          <circle cx={n.x} cy={n.y} r={6} fill="#2563eb" stroke="#fff" strokeWidth={2} className="cursor-crosshair" onPointerDown={(e) => onPointerDownNode(e, n, "p1")} />
                          <circle cx={x2} cy={y2} r={6} fill="#2563eb" stroke="#fff" strokeWidth={2} className="cursor-crosshair" onPointerDown={(e) => onPointerDownNode(e, n, "p2")} />
                        </>
                      )}
                    </g>
                  );
                }

                if (n.type === "box" || n.type === "circle" || n.type === "triangle") {
                  return (
                    <g key={n.id} onClick={(e) => e.stopPropagation()} className="cursor-move" onPointerDown={(e) => onPointerDownNode(e, n, "move")}>
                      {n.type === "box" && (
                        <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={12} ry={12} fill={n.fill || "#f8fafc"} stroke={isSel ? "#2563eb" : stroke} strokeWidth={sw} />
                      )}
                      {n.type === "circle" && (
                        <ellipse cx={n.x + n.w / 2} cy={n.y + n.h / 2} rx={n.w / 2} ry={n.h / 2} fill={n.fill || "#f8fafc"} stroke={isSel ? "#2563eb" : stroke} strokeWidth={sw} />
                      )}
                      {n.type === "triangle" && (
                        <polygon points={`${n.x + n.w / 2},${n.y} ${n.x + n.w},${n.y + n.h} ${n.x},${n.y + n.h}`} fill={n.fill || "#f8fafc"} stroke={isSel ? "#2563eb" : stroke} strokeWidth={sw} />
                      )}
                      {n.text && (
                        <text
                          x={n.x + n.w / 2}
                          y={n.type === "triangle" ? n.y + n.h * 0.65 : n.y + n.h / 2}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={n.fontSize || 24}
                          fontWeight="800"
                          fill="#0f172a"
                          className="pointer-events-none"
                        >
                          {n.text}
                        </text>
                      )}
                      {isSel && (
                        <rect
                          x={n.x + n.w - 6}
                          y={n.y + n.h - 6}
                          width={12}
                          height={12}
                          rx={3}
                          fill="#2563eb"
                          stroke="#fff"
                          strokeWidth={2}
                          className="cursor-nwse-resize"
                          onPointerDown={(e) => onPointerDownNode(e, n, "resize")}
                        />
                      )}
                    </g>
                  );
                }

                return (
                  <g key={n.id} onClick={(e) => e.stopPropagation()} className="cursor-move" onPointerDown={(e) => onPointerDownNode(e, n, "move")}>
                    {isSel && (
                      <rect x={n.x - 6} y={n.y - 4} width={Math.max(70, (n.text?.length || 4) * ((n.fontSize || 24) * 0.65))} height={(n.fontSize || 24) + 8} rx={6} fill="#dbeafe" fillOpacity={0.5} stroke="#2563eb" strokeDasharray="3 3" />
                    )}
                    <text
                      x={n.x}
                      y={n.y}
                      dominantBaseline="hanging"
                      fontSize={n.fontSize || 24}
                      fontWeight="800"
                      fill={n.stroke || "#0f172a"}
                    >
                      {n.text || "TEXT"}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="text-[11px] text-slate-400 mt-2 flex items-center justify-between">
              <span>Tip: Drag objects to move. Drag blue corner/endpoint handles to resize.</span>
              <span>{nodes.length} object(s)</span>
            </div>
          </div>

          {/* Right: Properties Inspector */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-4 space-y-3 text-xs">
            <div className="font-extrabold text-slate-800 uppercase text-[11px] border-b border-slate-100 pb-2">
              Object Properties
            </div>
            {selected ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-mono font-bold uppercase text-[10px]">
                    {selected.type}
                  </span>
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={duplicateSelected} className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-700 cursor-pointer" title="Duplicate">
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" onClick={deleteSelected} className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer" title="Delete">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {selected.type !== "line" && selected.type !== "arrow" && (
                  <>
                    <div>
                      <label className="block font-bold text-slate-600 text-[10px] uppercase mb-1">Text / Value</label>
                      <input
                        type="text"
                        value={selected.text || ""}
                        onChange={(e) => updateSelected({ text: e.target.value })}
                        placeholder="e.g. ? or CLOSE"
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 font-bold"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-slate-600 text-[10px] uppercase mb-1">Font Size</label>
                      <input
                        type="number"
                        min={10}
                        max={64}
                        value={selected.fontSize || 24}
                        onChange={(e) => updateSelected({ fontSize: Number(e.target.value) })}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 font-mono"
                      />
                    </div>
                  </>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-600 text-[10px] uppercase mb-1">Color</label>
                    <input
                      type="color"
                      value={selected.stroke || "#475569"}
                      onChange={(e) => updateSelected({ stroke: e.target.value })}
                      className="w-full h-8 rounded border border-slate-200 cursor-pointer"
                    />
                  </div>
                  {(selected.type === "box" || selected.type === "circle" || selected.type === "triangle") && (
                    <div>
                      <label className="block font-bold text-slate-600 text-[10px] uppercase mb-1">Fill</label>
                      <input
                        type="color"
                        value={selected.fill || "#f8fafc"}
                        onChange={(e) => updateSelected({ fill: e.target.value })}
                        className="w-full h-8 rounded border border-slate-200 cursor-pointer"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block font-bold text-slate-600 text-[10px] uppercase mb-1">Data Role</label>
                  <select
                    value={selected.role || "static"}
                    onChange={(e) => updateSelected({ role: e.target.value as "static" | "value" })}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                  >
                    <option value="static">Static Layout (Box / Arrow / Line)</option>
                    <option value="value">Question Value (Linked Data)</option>
                  </select>
                </div>
              </div>
            ) : (
              <div className="py-10 text-center text-slate-400 space-y-2">
                <MousePointer className="w-6 h-6 mx-auto opacity-50" />
                <p>Click an object on the canvas to edit its text, color, or role, or use the toolbar above to insert shapes.</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSave({ width: W, height: H, nodes })}
            className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Check className="w-4 h-4" />
            <span>Save Diagram to Question</span>
          </button>
        </div>
      </div>
    </div>
  );
}
