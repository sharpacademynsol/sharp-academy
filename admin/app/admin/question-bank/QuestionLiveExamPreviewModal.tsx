"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Eye,
  Sparkles,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ArrowLeft,
  Flag,
  Monitor,
  Check,
  RotateCcw,
  BookOpen,
  Award,
  HelpCircle,
  Info,
  ZoomIn
} from "lucide-react";
import { formatMarkdownPreview } from "@/lib/renderMath";
import { QuestionDirectionGroup } from "@/lib/dynamicSubtypes";
import { ProblemSequenceItem, applyGroupSequencePattern, applyDiagramTemplateWithValues } from "./ProblemSequenceEditor";
import { DiagramSvgPreview } from "./DiagramCanvasModal";
import FigureLightboxModal from "./FigureLightboxModal";
import AutoTrimImg from "./AutoTrimImg";

export interface QuestionLiveExamPreviewModalProps {
  question: any;
  courses?: Array<{ id: number | string; title: string }>;
  directionGroups?: QuestionDirectionGroup[];
  onClose: () => void;
}

function ExamCountdownBadge() {
  const [timerSeconds, setTimerSeconds] = useState<number>(44 * 60 + 25);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimerSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const m = Math.floor(timerSeconds / 60);
  const s = timerSeconds % 60;
  const formatted = `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800/80 border border-slate-700 font-mono text-xs font-bold text-amber-300 shadow-inner">
      <Clock className="w-3.5 h-3.5 text-amber-400" />
      <span>Time Left: {formatted}</span>
    </div>
  );
}

export function QuestionLiveExamPreviewModal({
  question,
  courses = [],
  directionGroups = [],
  onClose
}: QuestionLiveExamPreviewModalProps) {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showSolutionKey, setShowSolutionKey] = useState<boolean>(true);
  const [isFlagged, setIsFlagged] = useState<boolean>(false);
  const [lightboxFigure, setLightboxFigure] = useState<{ url: string; title: string; subtitle?: string } | null>(null);
  const [showUrduStatement, setShowUrduStatement] = useState<boolean>(true);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/settings/live-urdu")
      .then((r) => r.json())
      .then((d: any) => {
        if (active && typeof d?.showUrdu === "boolean") {
          setShowUrduStatement(d.showUrdu);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleToggleUrduStatement = async () => {
    const next = !showUrduStatement;
    setShowUrduStatement(next);
    try {
      await fetch("/api/admin/settings/live-urdu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ showUrdu: next }),
      });
    } catch {}
  };

  // Parse options_json safely
  let optData: any = {};
  try {
    optData =
      typeof question?.options_json === "string"
        ? JSON.parse(question.options_json)
        : question?.options_json || {};
  } catch {
    optData = {};
  }

  const qType = question?.question_type || "multiple_choice";
  const subType = String(optData?.sub_type || "").toLowerCase();
  const problemImages: string[] = Array.isArray(optData?.problem_images)
    ? optData.problem_images
    : Array.isArray(optData?.problems)
    ? optData.problems
    : [];
  const optionsList: any[] = Array.isArray(optData?.options)
    ? optData.options
    : [];

  const correctAnswer = String(question?.correct_answer || "");

  // Match course title
  const courseName =
    courses.find((c) => String(c.id) === String(question?.course_id))?.title ||
    `Course #${question?.course_id || 1}`;

  // Keyboard shortcut: Escape to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  // Determine non-verbal layout (mutually exclusive: Analogy / Matrix take priority over Sequence)
  const isAnalogy = subType === "analogy" || subType.includes("analogy");
  const isMatrix = subType === "matrix" || subType.includes("matrix");
  const isSequence =
    !isAnalogy &&
    !isMatrix &&
    (subType === "series" ||
      subType === "completion_of_series" ||
      subType.includes("series") ||
      subType.includes("completion") ||
      optData?.target_slot !== undefined ||
      optData?.target_placeholder !== undefined);

  const targetSlot =
    typeof optData?.target_slot === "number" && optData.target_slot >= 0
      ? optData.target_slot
      : problemImages.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/80">
      <div className="relative w-full max-w-5xl max-h-[94vh] flex flex-col bg-slate-50 rounded-3xl shadow-2xl border border-slate-300 overflow-hidden">
        
        {/* ========================================================= */}
        {/* 1. AUTHENTIC CBT EXAM SCREEN HEADER                       */}
        {/* ========================================================= */}
        <header className="px-5 py-3.5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-md border-b border-indigo-900/40">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600/90 border border-indigo-400/30 flex items-center justify-center shadow-inner text-white">
              <Monitor className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black tracking-wider uppercase bg-indigo-500/30 text-indigo-200 px-2 py-0.5 rounded border border-indigo-400/30">
                  CBT Candidate Screen
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  Live Exam Simulation
                </span>
              </div>
              <h2 className="text-sm font-extrabold text-white truncate max-w-md">
                {courseName}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {/* Exam Countdown Timer (isolated so 1s ticks don't re-render modal body) */}
            <ExamCountdownBadge />

            {/* Marks Badge */}
            <div className="px-2.5 py-1 rounded-xl bg-indigo-900/60 border border-indigo-700/60 text-xs font-bold text-indigo-200">
              +{question?.marks || 1} Marks (Neg: 0)
            </div>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl bg-slate-800/90 hover:bg-rose-600 text-slate-300 hover:text-white transition cursor-pointer"
              title="Close Live Exam Preview (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* ========================================================= */}
        {/* 2. ADMIN INSPECTION CONTROLS & MODE TOGGLE                */}
        {/* ========================================================= */}
        <div className="px-5 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-black uppercase text-slate-400">Preview Mode:</span>
            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setShowSolutionKey(false)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                  !showSolutionKey
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                Candidate Exam View (Unanswered)
              </button>
              <button
                type="button"
                onClick={() => setShowSolutionKey(true)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                  showSolutionKey
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Solution & Answer Key View</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleToggleUrduStatement}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                showUrduStatement
                  ? "bg-teal-50 text-teal-800 border-teal-300 shadow-2xs"
                  : "bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200/70"
              }`}
              title="Admin setting: Show or hide Urdu question statement in live test view"
            >
              <span>Urdu Statement:</span>
              <span className={`px-1.5 py-0.2 rounded text-[10px] font-black uppercase ${showUrduStatement ? "bg-teal-600 text-white" : "bg-slate-300 text-slate-700"}`}>
                {showUrduStatement ? "ON" : "OFF"}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
            <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-slate-700 font-bold border border-slate-200">
              #QB-{question?.id}
            </span>
            <span>•</span>
            <span className="capitalize font-bold text-slate-700">
              {qType.replace("_", " ")}
            </span>
            {subType && (
              <>
                <span>•</span>
                <span className="text-orange-700 bg-orange-50 px-2 py-0.5 rounded border border-orange-200 font-bold">
                  {subType.replace(/_/g, " ")}
                </span>
              </>
            )}
          </div>
        </div>

        {/* ========================================================= */}
        {/* 3. MAIN CANDIDATE EXAM BODY AREA                          */}
        {/* ========================================================= */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-5 sm:p-7 space-y-6">
          
          {/* Question Statement Card */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                Question Statement
              </span>
              <span className="text-[11px] font-bold text-slate-400">
                Difficulty: <span className="capitalize text-slate-700">{question?.difficulty || "Medium"}</span>
              </span>
            </div>

            {showUrduStatement && question?.question_text_ur ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <div
                  className="text-base sm:text-lg font-bold text-slate-900 leading-relaxed font-sans"
                  dangerouslySetInnerHTML={{
                    __html: formatMarkdownPreview(question?.question_text || "")
                  }}
                />
                <div
                  dir={/[\u0600-\u06FF]/.test(question.question_text_ur) ? "rtl" : "ltr"}
                  className="font-urdu text-2xl sm:text-3xl text-slate-900 leading-relaxed bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200/80"
                  dangerouslySetInnerHTML={{
                    __html: formatMarkdownPreview(question.question_text_ur)
                  }}
                />
              </div>
            ) : (
              <div
                className="text-base sm:text-lg font-bold text-slate-900 leading-relaxed font-sans"
                dangerouslySetInnerHTML={{
                  __html: formatMarkdownPreview(question?.question_text || "")
                }}
              />
            )}
          </div>

          {/* ======================================================= */}
          {/* VERBAL REASONING: GROUP DIAGRAM TEMPLATE (IF CONFIGURED) */}
          {/* ======================================================= */}
          {qType === "verbal_reasoning" && (() => {
            let verbalDiag: any = null;
            if (Array.isArray(optData?.problem_sequence)) {
              verbalDiag = optData.problem_sequence.find((i: any) => i.kind === "diagram") || null;
            }
            if (!verbalDiag && optData?.group_code) {
              const grp = directionGroups.find((g) => g.code === optData.group_code);
              if (grp?.example_json) {
                try {
                  const grpEx = JSON.parse(grp.example_json);
                  verbalDiag = applyDiagramTemplateWithValues(grpEx?.problem_sequence, question?.question_text);
                } catch {}
              }
            }
            if (!verbalDiag && !problemImages.length) return null;
            return (
              <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
                {verbalDiag && (
                  <div className="flex justify-center">
                    <div className="w-full max-w-xl">
                      <DiagramSvgPreview width={verbalDiag.width} height={verbalDiag.height} nodes={verbalDiag.nodes} />
                    </div>
                  </div>
                )}
                {problemImages.length > 0 && (
                  <div className="flex flex-wrap items-center justify-center gap-4">
                    {problemImages.map((imgUrl, idx) => (
                      <div
                        key={`${imgUrl}-${idx}`}
                        onClick={() => setLightboxFigure({ url: imgUrl, title: `Diagram Figure ${idx + 1}`, subtitle: `#QB-${question?.id || ""}` })}
                        className="relative group w-full max-w-3xl bg-slate-50/70 rounded-2xl border-2 border-slate-200 hover:border-indigo-400 flex items-center justify-center p-3 shadow-xs cursor-zoom-in transition"
                        title="Click to view enlarged figure"
                      >
                        <img
                          src={imgUrl}
                          alt={`Diagram Figure ${idx + 1}`}
                          className="max-h-96 w-auto object-contain rounded-xl"
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLightboxFigure({ url: imgUrl, title: `Diagram Figure ${idx + 1}`, subtitle: `#QB-${question?.id || ""}` });
                          }}
                          className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-slate-900/80 hover:bg-slate-900 text-white text-xs font-bold flex items-center gap-1 shadow-xs transition cursor-pointer"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                          <span>View</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* ======================================================= */}
          {/* NON-VERBAL REASONING: PROBLEM FIGURES & STIMULUS STRIP  */}
          {/* ======================================================= */}
          {qType === "non_verbal" && (
            <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
              
              {/* Case 0: Custom Problem Sequence & Connectors (from question or assigned Direction Group) */}
              {(() => {
                let effectiveSeq: ProblemSequenceItem[] | null = null;
                if (
                  Array.isArray(optData?.problem_sequence) &&
                  optData.problem_sequence.some((i: any) => i.kind === "symbol" || i.kind === "diagram")
                ) {
                  effectiveSeq = optData.problem_sequence;
                } else if (optData?.group_code && problemImages.length > 0) {
                  const grp = directionGroups.find((g) => g.code === optData.group_code);
                  if (grp?.example_json) {
                    try {
                      const grpEx = JSON.parse(grp.example_json);
                      effectiveSeq = applyGroupSequencePattern(grpEx?.problem_sequence, problemImages);
                    } catch {}
                  }
                }
                return effectiveSeq ? (
                  <div className="flex flex-wrap items-center justify-center gap-3 py-2">
                    {effectiveSeq.map((item: any, sIdx: number) =>
                      item.kind === "diagram" ? (
                        <div key={item.id || sIdx} className="w-full max-w-xl my-1">
                          <DiagramSvgPreview width={item.width} height={item.height} nodes={item.nodes} />
                        </div>
                      ) : item.kind === "image" ? (
                        <div
                          key={item.id || sIdx}
                          onClick={() => setLightboxFigure({ url: item.image_url, title: item.label || `Problem Figure ${sIdx + 1}`, subtitle: `#QB-${question?.id || ""}` })}
                          className="relative group w-28 h-28 sm:w-32 sm:h-32 bg-white rounded-2xl border-2 border-slate-200 hover:border-indigo-400 flex items-center justify-center p-2 shadow-xs cursor-zoom-in transition"
                          title="Click to view enlarged figure"
                        >
                          <AutoTrimImg src={item.image_url} alt={item.label || `Figure ${sIdx + 1}`} className="w-full h-full object-contain" />
                          <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-lg bg-slate-900/75 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-xs">
                            <ZoomIn className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      ) : (
                        <span
                          key={item.id || sIdx}
                          className={
                            item.text === "?"
                              ? "w-28 h-28 sm:w-32 sm:h-32 bg-amber-50 rounded-2xl border-2 border-dashed border-amber-500 flex items-center justify-center text-3xl font-black text-amber-700"
                              : "px-2 text-2xl font-black text-indigo-700 select-none"
                          }
                        >
                          {item.text}
                        </span>
                      )
                    )}
                  </div>
                ) : (
                  <>
              {/* Case A: Sequence / Series */}
              {isSequence && problemImages.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-orange-500" />
                      <span>Problem Sequence (Follow left to right progression):</span>
                    </span>
                    <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                      Target Box at Slot {targetSlot + 1}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 sm:gap-4 overflow-x-auto pb-2 pt-1">
                    {Array.from({ length: problemImages.length + 1 }).map((_, sIdx) => {
                      const isTarget = sIdx === targetSlot;
                      const img = sIdx < problemImages.length ? problemImages[sIdx] : null;

                      return (
                        <React.Fragment key={sIdx}>
                          {isTarget && (
                            <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
                              <div className="flex flex-col items-center">
                                <span className="text-[11px] font-black text-amber-600 mb-1">
                                  Target (?)
                                </span>
                                <div className="w-28 h-28 sm:w-32 sm:h-32 bg-amber-50 rounded-2xl border-2 border-dashed border-amber-500 flex flex-col items-center justify-center text-amber-700 shadow-md animate-pulse">
                                  {optData.target_image_url ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={optData.target_image_url}
                                      alt="Target (?)"
                                      className="max-w-full max-h-full object-contain p-2"
                                    />
                                  ) : (
                                    <>
                                      <span className="text-3xl font-black">?</span>
                                      <span className="text-[9px] font-bold text-amber-800 uppercase tracking-wider">
                                        Next Shape
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                              {sIdx < problemImages.length && (
                                <span className="text-amber-500 font-extrabold text-2xl select-none">
                                  ➔
                                </span>
                              )}
                            </div>
                          )}

                          {img && (
                            <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
                              <div className="flex flex-col items-center">
                                <span className="text-[11px] font-bold text-slate-500 mb-1">
                                  Figure {sIdx + 1}
                                </span>
                                <div
                                  onClick={() => setLightboxFigure({ url: img, title: `Problem Figure ${sIdx + 1}`, subtitle: `#QB-${question?.id || ""}` })}
                                  className="relative group w-28 h-28 sm:w-32 sm:h-32 bg-white rounded-2xl border-2 border-slate-200 hover:border-indigo-400 flex items-center justify-center p-2 shadow-xs hover:shadow-md transition cursor-zoom-in"
                                  title="Click to view enlarged figure"
                                >
                                  <AutoTrimImg
                                    src={img}
                                    alt={`Figure ${sIdx + 1}`}
                                    className="w-full h-full object-contain"
                                  />
                                  <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-lg bg-slate-900/75 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-xs">
                                    <ZoomIn className="w-3.5 h-3.5" />
                                  </span>
                                </div>
                              </div>
                              {(sIdx < problemImages.length - 1 || targetSlot > sIdx) && (
                                <span className="text-slate-300 font-extrabold text-2xl select-none">
                                  ➔
                                </span>
                              )}
                            </div>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Case B: Analogy */}
              {isAnalogy && (
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-900 block mb-3">
                    Geometrical Analogy: (Figure A is to Figure B as Figure C is to [?])
                  </span>
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-4 py-2">
                    {/* Given Pair */}
                    <div className="p-4 rounded-2xl border border-indigo-200 bg-indigo-50/40 shadow-xs flex items-center gap-3">
                      <div className="flex flex-col items-center">
                        <span className="text-[10px] font-bold text-slate-500 mb-1">Fig A</span>
                        <div className="w-20 h-20 bg-white rounded-xl border border-slate-200 p-2 flex items-center justify-center">
                          {problemImages[0] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={problemImages[0]} alt="Fig A" className="max-h-full max-w-full object-contain" />
                          ) : (
                            <span className="text-xs text-slate-400">A</span>
                          )}
                        </div>
                      </div>
                      <span className="text-2xl font-black text-indigo-600">:</span>
                      <div className="flex flex-col items-center">
                        <span className="text-[10px] font-bold text-slate-500 mb-1">Fig B</span>
                        <div className="w-20 h-20 bg-white rounded-xl border border-slate-200 p-2 flex items-center justify-center">
                          {problemImages[1] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={problemImages[1]} alt="Fig B" className="max-h-full max-w-full object-contain" />
                          ) : (
                            <span className="text-xs text-slate-400">B</span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white font-black text-sm shadow-xs">
                      :: AS ::
                    </div>

                    {/* Target Pair */}
                    <div className="p-4 rounded-2xl border border-amber-200 bg-amber-50/40 shadow-xs flex items-center gap-3">
                      <div className="flex flex-col items-center">
                        <span className="text-[10px] font-bold text-slate-500 mb-1">Fig C</span>
                        <div className="w-20 h-20 bg-white rounded-xl border border-slate-200 p-2 flex items-center justify-center">
                          {problemImages[2] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={problemImages[2]} alt="Fig C" className="max-h-full max-w-full object-contain" />
                          ) : (
                            <span className="text-xs text-slate-400">C</span>
                          )}
                        </div>
                      </div>
                      <span className="text-2xl font-black text-amber-600">:</span>
                      <div className="flex flex-col items-center">
                        <span className="text-[10px] font-bold text-amber-800 mb-1">Fig D (?)</span>
                        <div className="w-20 h-20 bg-amber-100 rounded-xl border-2 border-dashed border-amber-500 p-2 flex flex-col items-center justify-center text-amber-700 animate-pulse">
                          <span className="text-2xl font-black">?</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Case C: Matrix Grid */}
              {isMatrix && (
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-teal-900 block mb-3 text-center">
                    Pattern Matrix ({optData.matrix_grid === "3x3" ? "3 × 3 Grid" : "2 × 2 Grid"}):
                  </span>
                  {(() => {
                    const is3x3 = optData.matrix_grid === "3x3";
                    const totalCells = is3x3 ? 9 : 4;
                    return (
                      <div className={`grid ${is3x3 ? "grid-cols-3 max-w-xs" : "grid-cols-2 max-w-[240px]"} gap-2.5 p-3.5 bg-slate-100 rounded-2xl border border-slate-200 mx-auto`}>
                        {Array.from({ length: totalCells }).map((_, cIdx) => {
                          const isMissing = cIdx === totalCells - 1;
                          const cellImg = problemImages[cIdx];
                          return isMissing ? (
                            <div key={cIdx} className="w-20 h-20 rounded-xl border-2 border-dashed border-amber-500 bg-amber-50 flex flex-col items-center justify-center text-amber-700 animate-pulse">
                              <span className="text-2xl font-black">?</span>
                              <span className="text-[8px] font-bold">Missing</span>
                            </div>
                          ) : (
                            <div key={cIdx} className="w-20 h-20 rounded-xl border border-slate-200 p-1.5 flex items-center justify-center bg-white shadow-2xs">
                              {cellImg ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={cellImg} alt={`Cell ${cIdx + 1}`} className="max-w-full max-h-full object-contain" />
                              ) : (
                                <span className="text-xs text-slate-300">Cell {cIdx + 1}</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              )}
                  </>
                );
              })()}

              {/* Case D: General Non-Verbal Stimulus Figures (e.g. Paper Folding, Lateral Inversion, Pattern Completion) */}
              {!isSequence && !isAnalogy && !isMatrix && problemImages.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                      Problem / Stimulus Figures:
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Click figure to inspect in enhanced view
                    </span>
                  </div>
                  {problemImages.length === 1 ? (
                    <div
                      onClick={() => setLightboxFigure({ url: problemImages[0], title: "Problem / Stimulus Figure", subtitle: `#QB-${question?.id || ""}` })}
                      className="relative group w-full bg-slate-50/70 rounded-2xl border-2 border-slate-200 hover:border-indigo-400 p-4 flex items-center justify-center shadow-xs cursor-zoom-in transition"
                      title="Click to view enlarged figure"
                    >
                      <AutoTrimImg
                        src={problemImages[0]}
                        alt="Problem Figure 1"
                        className="w-full h-60 sm:h-72 object-contain"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setLightboxFigure({ url: problemImages[0], title: "Problem / Stimulus Figure", subtitle: `#QB-${question?.id || ""}` });
                        }}
                        className="absolute top-3 right-3 px-2.5 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-900 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 overflow-x-auto pb-2">
                      {problemImages.map((img, idx) => (
                        <div key={idx} className="flex flex-col items-center shrink-0">
                          <span className="text-[10px] font-bold text-slate-500 mb-1">Figure {idx + 1}</span>
                          <div
                            onClick={() => setLightboxFigure({ url: img, title: `Problem Figure ${idx + 1}`, subtitle: `#QB-${question?.id || ""}` })}
                            className="relative group w-28 h-28 sm:w-36 sm:h-36 bg-white rounded-2xl border-2 border-slate-200 hover:border-indigo-400 p-2 flex items-center justify-center shadow-xs cursor-zoom-in transition"
                            title="Click to view enlarged figure"
                          >
                            <AutoTrimImg src={img} alt={`Figure ${idx + 1}`} className="w-full h-full object-contain" />
                            <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-lg bg-slate-900/75 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-xs">
                              <ZoomIn className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Case E: Fallback single diagram in q.image_url */}
              {problemImages.length === 0 && question?.image_url && (
                <div
                  onClick={() => setLightboxFigure({ url: question.image_url, title: "Problem Diagram", subtitle: `#QB-${question?.id || ""}` })}
                  className="relative group flex justify-center p-4 bg-slate-50 rounded-2xl border-2 border-slate-200 hover:border-indigo-400 cursor-zoom-in transition"
                >
                  <AutoTrimImg src={question.image_url} alt="Problem Diagram" className="w-full h-60 sm:h-72 object-contain" />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setLightboxFigure({ url: question.image_url, title: "Problem Diagram", subtitle: `#QB-${question?.id || ""}` });
                    }}
                    className="absolute top-3 right-3 px-2.5 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-900 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                    <span>View</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ======================================================= */}
          {/* CANDIDATE CHOICES / ANSWER OPTIONS GRID                 */}
          {/* ======================================================= */}
          <div className="p-5 sm:p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                Candidate Choices (Select the correct option):
              </span>
              <span className="text-[11px] text-slate-400">
                Click option card to test selection
              </span>
            </div>

            {/* Non-Verbal Image Choices */}
            {optionsList.length > 0 && optionsList[0]?.image_url ? (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-1">
                {optionsList.map((opt: any) => {
                  const optId = String(opt.id || opt.label);
                  const isSelected = selectedOption === optId;
                  const isCorrectAnswerKey =
                    String(opt.id) === correctAnswer ||
                    String(opt.label).toUpperCase() === correctAnswer.toUpperCase();

                  let cardBorderClass = "border-slate-200 bg-white hover:border-indigo-300 hover:shadow-xs";
                  if (isSelected) {
                    cardBorderClass = "border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-500/20";
                  }
                  if (showSolutionKey && isCorrectAnswerKey) {
                    cardBorderClass = "border-emerald-500 bg-emerald-50/80 ring-3 ring-emerald-500/30";
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedOption(optId)}
                      className={`relative p-3 rounded-2xl border-2 flex flex-col items-center text-center transition cursor-pointer ${cardBorderClass}`}
                    >
                      {/* Solution Key Checkmark Badge */}
                      {showSolutionKey && isCorrectAnswerKey && (
                        <div className="absolute -top-2.5 right-2 px-2 py-0.5 rounded-full bg-emerald-600 text-white font-black text-[9px] shadow-sm flex items-center gap-1 z-10">
                          <Check className="w-3 h-3" />
                          <span>Correct</span>
                        </div>
                      )}

                      {/* Option Label Header (A, B, C, D, E) + Enhanced View Button */}
                      <div className="flex items-center justify-between w-full mb-2">
                        <span
                          className={`w-7 h-7 rounded-full text-xs font-black flex items-center justify-center shadow-2xs transition ${
                            showSolutionKey && isCorrectAnswerKey
                              ? "bg-emerald-600 text-white"
                              : isSelected
                              ? "bg-indigo-600 text-white"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {opt.label || opt.id}
                        </span>
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => {
                            e.stopPropagation();
                            setLightboxFigure({
                              url: opt.image_url,
                              title: `Option ${opt.label || opt.id}`,
                              subtitle: `#QB-${question?.id || ""} Candidate Choice`,
                            });
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              e.stopPropagation();
                              setLightboxFigure({
                                url: opt.image_url,
                                title: `Option ${opt.label || opt.id}`,
                                subtitle: `#QB-${question?.id || ""} Candidate Choice`,
                              });
                            }
                          }}
                          className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-indigo-100 text-slate-600 hover:text-indigo-700 text-[10px] font-bold flex items-center gap-1 transition cursor-pointer"
                          title={`View Option ${opt.label || opt.id} enlarged`}
                        >
                          <ZoomIn className="w-3 h-3" />
                          <span>View</span>
                        </span>
                      </div>

                      {/* Option Figure Image (Maximized) */}
                      <div className="w-full h-36 sm:h-44 bg-white rounded-xl border border-slate-100 p-2 flex items-center justify-center shadow-inner my-1">
                        <AutoTrimImg
                          src={opt.image_url}
                          alt={`Option ${opt.label}`}
                          className="w-full h-full object-contain"
                        />
                      </div>

                      {opt.text && (
                        <span className="text-[11px] font-semibold text-slate-600 mt-1 line-clamp-1">
                          {opt.text}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : optionsList.length > 0 ? (
              /* Text Choices */
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                {optionsList.map((opt: any) => {
                  const optId = String(opt.id || opt.label);
                  const isSelected = selectedOption === optId;
                  const isCorrectAnswerKey =
                    String(opt.id) === correctAnswer ||
                    String(opt.label).toUpperCase() === correctAnswer.toUpperCase();

                  let cardClass = "border-slate-200 bg-white hover:border-indigo-300";
                  if (isSelected) cardClass = "border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-500/20";
                  if (showSolutionKey && isCorrectAnswerKey) {
                    cardClass = "border-emerald-500 bg-emerald-50/80 ring-2 ring-emerald-500/30";
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedOption(optId)}
                      className={`p-3.5 rounded-xl border-2 flex items-start gap-3 text-left transition cursor-pointer ${cardClass}`}
                    >
                      <span
                        className={`w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center shrink-0 mt-0.5 ${
                          showSolutionKey && isCorrectAnswerKey
                            ? "bg-emerald-600 text-white"
                            : isSelected
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-100 text-slate-700"
                        }`}
                      >
                        {opt.label || opt.id}
                      </span>
                      <div
                        className="text-xs font-bold text-slate-800 leading-relaxed"
                        dangerouslySetInnerHTML={{ __html: formatMarkdownPreview(opt.text || "") }}
                      />
                    </button>
                  );
                })}
              </div>
            ) : (
              /* Fallback answer input simulation */
              <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 flex items-center justify-between">
                <span>Direct Answer Key: <strong className="font-mono text-slate-900">{correctAnswer}</strong></span>
              </div>
            )}
          </div>

          {/* ======================================================= */}
          {/* STEP-BY-STEP EXPLANATION (REVEALABLE)                   */}
          {/* ======================================================= */}
          {showSolutionKey && (question?.explanation || question?.explanation_ur) && (
            <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-amber-50/90 via-orange-50/40 to-white border border-amber-200 shadow-xs space-y-2">
              <div className="flex items-center gap-2 text-amber-900 font-extrabold text-xs uppercase tracking-wider">
                <Sparkles className="w-4 h-4 text-amber-600" />
                <span>Step-by-Step Logic & Explanation / حل کی تفصیلی وضاحت:</span>
              </div>
              {question?.explanation_ur ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pl-6">
                  <div
                    className="text-xs sm:text-sm font-medium text-slate-800 leading-relaxed"
                    dangerouslySetInnerHTML={{
                      __html: formatMarkdownPreview(question?.explanation || "")
                    }}
                  />
                  <div
                    dir="rtl"
                    className="font-urdu text-xl text-slate-900 leading-relaxed border-t md:border-t-0 md:border-r border-amber-200 pt-2 md:pt-0 md:pr-4"
                    dangerouslySetInnerHTML={{
                      __html: formatMarkdownPreview(question.explanation_ur)
                    }}
                  />
                </div>
              ) : (
                <div
                  className="text-xs sm:text-sm font-medium text-slate-800 leading-relaxed pl-6"
                  dangerouslySetInnerHTML={{
                    __html: formatMarkdownPreview(question?.explanation || "")
                  }}
                />
              )}
            </div>
          )}

        </div>

        {/* ========================================================= */}
        {/* 4. CBT BOTTOM ACTION NAVIGATION BAR                       */}
        {/* ========================================================= */}
        <footer className="px-5 py-3.5 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsFlagged(!isFlagged)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
                isFlagged
                  ? "bg-amber-500 border-amber-600 text-white shadow-xs"
                  : "border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
              }`}
              title="Bookmark question for review"
            >
              <Flag className={`w-3.5 h-3.5 ${isFlagged ? "fill-white" : ""}`} />
              <span>{isFlagged ? "Flagged for Review" : "Flag Question"}</span>
            </button>

            {selectedOption && (
              <button
                type="button"
                onClick={() => setSelectedOption(null)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 text-xs font-semibold flex items-center gap-1 transition cursor-pointer"
                title="Clear selected candidate answer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear Response</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled
              className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-300 text-xs font-bold flex items-center gap-1.5 cursor-not-allowed opacity-60"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Previous</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black flex items-center gap-1.5 shadow-md active:scale-95 transition cursor-pointer"
            >
              <span>Done / Close Preview</span>
              <Check className="w-4 h-4" />
            </button>
          </div>
        </footer>

      </div>

      <FigureLightboxModal
        isOpen={Boolean(lightboxFigure)}
        imageUrl={lightboxFigure?.url || null}
        title={lightboxFigure?.title}
        subtitle={lightboxFigure?.subtitle}
        onClose={() => setLightboxFigure(null)}
      />
    </div>
  );
}
