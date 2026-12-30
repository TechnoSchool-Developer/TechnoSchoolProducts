import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Layers,
  LayoutTemplate,
  PlayCircle,
  Presentation,
  Search,
  Sparkles,
} from 'lucide-react';
import { CatalogData, CatalogGrade, CatalogSeries } from '../types';

interface ProductsBrowserViewProps {
  catalog: CatalogData | null;
}

type ContentTab = 'ppt' | 'video' | 'exam' | 'template';

const REAL_CONTENT_SERIES = new Set(['regular', 'pearl']);

const SERIES_ACCENTS = [
  {
    spine: 'bg-gradient-to-b from-[#009688] to-[#00695C]',
    badge: 'bg-teal-50 text-[#00796B] ring-teal-200',
    icon: 'bg-gradient-to-br from-[#009688] to-[#00796B]',
    borderHover: 'hover:border-[#009688]',
  },
  {
    spine: 'bg-gradient-to-b from-[#FF7A00] to-[#D95F00]',
    badge: 'bg-orange-50 text-[#D95F00] ring-orange-200',
    icon: 'bg-gradient-to-br from-[#FF7A00] to-[#D95F00]',
    borderHover: 'hover:border-[#FF7A00]',
  },
  {
    spine: 'bg-gradient-to-b from-[#1A3350] to-[#112236]',
    badge: 'bg-slate-100 text-[#112236] ring-slate-300',
    icon: 'bg-gradient-to-br from-[#1A3350] to-[#112236]',
    borderHover: 'hover:border-[#112236]',
  },
  {
    spine: 'bg-gradient-to-b from-amber-500 to-amber-600',
    badge: 'bg-amber-50 text-amber-700 ring-amber-200',
    icon: 'bg-gradient-to-br from-amber-500 to-amber-600',
    borderHover: 'hover:border-amber-500',
  },
];

