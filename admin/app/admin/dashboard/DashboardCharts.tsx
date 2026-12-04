"use client";

import React, { useState } from "react";

export interface ChartSegment {
  label: string;
  value: number;
  color: string;
  sublabel?: string;
}

export function DoughnutChartCard({
  title,
  subtitle,
  centerLabel,
  centerValue,
  segments
}: {
  title: string;
  subtitle?: string;
  centerLabel: string;
  centerValue: string | number;
  segments: ChartSegment[];
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const total = segments.reduce((acc, s) => acc + (s.value || 0), 0);

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  const activeSegment = hoveredIdx !== null ? segments[hoveredIdx] : null;

  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col justify-between space-y-4">
      <div>
        <h3 className="text-base font-black text-slate-900 font-heading">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-5">
        {/* SVG Doughnut */}
        <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
          <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="transparent"
              stroke="#f1f5f9"
              strokeWidth="18"
            />
            {total > 0 &&
              segments.map((seg, idx) => {
                if (seg.value <= 0) return null;
                const pct = seg.value / total;
                const dashLength = pct * circumference;
                const dashOffset = -cumulativePercent * circumference;
                cumulativePercent += pct;
                const isHovered = hoveredIdx === idx;

                return (
                  <circle
                    key={seg.label}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="transparent"
                    stroke={seg.color}
                    strokeWidth={isHovered ? 22 : 18}
                    strokeDasharray={`${dashLength} ${circumference}`}
                    strokeDashoffset={dashOffset}
                    className="transition-all duration-200 cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
            <span className="text-xl font-black text-slate-900 leading-tight">
              {activeSegment ? activeSegment.value.toLocaleString() : centerValue}
            </span>
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider truncate max-w-[90px]">
              {activeSegment ? activeSegment.label : centerLabel}
            </span>
          </div>
        </div>

        {/* Legend */}
        <div className="flex-1 w-full space-y-2">
          {segments.map((seg, idx) => {
            const pct = total > 0 ? Math.round((seg.value / total) * 1000) / 10 : 0;
            const isHovered = hoveredIdx === idx;
            return (
              <div
                key={seg.label}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs transition cursor-pointer ${
                  isHovered ? "bg-slate-100" : "hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="font-bold text-slate-700 truncate">{seg.label}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0 font-mono">
                  <span className="font-black text-slate-900">{seg.value.toLocaleString()}</span>
                  <span className="text-[11px] text-slate-400 w-11 text-right">{pct}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export interface BarItem {
  label: string;
  value: number;
  maxValue?: number;
  color: string;
  meta?: string;
}

export function HorizontalBarChartCard({
  title,
  subtitle,
  items,
  emptyText = "No data available yet."
}: {
  title: string;
  subtitle?: string;
  items: BarItem[];
  emptyText?: string;
}) {
  const maxVal = Math.max(1, ...items.map((i) => i.maxValue ?? i.value));

  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs space-y-4">
      <div>
        <h3 className="text-base font-black text-slate-900 font-heading">{title}</h3>
        {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
      </div>

      {items.length === 0 ? (
        <p className="text-sm text-slate-400 py-8 text-center">{emptyText}</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const pct = Math.min(100, Math.round((item.value / maxVal) * 100));
            return (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-800 truncate">{item.label}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.meta && <span className="text-slate-400 text-[11px]">{item.meta}</span>}
                    <span className="font-mono font-black text-slate-900">
                      {item.value.toLocaleString()}
                      {item.maxValue ? ` / ${item.maxValue}` : ""}
                    </span>
                  </div>
                </div>
                <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.max(item.value > 0 ? 3 : 0, pct)}%`,
                      backgroundColor: item.color
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
