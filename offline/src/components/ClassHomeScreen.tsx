import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Cpu,
  Layers,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import bannerBooksImg from '../assets/banner-books-ict.jpg';
import { ClassItem, SchoolConfig } from '../types/curriculum';
import { FloatingDoodles } from './FloatingDoodles';
import { TechnoBuddy } from './TechnoBuddy';
import { ModeArtwork } from './ModeArtwork';
import { playPop } from '../utils/sounds';
import { ALL_STICKERS, getEarnedStickers } from '../utils/stickers';

interface ClassHomeScreenProps {
  curriculum: ClassItem[];
  schoolConfig?: SchoolConfig | null;
  onSelectClass: (cls: ClassItem) => void;
}

const BOOK_THEMES = [
  {
    spine: 'bg-gradient-to-b from-[#009688] to-[#00695C]',
    emblem: 'bg-gradient-to-br from-[#009688] to-[#00796B] text-white shadow-teal-600/25',
    ribbon: 'bg-[#009688] text-white',
    coverWash: 'from-white via-white to-teal-50/50',
    ctaText: 'text-[#00796B]',
    borderHover: 'hover:border-[#009688]/60',
  },
  {
    spine: 'bg-gradient-to-b from-[#FF7A00] to-[#D95F00]',
    emblem: 'bg-gradient-to-br from-[#FF7A00] to-[#D95F00] text-white shadow-orange-500/25',
    ribbon: 'bg-[#F36F00] text-white',
    coverWash: 'from-white via-white to-orange-50/50',
    ctaText: 'text-[#D95F00]',
    borderHover: 'hover:border-[#FF7A00]/60',
  },
  {
    spine: 'bg-gradient-to-b from-[#1A3350] to-[#112236]',
    emblem: 'bg-gradient-to-br from-[#1A3350] to-[#112236] text-white shadow-slate-900/25',
    ribbon: 'bg-[#112236] text-white',
    coverWash: 'from-white via-white to-slate-100/60',
    ctaText: 'text-[#112236]',
    borderHover: 'hover:border-[#112236]/50',
  },
];

