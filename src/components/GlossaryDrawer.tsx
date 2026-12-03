"use client";

import React, { useMemo, useState } from "react";
import { BookOpen, Search, X } from "lucide-react";
import { getAllGlossaryTerms } from "@/lib/glossary";

interface GlossaryDrawerProps {
  open: boolean;
  onClose: () => void;
  onAskBuddy?: (term: string) => void;
}

export function GlossaryDrawer({
  open,
  onClose,
  onAskBuddy
}: GlossaryDrawerProps) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("All");

  const allTerms = useMemo(() => getAllGlossaryTerms(), []);
  const categories = useMemo(
    () => ["All", ...Array.from(new Set(allTerms.map((t) => t.category)))],
    [allTerms]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allTerms.filter((t) => {
      if (category !== "All" && t.category !== category) return false;
      if (!q) return true;
      return (
        t.term.toLowerCase().includes(q) ||
        t.simpleDefinition.toLowerCase().includes(q) ||
        t.aliases.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [allTerms, category, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Cricket Jargon Glossary"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-t-3xl sm:rounded-3xl border border-white/15 bg-pitch-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-lime-electric" />
            <h2 className="font-display text-2xl tracking-wide text-white">
              CRICKET GLOSSARY ({allTerms.length})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close glossary"
            className="rounded-full p-1.5 text-slate-400 hover:bg-white/10 hover:text-white focus:outline-none focus:ring-2 focus:ring-lime-electric"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search */}
        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search DRS, yorker, free hit, powerplay..."
            aria-label="Search cricket glossary"
            className="w-full rounded-xl border border-white/15 bg-pitch-950 py-2 pl-9 pr-3 text-xs sm:text-sm text-white placeholder-slate-500 focus:border-lime-electric focus:outline-none"
          />
        </div>

        {/* Category pills */}
        <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition focus:outline-none focus:ring-2 focus:ring-lime-electric ${
                category === cat
                  ? "border-lime-electric bg-lime-electric/15 text-lime-electric"
                  : "border-white/10 bg-pitch-950 text-slate-400 hover:text-white"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Terms list */}
        <div className="mt-3 flex-1 space-y-2 overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              No matching cricket terms found.
            </p>
          ) : (
            filtered.map((item) => (
              <div
                key={item.term}
                className="rounded-2xl border border-white/10 bg-pitch-950/75 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-bold text-white">
                    {item.term}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-slate-400">
                      {item.category}
                    </span>
                    {onAskBuddy && (
                      <button
                        type="button"
                        onClick={() => {
                          onAskBuddy(`Explain ${item.term} simply`);
                          onClose();
                        }}
                        className="rounded bg-lime-electric/15 px-2 py-0.5 text-[10px] font-semibold text-lime-electric hover:bg-lime-electric/25"
                      >
                        Ask Buddy
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-1 text-xs text-slate-300 leading-relaxed">
                  {item.simpleDefinition}
                </p>
                <p className="mt-1 text-[11px] italic text-sky-300/90">
                  {item.analogy}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

