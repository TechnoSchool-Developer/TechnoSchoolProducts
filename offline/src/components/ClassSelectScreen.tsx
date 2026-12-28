import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  GraduationCap,
  Layers,
  Presentation,
  PlayCircle,
  ClipboardCheck,
  LayoutTemplate,
} from 'lucide-react';
import { AppMode, ClassItem } from '../types/curriculum';

interface ClassSelectScreenProps {
  mode: AppMode;
  curriculum: ClassItem[];
  onSelectClass: (cls: ClassItem) => void;
  onBack: () => void;
}

const MODE_META: Record<
  AppMode,
  {
    title: string;
    accent: string;
    badge: string;
    hoverBorder: string;
    openText: string;
    icon: React.ReactNode;
  }
> = {
  ppt: {
    title: 'PPT Presentations',
    accent: 'from-[#009688] to-[#00796B]',
    badge: 'bg-teal-50 text-[#00796B] ring-teal-200',
    hoverBorder: 'hover:border-[#009688]/60 hover:text-[#00796B]',
    openText: 'text-[#009688]',
    icon: <Presentation className="h-5 w-5" />,
  },
  video: {
    title: 'Video Lessons',
    accent: 'from-[#112236] to-[#1E3A5F]',
    badge: 'bg-slate-100 text-[#112236] ring-slate-300',
    hoverBorder: 'hover:border-[#112236]/50 hover:text-[#112236]',
    openText: 'text-[#112236]',
    icon: <PlayCircle className="h-5 w-5" />,
  },
  exam: {
    title: 'Offline Exam',
    accent: 'from-[#F36F00] to-[#D95F00]',
    badge: 'bg-orange-50 text-[#D95F00] ring-orange-200',
    hoverBorder: 'hover:border-[#F36F00]/60 hover:text-[#D95F00]',
    openText: 'text-[#F36F00]',
    icon: <ClipboardCheck className="h-5 w-5" />,
  },
  template: {
    title: 'Templates',
    accent: 'from-amber-500 to-amber-600',
    badge: 'bg-amber-50 text-amber-700 ring-amber-200',
    hoverBorder: 'hover:border-amber-400/70 hover:text-amber-700',
    openText: 'text-amber-600',
    icon: <LayoutTemplate className="h-5 w-5" />,
  },
};

export const ClassSelectScreen: React.FC<ClassSelectScreenProps> = ({
  mode,
  curriculum,
  onSelectClass,
  onBack,
}) => {
  const [levelFilter, setLevelFilter] = useState<'All' | 'Primary' | 'Middle' | 'Senior'>('All');
  const meta = MODE_META[mode];

  const filteredClasses = curriculum.filter((cls) =>
    levelFilter === 'All' ? true : cls.levelLabel === levelFilter
  );

  const getModeChapterCount = (cls: ClassItem) =>
    cls.chapters.filter((ch) => ch[mode]?.available ?? true).length;

  return (
    <div className="animate-fade-slide-up mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-slate-200/80 pb-6 sm:flex-row sm:items-center">
        <div className="flex items-start gap-4">
          <button
            type="button"
            onClick={onBack}
            className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
            title="Back to Home"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div>
            <div className="mb-1.5 flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ring-1 ${meta.badge}`}
              >
                {meta.icon}
                {meta.title}
              </span>
              <span className="text-xs font-semibold text-slate-400">
                Step 2 of 3
              </span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#112236] sm:text-3xl">
              Select Your Class
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Choose a grade level to view available chapters for {meta.title}.
            </p>
          </div>
        </div>

        {/* Level Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-white p-1.5 shadow-xs ring-1 ring-slate-200/80">
          {(['All', 'Primary', 'Middle', 'Senior'] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setLevelFilter(level)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                levelFilter === level
                  ? 'bg-[#112236] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-[#112236]'
              }`}
            >
              {level === 'All' ? 'All Classes' : level}
            </button>
          ))}
        </div>
      </div>

      {/* Class Grid */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filteredClasses.map((cls) => {
          const availableCount = getModeChapterCount(cls);
          return (
            <button
              key={cls.id}
              type="button"
              onClick={() => onSelectClass(cls)}
              className={`group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 text-left shadow-xs transition-all duration-200 hover:-translate-y-1 hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009688] ${meta.hoverBorder}`}
            >
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <div
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br text-lg font-extrabold text-white shadow-sm transition-transform group-hover:scale-105 ${meta.accent}`}
                  >
                    {String(cls.number).padStart(2, '0')}
                  </div>
                  <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold tracking-wide text-slate-600 uppercase">
                    {cls.levelLabel}
                  </span>
                </div>

                <h2 className="text-xl font-extrabold text-[#112236]">
                  {cls.name}
                </h2>
                <p className="mt-1.5 line-clamp-2 text-sm text-slate-500">
                  {cls.focusArea}
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <Layers className="h-4 w-4 text-slate-400" />
                  <span>
                    {availableCount} {availableCount === 1 ? 'Chapter' : 'Chapters'}
                  </span>
                </div>

                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold transition-transform group-hover:translate-x-0.5 ${meta.openText}`}
                >
                  <span>Open</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {filteredClasses.length === 0 && (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <GraduationCap className="mx-auto mb-3 h-10 w-10 text-slate-400" />
          <p className="font-semibold text-slate-700">No classes found in this filter.</p>
        </div>
      )}
    </div>
  );
};
