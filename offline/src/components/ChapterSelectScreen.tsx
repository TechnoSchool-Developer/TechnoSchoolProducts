import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  LayoutTemplate,
  PlayCircle,
  Presentation,
  Search,
} from 'lucide-react';
import { AppMode, ChapterItem, ClassItem } from '../types/curriculum';
import { getChapterTopicIcon } from '../utils/chapterIcon';

interface ChapterSelectScreenProps {
  selectedClass: ClassItem;
  onSelectChapter: (chapter: ChapterItem, initialMode?: AppMode) => void;
  onBack: () => void;
}

const ACCENT_PALETTES = [
  {
    strip: 'from-[#009688] to-[#00BFA5]',
    iconBg: 'bg-teal-50 text-[#00796B] ring-teal-200/80',
    badge: 'bg-teal-50 text-[#00796B] ring-teal-200/70',
    hoverBorder: 'hover:border-[#009688]/70',
  },
  {
    strip: 'from-[#FF7A00] to-[#FFB74D]',
    iconBg: 'bg-orange-50 text-[#D95F00] ring-orange-200/80',
    badge: 'bg-orange-50 text-[#D95F00] ring-orange-200/70',
    hoverBorder: 'hover:border-[#FF7A00]/70',
  },
  {
    strip: 'from-[#112236] to-[#2B527A]',
    iconBg: 'bg-slate-100 text-[#112236] ring-slate-200',
    badge: 'bg-slate-100 text-[#112236] ring-slate-200/80',
    hoverBorder: 'hover:border-[#112236]/50',
  },
  {
    strip: 'from-amber-500 to-yellow-400',
    iconBg: 'bg-amber-50 text-amber-700 ring-amber-200/80',
    badge: 'bg-amber-50 text-amber-700 ring-amber-200/70',
    hoverBorder: 'hover:border-amber-400/80',
  },
];

