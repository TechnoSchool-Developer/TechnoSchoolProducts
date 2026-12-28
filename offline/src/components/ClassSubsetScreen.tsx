import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Check, Layers, LogOut, Sparkles } from 'lucide-react';
import { ClassItem, SchoolConfig } from '../types/curriculum';

interface ClassSubsetScreenProps {
  curriculum: ClassItem[];
  schoolConfig: SchoolConfig | null;
  initialSelectedIds?: string[] | null;
  onConfirm: (selectedIds: string[]) => void;
  onLogout: () => void;
}

const SERIES_PALETTES = [
  {
    headerBg: 'from-teal-50 via-white to-teal-50/40',
    headerBorder: 'border-teal-200/80',
    dot: 'bg-[#009688]',
    pill: 'bg-[#009688] text-white',
    pillMuted: 'bg-teal-50 text-[#00796B] ring-teal-200',
    spine: 'bg-gradient-to-b from-[#009688] to-[#00695C]',
    emblem: 'bg-gradient-to-br from-[#009688] to-[#00796B]',
    ribbon: 'bg-[#009688]',
    borderActive: 'border-[#009688]',
    seriesText: 'text-[#00796B]',
  },
  {
    headerBg: 'from-orange-50 via-white to-amber-50/50',
    headerBorder: 'border-orange-200/80',
    dot: 'bg-[#FF7A00]',
    pill: 'bg-[#F36F00] text-white',
    pillMuted: 'bg-orange-50 text-[#D95F00] ring-orange-200',
    spine: 'bg-gradient-to-b from-[#FF7A00] to-[#D95F00]',
    emblem: 'bg-gradient-to-br from-[#FF7A00] to-[#D95F00]',
    ribbon: 'bg-[#F36F00]',
    borderActive: 'border-[#FF7A00]',
    seriesText: 'text-[#D95F00]',
  },
  {
    headerBg: 'from-slate-100 via-white to-slate-50/60',
    headerBorder: 'border-slate-300/80',
    dot: 'bg-[#112236]',
    pill: 'bg-[#112236] text-white',
    pillMuted: 'bg-slate-100 text-[#112236] ring-slate-300',
    spine: 'bg-gradient-to-b from-[#1A3350] to-[#112236]',
    emblem: 'bg-gradient-to-br from-[#1A3350] to-[#112236]',
    ribbon: 'bg-[#112236]',
    borderActive: 'border-[#112236]',
    seriesText: 'text-[#112236]',
  },
  {
    headerBg: 'from-amber-50 via-white to-yellow-50/50',
    headerBorder: 'border-amber-200/80',
    dot: 'bg-amber-500',
    pill: 'bg-amber-500 text-white',
    pillMuted: 'bg-amber-50 text-amber-700 ring-amber-200',
    spine: 'bg-gradient-to-b from-amber-500 to-amber-600',
    emblem: 'bg-gradient-to-br from-amber-500 to-amber-600',
    ribbon: 'bg-amber-500',
    borderActive: 'border-amber-500',
    seriesText: 'text-amber-700',
  },
];

