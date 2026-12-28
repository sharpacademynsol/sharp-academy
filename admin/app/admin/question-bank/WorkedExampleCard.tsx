"use client";

import React from "react";
import { Sparkles } from "lucide-react";
import { DiagramSvgPreview } from "./DiagramCanvasModal";

interface WorkedExampleCardProps {
  example: any;
  badgeText?: string;
}

export default function WorkedExampleCard({
  example,
  badgeText = "Worked Example",
}: WorkedExampleCardProps) {
  if (!example || typeof example !== "object") return null;

  const promptEn: string = String(example.prompt || "").trim();
  const promptUr: string = String(example.prompt_ur || "").trim();
  const explanationEn: string = String(example.explanation || "").trim();
  const explanationUr: string = String(example.explanation_ur || "").trim();
  const problemImages: string[] = Array.isArray(example.problem_images) ? example.problem_images : [];
  const problemSequence: any[] = Array.isArray(example.problem_sequence) ? example.problem_sequence : [];

  // Normalize options into { id, label, text, image_url }
  const rawOpts = Array.isArray(example.options)
    ? example.options
    : typeof example.options === "string"
    ? example.options
        .split(",")
        .map((s: string) => s.trim())
        .filter(Boolean)
    : [];

  const normalizedOptions: Array<{ id: string; label: string; text: string; image_url?: string }> =
    rawOpts.map((opt: any, idx: number) => {
      const fallbackLabel = String.fromCharCode(65 + idx);
      if (typeof opt === "string") {
        return { id: String(idx + 1), label: fallbackLabel, text: opt };
      }
      return {
        id: String(opt?.id || idx + 1),
        label: String(opt?.label || fallbackLabel),
        text: String(opt?.text ?? opt?.label ?? ""),
        image_url: opt?.image_url || undefined,
      };
    });

  const correctRaw = String(example.correct_answer || example.answer || "").trim();
  const isOptionCorrect = (opt: { id: string; label: string; text: string }) => {
    if (!correctRaw) return false;
    const norm = correctRaw.toLowerCase();
    if (example.correct_answer && String(opt.id) === String(example.correct_answer)) return true;
    if (opt.text && opt.text.trim().toLowerCase() === norm) return true;
    const lbl = opt.label.toLowerCase();
    if (norm === lbl || norm === `(${lbl})` || norm === `option ${lbl}` || norm.startsWith(`(${lbl}) `)) {
      return true;
    }
    return false;
  };

  const hasVisualOpts = normalizedOptions.some((o) => Boolean(o.image_url));

  return (
    <div className="mt-2 p-4 rounded-2xl bg-white border border-indigo-200/90 shadow-2xs space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200 inline-flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-emerald-600" />
          <span>{badgeText}</span>
        </span>
      </div>

      {/* Bilingual Question / Prompt (same layout as Question Cards) */}
      {(promptEn || promptUr) && (
        promptUr ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            <div className="text-sm sm:text-base font-semibold text-slate-900 leading-relaxed whitespace-pre-wrap">
              {promptEn}
            </div>
            <div
              dir={/[\u0600-\u06FF]/.test(promptUr) ? "rtl" : "ltr"}
              className="font-urdu text-lg sm:text-xl text-slate-900 bg-slate-50/70 px-3.5 py-2 rounded-xl border border-slate-200/70 whitespace-pre-wrap"
            >
              {promptUr}
            </div>
          </div>
        ) : (
          <div className="text-sm sm:text-base font-semibold text-slate-900 leading-relaxed whitespace-pre-wrap">
            {promptEn}
          </div>
        )
      )}

      {/* Visual Problem Sequence (if any) */}
      {(problemSequence.length > 0 || problemImages.length > 0) && (() => {
        const imgCount = problemSequence.length > 0
          ? problemSequence.filter((i: any) => i.kind === "image").length
          : problemImages.length;
        const isSingleImg = imgCount === 1;
        return (
        <div className="flex flex-wrap items-center gap-3 py-1">
          {problemSequence.length > 0
            ? problemSequence.map((item: any, idx: number) =>
                item.kind === "diagram" ? (
                  <div key={item.id || idx} className="w-full max-w-lg my-1">
                    <DiagramSvgPreview width={item.width} height={item.height} nodes={item.nodes} />
                  </div>
                ) : item.kind === "image" ? (
                  <div
                    key={item.id || idx}
                    className={`bg-white rounded-2xl border border-slate-200 flex items-center justify-center p-2.5 shadow-2xs shrink-0 ${
                      isSingleImg ? "min-w-[160px] max-w-2xl" : "min-w-[96px] max-w-xs"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.image_url}
                      alt={item.label || `Fig ${idx + 1}`}
                      className={`w-auto object-contain ${isSingleImg ? "max-h-72" : "h-28 sm:h-36"}`}
                    />
                  </div>
                ) : (
                  <span
                    key={item.id || idx}
                    className={`rounded-2xl shrink-0 ${
                      item.text === "?"
                        ? "w-24 h-28 sm:w-28 sm:h-36 bg-amber-50 border-2 border-dashed border-amber-400 text-amber-600 text-2xl font-black flex items-center justify-center"
                        : item.text.length <= 3 && !item.text.includes("\n")
                        ? "px-2 py-1 text-xl font-black text-slate-700"
                        : "w-full font-mono text-xs sm:text-sm font-semibold text-slate-800 bg-slate-50 border border-slate-200 px-4 py-3 whitespace-pre overflow-x-auto text-left"
                    }`}
                  >
                    {item.text}
                  </span>
                )
              )
            : problemImages.map((img, idx) => (
                <div
                  key={idx}
                  className={`bg-white rounded-2xl border border-slate-200 flex items-center justify-center p-2.5 shadow-2xs shrink-0 ${
                    isSingleImg ? "min-w-[160px] max-w-2xl" : "min-w-[96px] max-w-xs"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img}
                    alt={`Figure ${idx + 1}`}
                    className={`w-auto object-contain ${isSingleImg ? "max-h-72" : "h-28 sm:h-36"}`}
                  />
                </div>
              ))}
        </div>
        );
      })()}

      {/* Structured Options Grid (A, B, C, D...) with Correct Highlighted */}
      {normalizedOptions.length > 0 && (
        <div className="bg-slate-50/70 p-3 rounded-xl border border-slate-200/80 space-y-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Choices (Correct Highlighted):
          </span>
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 ${
              normalizedOptions.length >= 5
                ? "lg:grid-cols-5"
                : normalizedOptions.length === 4
                ? "lg:grid-cols-4"
                : "lg:grid-cols-3"
            } gap-2`}
          >
            {normalizedOptions.map((opt) => {
              const isCorrect = isOptionCorrect(opt);
              return (
                <div
                  key={opt.id}
                  className={`px-3 py-2 rounded-xl border flex ${
                    hasVisualOpts ? "flex-col items-center text-center" : "items-center"
                  } gap-2 text-xs font-semibold transition ${
                    isCorrect
                      ? "bg-emerald-50 border-emerald-400 text-emerald-950 ring-2 ring-emerald-500/20"
                      : "bg-white border-slate-200 text-slate-700"
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${
                      isCorrect ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {opt.label}
                  </span>
                  {opt.image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={opt.image_url} alt={opt.label} className="min-h-[84px] max-h-36 w-full object-contain" />
                  ) : (
                    <span className="truncate">{opt.text}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Fallback answer badge if no options list matched */}
      {normalizedOptions.length === 0 && correctRaw && (
        <div className="text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200 inline-block">
          Answer: {correctRaw}
        </div>
      )}

      {/* Side-by-side English & Urdu Explanation */}
      {(explanationEn || explanationUr) && (
        <div className="p-3 rounded-xl bg-amber-50/50 border border-amber-200/70 text-xs">
          {explanationUr ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
              <p className="text-slate-700 leading-relaxed">
                <span className="font-bold text-amber-900">Explanation: </span>
                {explanationEn}
              </p>
              <p dir="rtl" className="font-urdu text-base text-slate-800 leading-relaxed">
                <span className="font-bold text-amber-900">وضاحت: </span>
                {explanationUr}
              </p>
            </div>
          ) : (
            <p className="text-slate-700 leading-relaxed">
              <span className="font-bold text-amber-900">Explanation: </span>
              {explanationEn}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