export const ChapterSelectScreen: React.FC<ChapterSelectScreenProps> = ({
  selectedClass,
  onSelectChapter,
  onBack,
}) => {
  const [query, setQuery] = useState('');

  const chapters = selectedClass.chapters.filter((ch) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      ch.title.toLowerCase().includes(q) ||
      ch.subject.toLowerCase().includes(q) ||
      ch.description.toLowerCase().includes(q)
    );
  });

  return (
    <div className="animate-fade-slide-up mx-auto flex h-full max-w-7xl flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
      {/* Open-Textbook Header Banner */}
      <div className="relative shrink-0 overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-r from-[#E0F5F3] via-white to-[#FFF4E6] px-5 py-4 shadow-sm sm:px-6">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-[#009688] via-[#00C2CB] to-[#FF7A00]" />
        <BookOpen className="pointer-events-none absolute -right-4 -bottom-6 h-32 w-32 rotate-[-12deg] text-[#009688]/[0.07]" />

        <div className="relative flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={onBack}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs transition hover:border-[#009688]/50 hover:text-[#00796B]"
              title="Back to Classes"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#009688] to-[#00796B] text-white shadow-md sm:flex">
              <BookOpen className="h-5 w-5" />
            </div>

            <div>
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-[#112236] px-2.5 py-0.5 text-[11px] font-extrabold text-white">
                  {selectedClass.name}
                </span>
                <span className="rounded-md bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#00796B] ring-1 ring-teal-200">
                  {selectedClass.levelLabel} Level
                </span>
                <span className="rounded-md bg-orange-50 px-2 py-0.5 text-[11px] font-extrabold text-[#D95F00] ring-1 ring-orange-200">
                  Step 2 of 3
                </span>
              </div>
              <h1 className="text-xl font-extrabold tracking-tight text-[#112236] sm:text-2xl">
                Table of Contents
              </h1>
            </div>
          </div>

          {/* Library Search Input */}
          <div className="relative w-full md:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search chapters..."
              className="w-full rounded-xl border border-slate-200 bg-white/95 py-2.5 pr-4 pl-10 text-sm font-medium text-slate-900 shadow-xs transition placeholder:text-slate-400 focus:border-[#009688] focus:ring-2 focus:ring-[#009688]/20 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Workbook Chapter Cards Grid */}
      <div className="grid flex-1 grid-cols-1 content-start gap-4 md:grid-cols-2 lg:grid-cols-3">
        {chapters.map((chapter, idx) => {
          const palette = ACCENT_PALETTES[idx % ACCENT_PALETTES.length];
          return (
            <div
              key={chapter.id}
              role="button"
              tabIndex={0}
              onClick={() => onSelectChapter(chapter)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectChapter(chapter);
                }
              }}
              style={{ animationDelay: `${Math.min(idx * 35, 280)}ms` }}
              className={`animate-fade-slide-up group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white pt-1.5 text-left shadow-sm transition-all duration-200 hover:-translate-y-1.5 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009688] ${palette.hoverBorder}`}
            >
              {/* Top Color-Coded Workbook Binding Strip */}
              <div className={`absolute top-0 right-0 left-0 h-1.5 bg-gradient-to-r ${palette.strip}`} />

              {/* Decorative subtle watermark page number */}
              <span className="pointer-events-none absolute top-3 right-4 font-extrabold text-[44px] leading-none text-slate-100 select-none transition-colors group-hover:text-teal-50">
                {String(chapter.number).padStart(2, '0')}
              </span>

              <div className="relative p-5 pb-4">
                <div className="mb-3.5 flex items-center gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 transition-transform duration-200 group-hover:scale-110 ${palette.iconBg}`}
                  >
                    {getChapterTopicIcon(chapter.title, 'h-5 w-5')}
                  </div>
                  <div className="min-w-0">
                    <span
                      className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-extrabold tracking-wider uppercase ring-1 ${palette.badge}`}
                    >
                      Chapter {String(chapter.number).padStart(2, '0')}
                    </span>
                    <div className="mt-0.5 truncate text-[11px] font-semibold text-slate-400">
                      {(() => {
                        const t = chapter.title.toLowerCase();
                        if (t.includes('paint') || t.includes('draw') || t.includes('brush') || t.includes('color') || t.includes('tux')) return 'Art & Drawing';
                        if (t.includes('word') || t.includes('document') || t.includes('edit') || t.includes('format') || t.includes('text')) return 'Documents & Editing';
                        if (t.includes('collage') || t.includes('photo') || t.includes('media') || t.includes('image')) return 'Media & Creativity';
                        if (t.includes('powerpoint') || t.includes('slide') || t.includes('presentation')) return 'Presentations';
                        if (t.includes('excel') || t.includes('sheet') || t.includes('calc') || t.includes('data')) return 'Spreadsheets & Data';
                        if (t.includes('internet') || t.includes('web') || t.includes('html') || t.includes('mail')) return 'Web & Internet';
                        if (t.includes('python') || t.includes('scratch') || t.includes('code') || t.includes('program') || t.includes('logic')) return 'Coding & Logic';
                        if (t.includes('keyboard') || t.includes('mouse') || t.includes('part') || t.includes('hardware')) return 'Computer Basics';
                        if (t.includes('screen saver') || t.includes('desktop') || t.includes('window')) return 'Windows & Desktop';
                        if (t.includes('file') || t.includes('folder') || t.includes('manage')) return 'Files & Organization';
                        if (t.includes('tool') || t.includes('explor') || t.includes('start')) return 'Hands-On Skills';
                        return chapter.subject && chapter.subject !== 'Desktop Customization'
                          ? chapter.subject
                          : 'ICT Chapter';
                      })()}
                    </div>
                  </div>
                </div>

                <h2 className="pr-8 text-[17px] leading-snug font-extrabold text-[#112236] transition-colors group-hover:text-[#00796B]">
                  {chapter.title}
                </h2>
              </div>

              {/* Sticky-Note Index Tab Footer (Direct-Redirect Buttons) */}
              <div className="flex items-center justify-between gap-2 border-t border-dashed border-slate-200/90 bg-slate-50/60 px-4 py-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {chapter.ppt.available && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectChapter(chapter, 'ppt');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-2 py-1 text-[10px] font-bold text-[#00796B] ring-1 ring-teal-200/80 transition hover:-translate-y-0.5 hover:bg-[#009688] hover:text-white"
                      title="Open Teaching Aid"
                    >
                      <Presentation className="h-3 w-3" />
                      Teaching Aid
                    </button>
                  )}
                  {chapter.video.available && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectChapter(chapter, 'video');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold text-[#112236] ring-1 ring-slate-200 transition hover:-translate-y-0.5 hover:bg-[#112236] hover:text-white"
                      title="Open CBT"
                    >
                      <PlayCircle className="h-3 w-3" />
                      CBT
                    </button>
                  )}
                  {chapter.exam.available && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectChapter(chapter, 'exam');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-orange-50 px-2 py-1 text-[10px] font-bold text-[#D95F00] ring-1 ring-orange-200/80 transition hover:-translate-y-0.5 hover:bg-[#FF7A00] hover:text-white"
                      title="Open Practice Test"
                    >
                      <ClipboardCheck className="h-3 w-3" />
                      Test
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectChapter(chapter, 'template');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-[10px] font-bold text-amber-700 ring-1 ring-amber-200/80 transition hover:-translate-y-0.5 hover:bg-amber-500 hover:text-white"
                    title="Open Templates"
                  >
                    <LayoutTemplate className="h-3 w-3" />
                    Templates
                  </button>
                </div>

                <span className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold text-[#009688] transition-transform group-hover:translate-x-1">
                  <span>Open</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {chapters.length === 0 && (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <BookOpen className="mx-auto mb-3 h-10 w-10 text-slate-400" />
          <p className="font-semibold text-slate-700">
            No chapters match &quot;{query}&quot;.
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="mt-3 rounded-xl bg-[#009688] px-4 py-2 text-xs font-bold text-white"
          >
            Clear Search
          </button>
        </div>
      )}
    </div>
  );
};