export const ClassSubsetScreen: React.FC<ClassSubsetScreenProps> = ({
  curriculum,
  schoolConfig,
  initialSelectedIds,
  onConfirm,
  onLogout,
}) => {
  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (initialSelectedIds && initialSelectedIds.length > 0) {
      return initialSelectedIds.filter((id) => curriculum.some((c) => c.id === id));
    }
    return curriculum.map((c) => c.id);
  });

  // Group books into separate shelves per Series
  const seriesGroups = useMemo(() => {
    const map = new Map<string, { seriesName: string; items: ClassItem[] }>();
    for (const cls of curriculum) {
      const rawName = (cls.seriesName || 'REGULAR').trim().toUpperCase();
      const name = rawName.replace(/\s+SERIES$/i, '');
      if (!map.has(name)) {
        map.set(name, { seriesName: name, items: [] });
      }
      map.get(name)!.items.push(cls);
    }
    return Array.from(map.values()).map((grp) => ({
      ...grp,
      items: grp.items.slice().sort((a, b) => a.number - b.number),
    }));
  }, [curriculum]);

  const toggleClass = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const selectAll = () => setSelectedIds(curriculum.map((c) => c.id));
  const clearAll = () => setSelectedIds([]);

  const selectSeries = (items: ClassItem[]) => {
    const ids = items.map((c) => c.id);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
  };

  const clearSeries = (items: ClassItem[]) => {
    const idSet = new Set(items.map((c) => c.id));
    setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
  };

  return (
    <div className="bg-tech-grid min-h-screen">
      <div className="animate-fade-slide-up mx-auto flex min-h-screen max-w-6xl flex-col gap-6 px-4 py-7 sm:px-6 lg:px-8">
        {/* Library Header Banner */}
        <div className="relative shrink-0 overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-r from-[#E2F5F2] via-[#FFFBF5] to-[#FFF3E6] px-6 py-5 text-[#0A111F] shadow-sm">
          <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-[#009688] via-[#00C2CB] to-[#FF7A00]" />
          <BookOpen className="pointer-events-none absolute right-28 -bottom-6 h-28 w-28 rotate-[-12deg] text-[#009688]/[0.07]" />

          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#009688] to-[#00796B] text-white shadow-md sm:flex">
                <BookOpen className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-0.5 text-[10px] font-extrabold tracking-wider text-[#00796B] uppercase ring-1 ring-teal-200">
                  <Sparkles className="h-3 w-3 text-[#FF7A00]" />
                  <span>{schoolConfig?.schoolName || 'Classroom Setup'}</span>
                </div>
                <h1 className="text-2xl font-extrabold tracking-tight text-[#0A111F]">
                  Choose Classes Needed on This System
                </h1>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </div>
        </div>

        {/* Sticky Global Actions Bar */}
        <div className="sticky top-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white/95 px-5 py-3.5 shadow-md shadow-slate-900/5 backdrop-blur-md">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={selectAll}
              className="rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-extrabold text-[#00796B] ring-1 ring-teal-200 transition hover:bg-teal-100"
            >
              Select All ({curriculum.length})
            </button>
            <button
              type="button"
              onClick={clearAll}
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-200"
            >
              Clear
            </button>
            <span className="ml-2 text-xs font-bold text-slate-500">
              {selectedIds.length} of {curriculum.length} books selected
            </span>
          </div>

          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={() => onConfirm(selectedIds)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#D95F00] px-5 py-2.5 text-sm font-extrabold text-white shadow-md shadow-orange-500/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>Continue to Classroom ({selectedIds.length})</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Separate Dedicated Bookshelf Per Series */}
        <div className="space-y-8 pb-6">
          {seriesGroups.map((group, gIdx) => {
            const palette = SERIES_PALETTES[gIdx % SERIES_PALETTES.length];
            const selectedInSeries = group.items.filter((c) => selectedIds.includes(c.id)).length;
            const allInSeriesSelected = selectedInSeries === group.items.length;

            return (
              <section
                key={group.seriesName}
                style={{ animationDelay: `${gIdx * 80}ms` }}
                className={`animate-fade-slide-up rounded-3xl border bg-gradient-to-br p-5 shadow-xs sm:p-6 ${palette.headerBg} ${palette.headerBorder}`}
              >
                {/* Clean Series Shelf Header */}
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-3.5">
                  <div className="flex items-center gap-3">
                    <span className={`h-3 w-3 rounded-full shadow-sm ${palette.dot}`} />
                    <h2 className="text-lg font-extrabold tracking-tight text-[#112236]">
                      {group.seriesName}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${palette.pillMuted}`}
                    >
                      {selectedInSeries} / {group.items.length} selected
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        allInSeriesSelected ? clearSeries(group.items) : selectSeries(group.items)
                      }
                      className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-extrabold text-slate-700 shadow-xs transition hover:bg-slate-50"
                    >
                      {allInSeriesSelected ? `Clear ${group.seriesName}` : `Select All ${group.seriesName}`}
                    </button>
                  </div>
                </div>

                {/* 3D Hardcover Textbook Grid for This Series */}
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {group.items.map((cls, idx) => {
                    const isChecked = selectedIds.includes(cls.id);
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => toggleClass(cls.id)}
                        style={{ animationDelay: `${Math.min(idx * 35, 250)}ms` }}
                        className={`book-card group flex h-40 w-full overflow-hidden border-2 text-left transition-all ${
                          isChecked
                            ? `${palette.borderActive} bg-white`
                            : 'border-slate-200 bg-white/75 opacity-60 hover:opacity-100'
                        }`}
                      >
                        {/* Series-Colored Left Book Spine */}
                        <div
                          className={`relative w-3.5 shrink-0 transition ${
                            isChecked ? palette.spine : 'bg-slate-300'
                          }`}
                        >
                          <div className="book-spine-groove absolute inset-0" />
                        </div>

                        {/* Book Cover */}
                        <div className="relative flex min-w-0 flex-1 flex-col justify-between p-4 pr-3">
                          {/* Top-Right Ribbon Bookmark Checkmark */}
                          <div
                            className={`bookmark-ribbon absolute top-0 right-3 flex h-8 w-6 items-start justify-center pt-1.5 text-white shadow-xs transition-all ${
                              isChecked ? palette.ribbon : 'bg-slate-200 text-slate-400'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </div>

                          <BookOpen className="pointer-events-none absolute -right-3 -bottom-3 h-16 w-16 rotate-[-10deg] text-slate-900/[0.035]" />

                          <div>
                            <div
                              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl text-sm font-extrabold text-white shadow-sm transition group-hover:scale-105 ${
                                isChecked ? palette.emblem : 'bg-slate-300'
                              }`}
                            >
                              {String(cls.number).padStart(2, '0')}
                            </div>

                            <div className="mt-3">
                              <h3 className="text-lg font-extrabold tracking-tight text-[#112236]">
                                {cls.name}
                              </h3>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 border-t border-dashed border-slate-200 pt-2 text-[11px] font-bold text-slate-500">
                            <Layers className="h-3.5 w-3.5 text-slate-400" />
                            <span>{cls.chapters.length} Chapters</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Minimalist Bookshelf Rail Underneath Each Series */}
                <div className="shelf-rail mt-4 hidden lg:block" />
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