export const ClassHomeScreen: React.FC<ClassHomeScreenProps> = ({
  curriculum,
  schoolConfig,
  onSelectClass,
}) => {
  const [levelFilter, setLevelFilter] = useState<'All' | 'Primary' | 'Middle' | 'Senior'>('All');
  const [seriesFilter, setSeriesFilter] = useState<string>('All');

  const uniqueSeries = Array.from(
    new Set(curriculum.map((c) => c.seriesName).filter((s): s is string => Boolean(s)))
  );

  const filteredClasses = curriculum.filter((cls) => {
    const levelMatch = levelFilter === 'All' ? true : cls.levelLabel === levelFilter;
    const seriesMatch = seriesFilter === 'All' ? true : cls.seriesName === seriesFilter;
    return levelMatch && seriesMatch;
  });

  const totalChapters = curriculum.reduce((sum, cls) => sum + cls.chapters.length, 0);

  return (
    <div className="animate-fade-slide-up mx-auto flex max-w-[1420px] flex-col gap-5 px-4 py-5 sm:px-6 lg:px-8">
      {/* Creative Library Hero Banner */}
      <section className="relative shrink-0 overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-r from-[#E2F5F2] via-[#FFFBF5] to-[#FFF6E9] px-6 py-6 text-[#0A111F] shadow-sm">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-1.5 bg-gradient-to-b from-[#009688] via-[#00C2CB] to-[#FF7A00]" />
        <FloatingDoodles className="z-[5]" />
        {/* Gliding Paper Plane */}
        <svg
          viewBox="0 0 28 28"
          className="animate-plane-glide pointer-events-none absolute top-4 left-4 z-10 hidden h-6 w-6 text-[#FF7A00] md:block"
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M25.5 3.5L2.5 12.2l7.8 3.1 2.4 7.7 4.4-5.1 5.6 3.6L25.5 3.5zm-4.1 3.7l-9.1 7.1-5.1-2 14.2-5.1z" />
        </svg>

        {/* Seamless Edge-to-Edge Books & Laptop Illustration */}
        <div
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-[340px] md:block lg:w-[400px]"
          style={{
            maskImage: 'linear-gradient(to left, rgba(0,0,0,1) 58%, rgba(0,0,0,0) 100%)',
            WebkitMaskImage: 'linear-gradient(to left, rgba(0,0,0,1) 58%, rgba(0,0,0,0) 100%)',
          }}
        >
          <img
            src={bannerBooksImg}
            alt="TechnoSchool Digital Bookshelf"
            className="h-full w-full scale-105 object-cover object-center mix-blend-multiply"
          />
        </div>

        <div className="relative z-10 flex items-center justify-between gap-6">
          <div className="min-w-0 max-w-2xl flex-1 space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-[11px] font-extrabold tracking-wider text-[#00796B] uppercase shadow-xs ring-1 ring-teal-200/90">
              <Sparkles className="h-3 w-3 text-[#FF7A00]" />
              <span>{schoolConfig?.schoolName || 'TechnoSchool Digital Library'}</span>
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight text-[#0A111F] sm:text-3xl">
              Education <span className="text-[#009688]">Redefined</span>
            </h1>

            <div className="flex flex-wrap items-center gap-3 pt-0.5 text-xs font-bold text-slate-600">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 px-2.5 py-1 shadow-xs ring-1 ring-slate-200/80">
                <BookOpen className="h-3.5 w-3.5 text-[#009688]" />
                {curriculum.length} {curriculum.length === 1 ? 'Book / Class' : 'Books / Classes'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 px-2.5 py-1 shadow-xs ring-1 ring-slate-200/80">
                <Cpu className="h-3.5 w-3.5 text-[#F36F00]" />
                {totalChapters} Chapters
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 px-2.5 py-1 shadow-xs ring-1 ring-slate-200/80">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                NEP 2020 &amp; NCF 2023
              </span>
            </div>

            <div className="pt-1">
              <TechnoBuddy mood="wave" size="sm" message="Pick a book to begin!" />
            </div>
          </div>

          {/* Middle 4 Mini 3D Mode Preview Cards */}
          <div className="hidden grid-cols-2 gap-2.5 xl:grid xl:mr-[260px]">
            {(
              [
                { mode: 'ppt', label: 'Teaching Aid', ring: 'border-teal-200/90 text-[#00796B]' },
                { mode: 'video', label: 'CBT Video', ring: 'border-sky-200/90 text-[#112236]' },
                { mode: 'exam', label: 'Practice Test', ring: 'border-orange-200/90 text-[#D95F00]' },
                { mode: 'template', label: 'Templates', ring: 'border-amber-200/90 text-amber-700' },
              ] as const
            ).map((card) => (
              <div
                key={card.mode}
                className={`book-fun-hover flex w-[132px] flex-col overflow-hidden rounded-2xl border-2 bg-white/95 p-1.5 shadow-sm backdrop-blur-xs ${card.ring}`}
              >
                <div className="overflow-hidden rounded-xl">
                  <ModeArtwork mode={card.mode} className="h-[60px] w-full" />
                </div>
                <span className="pt-1 text-center text-[10px] font-extrabold">
                  {card.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Toolbar: Step Indicator + Level / Series Filters */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="rounded-lg bg-[#009688] px-2.5 py-1 text-xs font-extrabold text-white shadow-xs">
            Step 1 of 3
          </span>
          <h2 className="text-base font-extrabold text-[#112236] sm:text-lg">
            Choose Your Class Book
          </h2>
        </div>

        {curriculum.length > 1 && (
          <div className="flex flex-wrap items-center gap-2">
            {uniqueSeries.length > 1 && (
              <div className="flex items-center gap-1 rounded-xl bg-white p-1 shadow-xs ring-1 ring-slate-200/80">
                <button
                  type="button"
                  onClick={() => setSeriesFilter('All')}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                    seriesFilter === 'All'
                      ? 'bg-[#009688] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  All Series
                </button>
                {uniqueSeries.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSeriesFilter(s)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      seriesFilter === s
                        ? 'bg-[#009688] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-1 rounded-xl bg-white p-1 shadow-xs ring-1 ring-slate-200/80">
              {(['All', 'Primary', 'Middle', 'Senior'] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setLevelFilter(level)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    levelFilter === level
                      ? 'bg-[#112236] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-[#112236]'
                  }`}
                >
                  {level === 'All' ? 'All' : level}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 3D Hardcover Textbook Bookshelf Grouped by Series */}
      <div className="space-y-7">
        {Array.from(
          filteredClasses.reduce((map, cls) => {
            const raw = (cls.seriesName || 'REGULAR').trim().toUpperCase().replace(/\s+SERIES$/i, '');
            if (!map.has(raw)) map.set(raw, []);
            map.get(raw)!.push(cls);
            return map;
          }, new Map<string, ClassItem[]>())
        ).map(([seriesLabel, items], gIdx) => {
          const theme = BOOK_THEMES[gIdx % BOOK_THEMES.length];
          return (
            <section key={seriesLabel} className="space-y-3.5">
              {/* Separate Clear Series Header */}
              <div className="flex items-center gap-2.5 border-b border-slate-200/80 pb-2.5">
                <span className={`h-3 w-3 rounded-full ${theme.ribbon}`} />
                <h3 className="text-base font-extrabold tracking-tight text-[#112236] sm:text-lg">
                  {seriesLabel}
                </h3>
                <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-slate-500 ring-1 ring-slate-200">
                  {items.length} {items.length === 1 ? 'Class' : 'Classes'}
                </span>
              </div>

              <div className="grid grid-cols-1 items-start gap-5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
                {items
                  .slice()
                  .sort((a, b) => a.number - b.number)
                  .map((cls, idx) => {
                    const bookNum = String(cls.number).padStart(2, '0');
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => {
                          playPop();
                          onSelectClass(cls);
                        }}
                        style={{ animationDelay: `${Math.min(idx * 40, 320)}ms` }}
                        className={`book-card book-fun-hover animate-fade-slide-up group flex h-44 w-full overflow-hidden border border-slate-200/90 bg-gradient-to-br text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009688] ${theme.coverWash} ${theme.borderHover}`}
                      >
                        {/* Left Colored Book Spine with Stitched Groove */}
                        <div className={`relative w-3.5 shrink-0 ${theme.spine}`}>
                          <div className="book-spine-groove absolute inset-0" />
                        </div>

                        {/* Book Cover Content */}
                        <div className="relative flex min-w-0 flex-1 flex-col justify-between p-4 pr-3.5">
                          {/* Top-Right Ribbon Bookmark */}
                          <div
                            className={`bookmark-ribbon absolute top-0 right-3.5 px-2 pt-1.5 pb-2.5 text-[9px] font-extrabold tracking-wider uppercase shadow-sm ${theme.ribbon}`}
                          >
                            {cls.levelLabel}
                          </div>

                          {/* Subtle Watermark Open Book Icon */}
                          <BookOpen className="pointer-events-none absolute -right-3 -bottom-3 h-20 w-20 rotate-[-10deg] text-slate-900/[0.035] transition-transform duration-300 group-hover:scale-110 group-hover:rotate-[-4deg]" />

                          <div className="relative">
                            <div
                              className={`mb-3 inline-flex h-11 w-11 items-center justify-center rounded-xl text-sm font-extrabold shadow-md transition-transform duration-200 group-hover:scale-105 ${theme.emblem}`}
                            >
                              {bookNum}
                            </div>

                            <h4 className="text-lg font-extrabold tracking-tight text-[#112236]">
                              {cls.name}
                            </h4>
                          </div>

                          <div className="relative flex items-center justify-between border-t border-dashed border-slate-200 pt-2.5">
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
                              <Layers className="h-3.5 w-3.5 text-slate-400" />
                              {cls.chapters.length} Chs
                            </span>

                            <span
                              className={`inline-flex items-center gap-1 text-xs font-extrabold transition-transform group-hover:translate-x-1 ${theme.ctaText}`}
                            >
                              <span>Open</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}

                {/* Fill trailing empty slot on 5-col grid with cheerful Sticker Book card */}
                {items.length % 5 !== 0 && (
                  <button
                    type="button"
                    onClick={() => window.dispatchEvent(new Event('techno:open-stickers'))}
                    className="book-card book-fun-hover group flex h-44 w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-amber-300 bg-gradient-to-br from-amber-50 via-white to-orange-50/70 p-4 text-center shadow-xs transition hover:border-amber-400"
                    title="Open My Sticker Book"
                  >
                    <TechnoBuddy mood="cheer" size="sm" />
                    <div className="text-sm font-extrabold text-[#112236]">My Sticker Book</div>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-700 ring-1 ring-amber-200">
                      {getEarnedStickers().length} / {ALL_STICKERS.length} Unlocked
                    </span>
                  </button>
                )}

                {/* Wide Welcome Tip Card when shelf has only 1–2 classes */}
                {items.length <= 2 && (
                  <div
                    className={`hidden h-44 flex-col justify-between rounded-2xl border border-teal-200/80 bg-gradient-to-r from-[#E6F7F5] via-white to-[#FFF6E9] p-5 shadow-xs lg:flex ${
                      items.length === 1 ? 'lg:col-span-3' : 'lg:col-span-2'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#00796B] uppercase ring-1 ring-teal-200">
                          <Sparkles className="h-3 w-3 text-[#FF7A00]" />
                          Ready to Learn
                        </span>
                        <h4 className="mt-2 text-lg font-extrabold text-[#0A111F]">
                          Jump straight into {items[0].name}
                        </h4>
                        <p className="mt-0.5 text-xs font-medium text-slate-600">
                          Open presentations, watch CBT videos with drawing tools, complete quizzes &amp; earn trophy stickers!
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playPop();
                          onSelectClass(items[0]);
                        }}
                        className="shimmer-btn jelly-btn inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#009688] to-[#00796B] px-5 py-2.5 text-xs font-extrabold text-white shadow-md shadow-teal-600/20"
                      >
                        <span>Start {items[0].name}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-slate-500">
                      <span className="rounded-lg bg-white px-2.5 py-1 ring-1 ring-slate-200">
                        4 Activity Modes
                      </span>
                      <span className="rounded-lg bg-white px-2.5 py-1 ring-1 ring-slate-200">
                        Smartboard Drawing Tools
                      </span>
                      <span className="rounded-lg bg-white px-2.5 py-1 ring-1 ring-slate-200">
                        100% Offline Ready
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="shelf-rail mt-3 hidden lg:block" />
            </section>
          );
        })}

        {/* Bottom Explore 4 Activity Modes Showcase (fills open desk space cleanly on small selections) */}
        {curriculum.length <= 5 && curriculum[0] && (
          <section className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold tracking-tight text-[#0A111F]">
                Explore Classroom Activities
              </h3>
              <span className="text-xs font-bold text-slate-400">
                Inside every chapter of {curriculum[0].name}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  {
                    mode: 'ppt',
                    title: 'Teaching Aid',
                    subtitle: 'Interactive Slides',
                    border: 'border-teal-200 hover:border-[#009688]',
                    badge: 'bg-teal-50 text-[#00796B]',
                  },
                  {
                    mode: 'video',
                    title: 'CBT Video',
                    subtitle: 'Watch & Draw Tools',
                    border: 'border-sky-200 hover:border-[#112236]',
                    badge: 'bg-sky-50 text-[#112236]',
                  },
                  {
                    mode: 'exam',
                    title: 'Practice Test',
                    subtitle: 'Fun Quizzes & Stars',
                    border: 'border-orange-200 hover:border-[#FF7A00]',
                    badge: 'bg-orange-50 text-[#D95F00]',
                  },
                  {
                    mode: 'template',
                    title: 'Templates',
                    subtitle: 'Ready Worksheets',
                    border: 'border-amber-200 hover:border-amber-500',
                    badge: 'bg-amber-50 text-amber-700',
                  },
                ] as const
              ).map((card) => (
                <button
                  key={card.mode}
                  type="button"
                  onClick={() => {
                    playPop();
                    onSelectClass(curriculum[0]);
                  }}
                  className={`book-fun-hover group flex flex-col overflow-hidden rounded-3xl border-2 bg-white p-2.5 text-left shadow-sm transition hover:shadow-lg ${card.border}`}
                >
                  <div className="overflow-hidden rounded-2xl">
                    <ModeArtwork mode={card.mode} className="h-36 w-full transition-transform duration-300 group-hover:scale-105" />
                  </div>
                  <div className="flex items-center justify-between px-2 pt-3 pb-1">
                    <div>
                      <div className="text-sm font-extrabold text-[#0A111F]">{card.title}</div>
                      <div className="text-[11px] font-medium text-slate-500">{card.subtitle}</div>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${card.badge}`}>
                      Open →
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
