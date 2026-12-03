"use client";

import React from "react";
import type { Verdict } from "@/lib/types";

interface BossSafeViewProps {
  dramaScore: number;
  verdict: Verdict;
  runs: number;
  wickets: number;
  overs: string;
  winProb: number;
  onExit: () => void;
}

const VERDICT_CELL_COLORS: Record<Verdict, string> = {
  IGNORE: "bg-emerald-50 text-emerald-800",
  GLANCE: "bg-sky-50 text-sky-900",
  "WATCH NOW": "bg-amber-100 text-amber-900 font-semibold",
  "DROP EVERYTHING": "bg-rose-100 text-rose-900 font-bold"
};

export function BossSafeView({
  dramaScore,
  verdict,
  runs,
  wickets,
  overs,
  winProb,
  onExit
}: BossSafeViewProps) {
  const rows = [
    ["1", "Cost Center", "Q2 Actual ($K)", "Q3 Forecast ($K)", "Variance Index", "Review Priority"],
    ["2", "Cloud Infrastructure", "142.40", "148.90", "14", "Low"],
    ["3", "Vendor Logistics", "89.15", "91.30", "19", "Low"],
    ["4", "Regional Ops (West)", "214.00", "228.50", `${dramaScore}`, verdict],
    ["5", "Marketing Retainers", "64.80", "62.10", `${winProb}`, `${runs}.${wickets}`],
    ["6", "Compliance & Audit", "38.20", "39.00", `${overs}`, "Scheduled"],
    ["7", "Customer Support", "112.60", "114.20", "11", "Low"],
    ["8", "R&D Prototyping", "178.30", "181.75", "22", "Standard"],
    ["9", "Travel & Events", "45.90", "44.00", "9", "Low"],
    ["10", "Total Operating Exp", "885.35", "910.05", `${dramaScore}`, "Updated"]
  ];

  const cols = ["A", "B", "C", "D", "E"];

  return (
    <div
      className="min-h-screen bg-[#F8FAFC] text-[#1E293B] font-sans"
      data-testid="boss-safe-view"
    >
      {/* Excel-like ribbon header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-300 bg-[#217346] px-4 py-2 text-white">
        <div className="flex items-center gap-3">
          <span className="rounded bg-white/15 px-2 py-0.5 font-mono text-xs font-bold">
            XLSX
          </span>
          <span className="text-sm font-semibold tracking-tight">
            Q3_Budget_Review.xlsx — Saved
          </span>
        </div>

        <button
          type="button"
          onClick={onExit}
          className="rounded border border-white/30 bg-white/10 px-2.5 py-1 text-xs font-medium text-white hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white"
        >
          Exit Spreadsheet (B)
        </button>
      </header>

      {/* Formula bar */}
      <div className="flex items-center gap-3 border-b border-slate-300 bg-white px-4 py-1.5 text-xs">
        <span className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 font-mono text-slate-600">
          E4
        </span>
        <span className="font-mono text-slate-400">fx</span>
        <span className="font-mono text-slate-700">
          =IF(D4&gt;=80,&quot;DROP EVERYTHING&quot;,IF(D4&gt;=55,&quot;WATCH NOW&quot;,&quot;GLANCE&quot;))
        </span>
      </div>

      {/* Spreadsheet Grid */}
      <div className="overflow-x-auto p-2 sm:p-4">
        <table className="w-full min-w-[560px] border-collapse bg-white text-xs shadow-sm">
          <thead>
            <tr className="bg-slate-100 text-slate-600">
              <th className="w-10 border border-slate-300 py-1.5 text-center font-mono">
                #
              </th>
              {cols.map((c) => (
                <th
                  key={c}
                  className="border border-slate-300 px-3 py-1.5 text-center font-mono font-semibold"
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rIdx) => {
              const isHeaderRow = rIdx === 0;
              return (
                <tr
                  key={row[0]}
                  className={isHeaderRow ? "bg-slate-100 font-semibold" : "hover:bg-slate-50"}
                >
                  <td className="border border-slate-300 bg-slate-100 px-2 py-2 text-center font-mono text-slate-500">
                    {row[0]}
                  </td>
                  {row.slice(1).map((cell, cIdx) => {
                    const isVerdictCell = rIdx === 3 && cIdx === 4;
                    const isDramaCell = rIdx === 3 && cIdx === 3;
                    return (
                      <td
                        key={`${rIdx}-${cIdx}`}
                        className={`border border-slate-300 px-3 py-2 ${
                          cIdx >= 1 && cIdx <= 3 ? "text-right font-mono" : "text-left"
                        } ${
                          isVerdictCell
                            ? VERDICT_CELL_COLORS[verdict]
                            : isDramaCell
                            ? "font-bold text-slate-900 bg-slate-50"
                            : ""
                        }`}
                      >
                        {cell}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
          <span>Sheet1: Operating Variance · Press &quot;B&quot; anytime to return</span>
          <span>AutoCalculate: ON</span>
        </div>
      </div>
    </div>
  );
}