export const ProductsBrowserView: React.FC<ProductsBrowserViewProps> = ({ catalog }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSeries, setSelectedSeries] = useState<CatalogSeries | null>(null);
  const [selectedGrade, setSelectedGrade] = useState<CatalogGrade | null>(null);
  const [selectedChapterIdx, setSelectedChapterIdx] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<ContentTab>('ppt');

  const allSeries = catalog?.series || [];
  const eliteModules = catalog?.eliteModules || [];

  const filteredSeries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allSeries;
    return allSeries.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.grades.some(
          (g) =>
            g.label.toLowerCase().includes(q) ||
            g.chapters.some((ch) => ch.toLowerCase().includes(q))
        )
    );
  }, [allSeries, searchQuery]);

  const filteredElite = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return eliteModules;
    return eliteModules.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.focusArea.toLowerCase().includes(q) ||
        m.chapters.some((ch) => ch.toLowerCase().includes(q))
    );
  }, [eliteModules, searchQuery]);

  const goHome = () => {
    setSelectedSeries(null);
    setSelectedGrade(null);
    setSelectedChapterIdx(null);
  };

  const goSeries = (ser: CatalogSeries) => {
    setSelectedSeries(ser);
    setSelectedGrade(null);
    setSelectedChapterIdx(null);
  };

  const goGrade = (g: CatalogGrade) => {
    setSelectedGrade(g);
    setSelectedChapterIdx(null);
  };

  const goChapter = (idx: number) => {
    setSelectedChapterIdx(idx);
    setActiveTab('ppt');
  };

  if (!catalog) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        Loading ICT Products Catalog...
      </div>
    );
  }

  const chapterTitle =
    selectedGrade && selectedChapterIdx !== null
      ? selectedGrade.chapters[selectedChapterIdx]
      : null;

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb + Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
          {(selectedSeries || selectedGrade || chapterTitle) && (
            <button
              type="button"
              onClick={() => {
                if (selectedChapterIdx !== null) setSelectedChapterIdx(null);
                else if (selectedGrade) setSelectedGrade(null);
                else setSelectedSeries(null);
              }}
              className="mr-1.5 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-700 transition hover:bg-slate-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
          )}

          <button
            type="button"
            onClick={goHome}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 transition ${
              !selectedSeries ? 'bg-teal-50 text-[#00796B]' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            All Products ({allSeries.length})
          </button>

          {selectedSeries && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              <button
                type="button"
                onClick={() => goSeries(selectedSeries)}
                className={`rounded-lg px-2 py-1 transition ${
                  !selectedGrade ? 'bg-teal-50 text-[#00796B]' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {selectedSeries.name}
              </button>
            </>
          )}

          {selectedGrade && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              <button
                type="button"
                onClick={() => goGrade(selectedGrade)}
                className={`rounded-lg px-2 py-1 transition ${
                  selectedChapterIdx === null
                    ? 'bg-orange-50 text-[#D95F00]'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {selectedGrade.label}
              </button>
            </>
          )}

          {chapterTitle !== null && selectedChapterIdx !== null && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
              <span className="rounded-lg bg-teal-50 px-2 py-1 text-[#00796B]">
                Ch {selectedChapterIdx + 1}: {chapterTitle}
              </span>
            </>
          )}
        </div>

        {!selectedSeries && (
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search series, class, or chapter..."
              className="w-full rounded-xl border border-slate-300 py-1.5 pr-3 pl-9 text-xs font-semibold focus:border-[#009688] focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* LEVEL 1: ALL ICT SERIES */}
      {!selectedSeries && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredSeries.map((ser, idx) => {
              const accent = SERIES_ACCENTS[idx % SERIES_ACCENTS.length];
              const totalCh = ser.grades.reduce((sum, g) => sum + g.chapters.length, 0);
              const hasRealContent = REAL_CONTENT_SERIES.has(ser.id.toLowerCase());
              return (
                <button
                  key={ser.id}
                  type="button"
                  onClick={() => goSeries(ser)}
                  className={`group flex overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-xs transition hover:-translate-y-0.5 hover:shadow-md ${accent.borderHover}`}
                >
                  <div className={`w-2.5 shrink-0 ${accent.spine}`} />
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <div className={`flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-xs ${accent.icon}`}>
                          <BookOpen className="h-4.5 w-4.5" />
                        </div>
                        {hasRealContent && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
                            <Sparkles className="h-2.5 w-2.5" />
                            Full Media
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-extrabold text-[#0A111F] group-hover:text-[#00796B]">
                        {ser.name}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-[11px] text-slate-500">
                        {ser.description}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] font-bold">
                      <span className={`rounded-md px-2 py-0.5 ring-1 ${accent.badge}`}>
                        {ser.grades.length} {ser.gradeType === 'level' ? 'Levels' : 'Classes'} • {totalCh} Chs
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[#00796B]">
                        Open <ChevronRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {filteredElite.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-extrabold tracking-wider text-slate-500 uppercase">
                Elite Standalone Modules ({filteredElite.length})
              </h3>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredElite.map((mod) => (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() =>
                      goSeries({
                        id: mod.id,
                        name: mod.name,
                        description: mod.focusArea,
                        gradeType: 'level',
                        grades: [
                          {
                            grade: 1,
                            label: mod.name,
                            levelLabel: mod.levelLabel,
                            focusArea: mod.focusArea,
                            chapters: mod.chapters,
                          },
                        ],
                      })
                    }
                    className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-left shadow-xs transition hover:border-[#009688] hover:shadow-sm"
                  >
                    <div>
                      <div className="text-sm font-extrabold text-[#0A111F]">{mod.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {mod.levelLabel} • {mod.chapters.length} Chapters
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* LEVEL 2: CLASSES INSIDE SELECTED SERIES */}
      {selectedSeries && !selectedGrade && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-teal-200 bg-gradient-to-r from-[#E2F5F2] via-white to-[#FFF6E9] px-6 py-4">
            <h2 className="text-lg font-extrabold text-[#0A111F]">{selectedSeries.name}</h2>
            <p className="mt-0.5 text-xs font-medium text-slate-600">{selectedSeries.description}</p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {selectedSeries.grades.map((g, idx) => {
              const accent = SERIES_ACCENTS[idx % SERIES_ACCENTS.length];
              return (
                <button
                  key={g.grade}
                  type="button"
                  onClick={() => goGrade(g)}
                  className={`group flex overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-xs transition hover:-translate-y-0.5 hover:shadow-md ${accent.borderHover}`}
                >
                  <div className={`w-2.5 shrink-0 ${accent.spine}`} />
                  <div className="flex-1 p-4">
                    <div className="mb-2.5 flex items-center justify-between">
                      <span className={`flex h-9 w-9 items-center justify-center rounded-xl text-sm font-extrabold text-white ${accent.icon}`}>
                        {String(g.grade).padStart(2, '0')}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ring-1 ${accent.badge}`}>
                        {g.levelLabel}
                      </span>
                    </div>
                    <div className="text-base font-extrabold text-[#0A111F]">{g.label}</div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">{g.focusArea}</div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px] font-bold text-[#00796B]">
                      <span>{g.chapters.length} Chapters</span>
                      <span>Open →</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* LEVEL 3: CHAPTERS INSIDE SELECTED CLASS */}
      {selectedSeries && selectedGrade && selectedChapterIdx === null && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-[#E2F5F2] via-white to-[#FFF6E9] px-6 py-4">
            <div className="text-[11px] font-extrabold tracking-wider text-[#00796B] uppercase">
              {selectedSeries.name} • {selectedGrade.levelLabel}
            </div>
            <h2 className="mt-0.5 text-lg font-extrabold text-[#0A111F]">
              {selectedGrade.label} — {selectedGrade.chapters.length} Chapters
            </h2>
            <p className="text-xs text-slate-600">{selectedGrade.focusArea}</p>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {selectedGrade.chapters.map((chTitle, idx) => (
              <button
                key={`${selectedGrade.grade}-${idx}`}
                type="button"
                onClick={() => goChapter(idx)}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#009688] hover:shadow-md"
              >
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-xs font-extrabold text-[#00796B] ring-1 ring-teal-200">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      Chapter {idx + 1}
                    </div>
                    <h3 className="text-sm font-extrabold text-[#0A111F] group-hover:text-[#00796B]">
                      {chTitle}
                    </h3>
                  </div>
                </div>
                <div className="mt-3.5 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5">
                  <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-[#00796B]">
                    <Presentation className="h-3 w-3" /> Teaching Aid
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-[#112236]">
                    <PlayCircle className="h-3 w-3" /> CBT
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-orange-50 px-2 py-0.5 text-[10px] font-bold text-[#D95F00]">
                    <ClipboardCheck className="h-3 w-3" /> Practice Test
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                    <LayoutTemplate className="h-3 w-3" /> Templates
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* LEVEL 4: CHAPTER CONTENT VIEW */}
      {selectedSeries && selectedGrade && selectedChapterIdx !== null && chapterTitle !== null && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-gradient-to-r from-[#E2F5F2] via-white to-[#FFF6E9] px-6 py-5">
            <div className="text-[11px] font-extrabold tracking-wider text-[#00796B] uppercase">
              {selectedSeries.name} • {selectedGrade.label} • Chapter {selectedChapterIdx + 1}
            </div>
            <h2 className="mt-1 text-xl font-extrabold text-[#0A111F]">{chapterTitle}</h2>
          </div>

          {/* 4 Content Tabs matching Offline App */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { id: 'ppt' as const, label: 'Teaching Aid', icon: Presentation, active: 'bg-[#009688] text-white' },
              { id: 'video' as const, label: 'CBT', icon: PlayCircle, active: 'bg-[#112236] text-white' },
              { id: 'exam' as const, label: 'Practice Test', icon: ClipboardCheck, active: 'bg-[#F36F00] text-white' },
              { id: 'template' as const, label: 'Templates', icon: LayoutTemplate, active: 'bg-amber-500 text-white' },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-xs font-extrabold transition ${
                    isActive
                      ? `${tab.active} border-transparent shadow-md`
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Active Tab Details Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-[#00796B]">
                {activeTab === 'ppt' && <Presentation className="h-7 w-7" />}
                {activeTab === 'video' && <PlayCircle className="h-7 w-7 text-[#112236]" />}
                {activeTab === 'exam' && <ClipboardCheck className="h-7 w-7 text-[#F36F00]" />}
                {activeTab === 'template' && <FileText className="h-7 w-7 text-amber-600" />}
              </div>
              <h3 className="text-base font-extrabold text-[#0A111F]">
                {activeTab === 'ppt' && `${chapterTitle} — Teaching Aid (.ppsx)`}
                {activeTab === 'video' && `${chapterTitle} — CBT Video Tutorial`}
                {activeTab === 'exam' && `${chapterTitle} — Practice Test`}
                {activeTab === 'template' && `${chapterTitle} — Classroom Templates`}
              </h3>
              <p className="max-w-lg text-xs leading-relaxed text-slate-500">
                {REAL_CONTENT_SERIES.has(selectedSeries.id.toLowerCase()) ? (
                  <>
                    This module is included in the offline <strong>_App</strong> package for{' '}
                    <strong>{selectedSeries.name}</strong> ({selectedGrade.label}). Open it inside
                    the desktop app to present slides, play `.mp4` videos with smartboard tools,
                    take interactive practice tests, or open `.docx` worksheets.
                  </>
                ) : (
                  <>
                    Catalog entry ready for ordering under <strong>{selectedSeries.name}</strong> (
                    {selectedGrade.label}). Attach custom Exam JSONs per school from the{' '}
                    <strong>Schools</strong> page.
                  </>
                )}
              </p>
              <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-[11px] font-bold text-[#00796B] ring-1 ring-teal-200">
                <Sparkles className="h-3.5 w-3.5 text-[#FF7A00]" />
                {REAL_CONTENT_SERIES.has(selectedSeries.id.toLowerCase())
                  ? 'Offline Media Ready'
                  : 'Orderable Catalog Series'}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
