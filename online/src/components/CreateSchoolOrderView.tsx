import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Hammer,
  Layers,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CatalogData } from '../types';

interface CreateSchoolOrderViewProps {
  catalog: CatalogData;
  token: string;
  schoolName: string;
  city: string;
  executiveName: string;
  maxSystems?: number;
  selectedDeliverables: string[];
  matrix: Record<string, number[]>;
  selectedElite: string[];
  savingSchool: boolean;
  onSchoolNameChange: (val: string) => void;
  onCityChange: (val: string) => void;
  onExecutiveNameChange: (val: string) => void;
  onMaxSystemsChange?: (val: number) => void;
  onToggleDeliverable: (id: string) => void;
  onMatrixChange: (next: Record<string, number[]>) => void;
  onEliteChange: (next: string[]) => void;
  onExcelUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSaveSchool: (andDownload: boolean) => void;
}

const DELIVERABLE_OPTIONS = [
  { id: 'ppt', label: 'Teaching Aid (PPT)' },
  { id: 'video', label: 'CBT (Video)' },
  { id: 'exam', label: 'Practice Test' },
  { id: 'template', label: 'Templates' },
];

export const CreateSchoolOrderView: React.FC<CreateSchoolOrderViewProps> = ({
  catalog,
  token,
  schoolName,
  city,
  executiveName,
  maxSystems = 30,
  selectedDeliverables,
  matrix,
  selectedElite,
  savingSchool,
  onSchoolNameChange,
  onCityChange,
  onExecutiveNameChange,
  onMaxSystemsChange,
  onToggleDeliverable,
  onMatrixChange,
  onEliteChange,
  onExcelUpload,
  onSaveSchool,
}) => {
  const [activeSeriesId, setActiveSeriesId] = useState<string>(
    catalog.series[0]?.id || 'regular'
  );
  const [showElite, setShowElite] = useState(selectedElite.length > 0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeSeries = useMemo(
    () => catalog.series.find((s) => s.id === activeSeriesId) || catalog.series[0],
    [catalog.series, activeSeriesId]
  );

  const activeGrades = matrix[activeSeries?.id || ''] || [];

  const summary = useMemo(() => {
    let classes = 0;
    let chapters = 0;
    const entries: Array<{
      seriesId: string;
      seriesName: string;
      gradeType: 'class' | 'level';
      grades: number[];
      chapterCount: number;
    }> = [];

    for (const s of catalog.series) {
      const chosen = (matrix[s.id] || []).slice().sort((a, b) => a - b);
      if (chosen.length === 0) continue;
      let chCount = 0;
      for (const g of chosen) {
        const gDef = s.grades.find((x) => x.grade === g);
        if (gDef) chCount += gDef.chapters.length;
      }
      classes += chosen.length;
      chapters += chCount;
      entries.push({
        seriesId: s.id,
        seriesName: s.name,
        gradeType: s.gradeType,
        grades: chosen,
        chapterCount: chCount,
      });
    }

    for (const modId of selectedElite) {
      const m = catalog.eliteModules.find((x) => x.id === modId);
      if (m) {
        classes += 1;
        chapters += m.chapters.length;
      }
    }

    return { classes, chapters, entries };
  }, [catalog, matrix, selectedElite]);

  const toggleClass = (seriesId: string, grade: number) => {
    const current = matrix[seriesId] || [];
    const next = current.includes(grade)
      ? current.filter((g) => g !== grade)
      : [...current, grade].sort((a, b) => a - b);
    onMatrixChange({ ...matrix, [seriesId]: next });
  };

  const setGradesForActive = (grades: number[]) => {
    if (!activeSeries) return;
    onMatrixChange({ ...matrix, [activeSeries.id]: grades });
  };

  const removeSeriesFromOrder = (seriesId: string) => {
    const next = { ...matrix };
    delete next[seriesId];
    onMatrixChange(next);
  };

  const toggleElite = (modId: string) => {
    const next = selectedElite.includes(modId)
      ? selectedElite.filter((x) => x !== modId)
      : [...selectedElite, modId];
    onEliteChange(next);
  };

  const allActiveGradeNums = activeSeries ? activeSeries.grades.map((g) => g.grade) : [];

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveSeriesId('regular');
              onMatrixChange({ regular: [1, 2, 3, 4, 5] });
              onEliteChange([]);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-50 px-3.5 py-2 text-xs font-bold text-[#00796B] ring-1 ring-teal-200 transition hover:bg-teal-100"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#FF7A00]" />
            Preset: Regular (Class 1–5)
          </button>

          <a
            href={`/api/orders/template.xlsx?token=${encodeURIComponent(token)}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
            Download Blank Excel
          </a>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#009688] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#00796B]"
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Filled Excel
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={onExcelUpload}
            className="hidden"
          />
        </div>
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid items-start gap-5 lg:grid-cols-12">
        {/* LEFT COLUMN: 3-Step Guided Builder */}
        <div className="space-y-5 lg:col-span-8">
          {/* Step 1: School Details */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#009688] text-xs font-extrabold text-white">
                1
              </span>
              <div>
                <h2 className="text-sm font-extrabold text-[#0A111F]">School Details</h2>
                <p className="text-[11px] text-slate-500">
                  Enter school name, city, and included modules (Windows 7+ &amp; Android supported automatically)
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1.5 block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  School Name *
                </label>
                <input
                  type="text"
                  value={schoolName}
                  onChange={(e) => onSchoolNameChange(e.target.value)}
                  placeholder="e.g., ABC Public School"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/40 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#009688] focus:bg-white focus:ring-2 focus:ring-[#009688]/15 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  City / Branch
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => onCityChange(e.target.value)}
                  placeholder="e.g., Chennai"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/40 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#009688] focus:bg-white focus:ring-2 focus:ring-[#009688]/15 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  Executive Name
                </label>
                <input
                  type="text"
                  value={executiveName}
                  onChange={(e) => onExecutiveNameChange(e.target.value)}
                  placeholder="e.g., Rajesh Kumar"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/40 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#009688] focus:bg-white focus:ring-2 focus:ring-[#009688]/15 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                  System License Limit
                </label>
                <input
                  type="number"
                  min={1}
                  value={maxSystems}
                  onChange={(e) => onMaxSystemsChange?.(Math.max(1, Number(e.target.value) || 1))}
                  placeholder="30"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50/40 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-[#009688] focus:bg-white focus:ring-2 focus:ring-[#009688]/15 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-4">
              <label className="mb-2 block text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                Included Deliverables
              </label>
              <div className="flex flex-wrap gap-2">
                {DELIVERABLE_OPTIONS.map((d) => {
                  const active = selectedDeliverables.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onToggleDeliverable(d.id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                        active
                          ? 'border-[#009688] bg-teal-50 text-[#00796B] ring-1 ring-[#009688]/20'
                          : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5" />}
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Step 2: Select Series */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#009688] text-xs font-extrabold text-white">
                  2
                </span>
                <div>
                  <h2 className="text-sm font-extrabold text-[#0A111F]">
                    Select Series ({catalog.series.length})
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Click any series below, then select its multiple classes in Step 3
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
              {catalog.series.map((s) => {
                const isActive = activeSeries?.id === s.id;
                const count = (matrix[s.id] || []).length;
                const firstG = s.grades[0]?.grade;
                const lastG = s.grades[s.grades.length - 1]?.grade;
                const rangeText = `${s.gradeType === 'level' ? 'L' : 'C'}${firstG}–${lastG}`;

                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveSeriesId(s.id)}
                    className={`relative flex flex-col items-start rounded-xl border p-3 text-left transition ${
                      isActive
                        ? 'border-[#009688] bg-teal-50/70 shadow-sm ring-2 ring-[#009688]/25'
                        : count > 0
                        ? 'border-emerald-300 bg-emerald-50/40 hover:border-emerald-400'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="truncate text-xs font-extrabold text-[#0A111F]">
                        {s.name}
                      </span>
                      {count > 0 && (
                        <span className="shrink-0 rounded-full bg-[#009688] px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                          {count}
                        </span>
                      )}
                    </div>
                    <span className="mt-1 text-[10px] font-semibold text-slate-500">
                      {rangeText} • {s.grades.length}{' '}
                      {s.gradeType === 'level' ? 'Levels' : 'Classes'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 3: Select Multiple Classes for Active Series */}
          {activeSeries && (
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FF7A00] text-xs font-extrabold text-white">
                    3
                  </span>
                  <div>
                    <h2 className="text-sm font-extrabold text-[#0A111F]">
                      Select Multiple {activeSeries.gradeType === 'level' ? 'Levels' : 'Classes'} —{' '}
                      <span className="text-[#00796B]">{activeSeries.name}</span>
                    </h2>
                    <p className="text-[11px] text-slate-500">{activeSeries.description}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {allActiveGradeNums.some((g) => g <= 5) && (
                    <button
                      type="button"
                      onClick={() => setGradesForActive(allActiveGradeNums.filter((g) => g <= 5))}
                      className="rounded-lg bg-teal-50 px-2.5 py-1.5 text-[11px] font-bold text-[#00796B] ring-1 ring-teal-200 hover:bg-teal-100"
                    >
                      {activeSeries.gradeType === 'level' ? 'Level 1–5' : 'Class 1–5'}
                    </button>
                  )}
                  {allActiveGradeNums.some((g) => g >= 6) && (
                    <button
                      type="button"
                      onClick={() => setGradesForActive(allActiveGradeNums.filter((g) => g >= 6))}
                      className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
                    >
                      {activeSeries.gradeType === 'level' ? 'Level 6+' : 'Class 6+'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setGradesForActive(allActiveGradeNums)}
                    className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-200"
                  >
                    Select All
                  </button>
                  {activeGrades.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setGradesForActive([])}
                      className="rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-bold text-red-600 hover:bg-red-100"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {activeSeries.grades.map((gDef) => {
                  const checked = activeGrades.includes(gDef.grade);
                  return (
                    <button
                      key={gDef.grade}
                      type="button"
                      onClick={() => toggleClass(activeSeries.id, gDef.grade)}
                      className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                        checked
                          ? 'border-[#009688] bg-teal-50/70 shadow-xs ring-2 ring-[#009688]/20'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                          checked
                            ? 'border-[#009688] bg-[#009688] text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {checked && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-extrabold text-[#0A111F]">
                            {gDef.label}
                          </span>
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                            {gDef.chapters.length} Chs
                          </span>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">
                          {gDef.focusArea}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Optional: Elite Single Content Modules */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
            <button
              type="button"
              onClick={() => setShowElite((v) => !v)}
              className="flex w-full items-center justify-between px-5 py-4 text-left"
            >
              <div className="flex items-center gap-2.5">
                <Layers className="h-4 w-4 text-[#FF7A00]" />
                <span className="text-sm font-extrabold text-[#0A111F]">
                  Optional: Add Elite Single-Content Modules ({selectedElite.length} selected)
                </span>
              </div>
              {showElite ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </button>

            {showElite && (
              <div className="grid grid-cols-1 gap-2.5 border-t border-slate-100 p-5 sm:grid-cols-2 xl:grid-cols-3">
                {catalog.eliteModules.map((m) => {
                  const active = selectedElite.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleElite(m.id)}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                        active
                          ? 'border-[#FF7A00] bg-orange-50/70 ring-1 ring-[#FF7A00]/30'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border ${
                          active
                            ? 'border-[#FF7A00] bg-[#FF7A00] text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-extrabold text-[#0A111F]">
                          {m.name}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {m.chapters.length} topics • {m.levelLabel}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN: Sticky Order Summary Card */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:sticky lg:top-24 lg:col-span-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-[#009688]" />
              <h3 className="text-sm font-extrabold text-[#0A111F]">Order Summary</h3>
            </div>
            {(summary.entries.length > 0 || selectedElite.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  onMatrixChange({});
                  onEliteChange([]);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-red-500 hover:underline"
              >
                <Trash2 className="h-3 w-3" />
                Clear All
              </button>
            )}
          </div>

          <div className="mt-4 space-y-3">
            {summary.entries.length === 0 && selectedElite.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-400">
                Select a <strong>Series</strong> in Step 2 and check <strong>Classes</strong> in Step 3 to build this school&apos;s order.
              </div>
            ) : (
              <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
                {summary.entries.map((entry) => (
                  <div
                    key={entry.seriesId}
                    className="rounded-xl border border-teal-200/80 bg-teal-50/40 p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#0A111F]">
                        {entry.seriesName}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeSeriesFromOrder(entry.seriesId)}
                        className="rounded p-0.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        title="Remove Series"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {entry.grades.map((g) => (
                        <span
                          key={g}
                          className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-[#00796B] ring-1 ring-teal-200"
                        >
                          {entry.gradeType === 'level' ? `Level ${g}` : `Class ${g}`}
                        </span>
                      ))}
                    </div>
                    <div className="mt-1.5 text-[10px] font-semibold text-slate-500">
                      {entry.grades.length} {entry.gradeType === 'level' ? 'levels' : 'classes'} •{' '}
                      {entry.chapterCount} chapters
                    </div>
                  </div>
                ))}

                {selectedElite.length > 0 && (
                  <div className="rounded-xl border border-orange-200 bg-orange-50/50 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-[#D95F00]">
                        ELITE Single Content
                      </span>
                      <button
                        type="button"
                        onClick={() => onEliteChange([])}
                        className="rounded p-0.5 text-slate-400 hover:text-red-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {selectedElite.map((id) => {
                        const mod = catalog.eliteModules.find((m) => m.id === id);
                        return (
                          <span
                            key={id}
                            className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold text-[#D95F00] ring-1 ring-orange-200"
                          >
                            {mod?.name || id}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between text-xs font-bold text-slate-600">
              <span>Total Selected</span>
              <span className="text-[#0A111F]">
                {summary.classes} Classes • {summary.chapters} Chapters
              </span>
            </div>

            <button
              type="button"
              disabled={savingSchool || summary.classes === 0}
              onClick={() => onSaveSchool(false)}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-extrabold text-[#0A111F] transition hover:bg-slate-50 disabled:opacity-50"
            >
              Save School Order
            </button>

            <button
              type="button"
              disabled={savingSchool || summary.classes === 0}
              onClick={() => onSaveSchool(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF7A00] to-[#D95F00] px-4 py-3 text-xs font-extrabold text-white shadow transition hover:brightness-110 disabled:opacity-50"
            >
              <Hammer className="h-4 w-4" />
              <span>Save &amp; Download .exe</span>
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
