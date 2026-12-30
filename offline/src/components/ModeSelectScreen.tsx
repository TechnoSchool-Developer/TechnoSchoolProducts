import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ClipboardCheck,
  LayoutTemplate,
  PlayCircle,
  Presentation,
  Sparkles,
} from 'lucide-react';
import { AppMode, ChapterItem, ClassItem } from '../types/curriculum';
import { getChapterTopicIcon } from '../utils/chapterIcon';

interface ModeSelectScreenProps {
  selectedClass: ClassItem;
  chapter: ChapterItem;
  onSelectMode: (mode: AppMode) => void;
  onBack: () => void;
}

export const ModeSelectScreen: React.FC<ModeSelectScreenProps> = ({
  selectedClass,
  chapter,
  onSelectMode,
  onBack,
}) => {
  const options: Array<{
    mode: AppMode;
    title: string;
    subtitle: string;
    cta: string;
    available: boolean;
    icon: React.ReactNode;
    motif: 'ppt' | 'video' | 'exam' | 'template';
    topBar: string;
    headerWash: string;
    patternClass: string;
    iconGradient: string;
    badgeBg: string;
    hoverRing: string;
    btnClass: string;
    tabColor: string;
  }> = [
    {
      mode: 'ppt',
      title: 'Teaching Aid',
      subtitle: 'Slides & .ppsx',
      cta: 'Open',
      available: chapter.ppt.available,
      icon: <Presentation className="h-8 w-8 text-white" />,
      motif: 'ppt',
      topBar: 'from-[#009688] to-[#26A69A]',
      headerWash: 'from-teal-50/95 via-teal-50/40 to-white',
      patternClass: 'pattern-chalk',
      iconGradient: 'from-[#009688] to-[#00796B]',
      badgeBg: 'bg-white text-[#00796B] ring-teal-200',
      hoverRing: 'hover:border-[#009688]/70 hover:shadow-teal-900/15',
      btnClass: 'bg-[#009688] hover:bg-[#00796B] text-white shadow-teal-600/25',
      tabColor: 'bg-[#009688]',
    },
    {
      mode: 'video',
      title: 'CBT',
      subtitle: 'Computer Based Tutorial',
      cta: 'Open',
      available: chapter.video.available,
      icon: <PlayCircle className="h-8 w-8 text-white" />,
      motif: 'video',
      topBar: 'from-[#112236] to-[#009688]',
      headerWash: 'from-slate-100/95 via-slate-50/50 to-white',
      patternClass: 'pattern-screen',
      iconGradient: 'from-[#112236] to-[#1E3A5F]',
      badgeBg: 'bg-white text-[#112236] ring-slate-300',
      hoverRing: 'hover:border-[#112236]/60 hover:shadow-slate-900/15',
      btnClass: 'bg-[#112236] hover:bg-[#1a3350] text-white shadow-slate-900/25',
      tabColor: 'bg-[#112236]',
    },
    {
      mode: 'exam',
      title: 'Practice Test',
      subtitle: 'Assessment',
      cta: 'Start',
      available: chapter.exam.available,
      icon: <ClipboardCheck className="h-8 w-8 text-white" />,
      motif: 'exam',
      topBar: 'from-[#F36F00] to-[#FB923C]',
      headerWash: 'from-orange-50/95 via-orange-50/40 to-white',
      patternClass: 'pattern-ruled',
      iconGradient: 'from-[#F36F00] to-[#D95F00]',
      badgeBg: 'bg-white text-[#D95F00] ring-orange-200',
      hoverRing: 'hover:border-[#F36F00]/70 hover:shadow-orange-900/15',
      btnClass: 'bg-[#F36F00] hover:bg-[#D95F00] text-white shadow-orange-500/25',
      tabColor: 'bg-[#F36F00]',
    },
    {
      mode: 'template',
      title: 'Templates',
      subtitle: 'Starter Kit',
      cta: 'Open',
      available: chapter.template?.available ?? false,
      icon: <LayoutTemplate className="h-8 w-8 text-white" />,
      motif: 'template',
      topBar: 'from-amber-500 to-yellow-400',
      headerWash: 'from-amber-50/95 via-amber-50/40 to-white',
      patternClass: 'pattern-chalk',
      iconGradient: 'from-amber-500 to-amber-600',
      badgeBg: 'bg-white text-amber-700 ring-amber-200',
      hoverRing: 'hover:border-amber-400/80 hover:shadow-amber-900/15',
      btnClass: 'bg-amber-500 hover:bg-amber-600 text-white shadow-amber-500/25',
      tabColor: 'bg-amber-500',
    },
  ];

  return (
    <div className="animate-fade-slide-up mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Ruled-Notebook Chapter Banner */}
      <div className="relative shrink-0 overflow-hidden rounded-2xl border border-slate-200/90 bg-gradient-to-r from-[#E0F5F3] via-white to-[#FFF3E6] px-6 py-5 text-[#0A111F] shadow-sm">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b from-[#009688] via-[#00C2CB] to-[#FF7A00]" />
        <div className="pointer-events-none absolute right-6 top-1/2 -translate-y-1/2 text-[#009688]/[0.08]">
          {getChapterTopicIcon(chapter.title, 'h-24 w-24')}
        </div>

        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBack}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs transition hover:border-[#009688]/50 hover:text-[#00796B]"
              title="Back to Chapters"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-[#00796B] shadow-sm ring-1 ring-teal-200/80 sm:flex">
              {getChapterTopicIcon(chapter.title, 'h-6 w-6')}
            </div>

            <div>
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-[#009688] px-2.5 py-0.5 text-xs font-extrabold text-white">
                  {selectedClass.name}
                </span>
                <span className="rounded-md bg-white px-2.5 py-0.5 text-xs font-bold text-[#00796B] ring-1 ring-teal-200">
                  Chapter {String(chapter.number).padStart(2, '0')}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#D95F00]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Step 3 of 3
                </span>
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#0A111F] sm:text-3xl">
                {chapter.title}
              </h1>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Tactile School-Tool Cards */}
      <div className="grid grid-cols-1 items-start gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {options.map((opt, idx) => (
          <div
            key={opt.mode}
            style={{ animationDelay: `${idx * 65}ms` }}
            className="animate-fade-slide-up relative pt-3"
          >
            {/* Subtle Folder / Index Tab protruding on top */}
            <div
              className={`absolute top-0 left-6 h-4 w-20 rounded-t-xl opacity-90 ${opt.tabColor} ${
                !opt.available ? 'opacity-35' : ''
              }`}
            />

            <button
              type="button"
              disabled={!opt.available}
              onClick={() => onSelectMode(opt.mode)}
              className={`group relative flex w-full flex-col overflow-hidden rounded-3xl border-2 border-slate-200/90 bg-white text-left shadow-sm transition-all duration-200 hover:-translate-y-2 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009688] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-sm ${opt.hoverRing}`}
            >
              {/* Top School-Themed Patterned Visual Header */}
              <div className={`relative bg-gradient-to-br p-6 pb-5 ${opt.headerWash} ${opt.patternClass}`}>
                <div className={`absolute top-0 right-0 left-0 h-1.5 bg-gradient-to-r ${opt.topBar}`} />

                <div className="mb-5 flex items-start justify-between gap-2">
                  <div
                    className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br shadow-lg transition-transform duration-200 group-hover:scale-110 group-hover:rotate-[-3deg] ${opt.iconGradient} ${
                      opt.mode === 'video' && opt.available ? 'animate-play-pulse' : ''
                    }`}
                  >
                    {opt.icon}
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold shadow-xs ring-1 ${opt.badgeBg}`}
                  >
                    {opt.subtitle}
                  </span>
                </div>

                <h2 className="text-xl font-extrabold tracking-tight text-[#112236]">
                  {opt.title}
                </h2>
              </div>

              {/* Clean Tactile Footer (No filler descriptions, no counts) */}
              <div className="flex items-center justify-end border-t border-dashed border-slate-200 bg-white px-6 py-4">
                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-5 py-2.5 text-xs font-extrabold shadow-sm transition ${opt.btnClass}`}
                >
                  <span>{opt.available ? opt.cta : 'Unavailable'}</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
