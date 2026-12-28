import React from 'react';
import {
  Presentation,
  PlayCircle,
  ClipboardCheck,
  ArrowRight,
  Cpu,
  BookOpen,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import teacherMascotImg from '../../assets/images/techno-teacher.png';
import educationKitImg from '../../assets/images/education.png';
import { AppMode, ClassItem } from '../types/curriculum';

interface HomeScreenProps {
  curriculum: ClassItem[];
  onSelectMode: (mode: AppMode) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  curriculum,
  onSelectMode,
}) => {
  const totalChapters = curriculum.reduce((sum, cls) => sum + cls.chapters.length, 0);

  const modules: Array<{
    mode: AppMode;
    title: string;
    subtitle: string;
    description: string;
    cta: string;
    icon: React.ReactNode;
    topBar: string;
    iconGradient: string;
    badgeBg: string;
    ringHover: string;
    btnClass: string;
  }> = [
    {
      mode: 'ppt',
      title: 'PPT Presentations',
      subtitle: 'Classroom Slides',
      description:
        'Present structured, chapter-wise visual slides on smartboards or lab monitors with full-screen & keyboard controls.',
      cta: 'Browse PPTs',
      icon: <Presentation className="h-8 w-8 text-white" />,
      topBar: 'from-[#009688] to-[#26A69A]',
      iconGradient: 'from-[#009688] to-[#00796B]',
      badgeBg: 'bg-teal-50 text-[#00796B] ring-teal-200',
      ringHover: 'hover:border-[#009688]/50 hover:shadow-teal-900/10',
      btnClass: 'bg-[#009688] hover:bg-[#00796B] text-white shadow-teal-600/20',
    },
    {
      mode: 'video',
      title: 'Video Lessons',
      subtitle: 'HD Lab Tutorials',
      description:
        'Watch offline step-by-step video lessons covering ICT, Coding, Robotics, and AI—smooth playback with speed control.',
      cta: 'Watch Videos',
      icon: <PlayCircle className="h-8 w-8 text-white" />,
      topBar: 'from-[#112236] to-[#009688]',
      iconGradient: 'from-[#112236] to-[#1E3A5F]',
      badgeBg: 'bg-slate-100 text-[#112236] ring-slate-300',
      ringHover: 'hover:border-[#112236]/40 hover:shadow-slate-900/10',
      btnClass: 'bg-[#112236] hover:bg-[#1a3350] text-white shadow-slate-900/20',
    },
    {
      mode: 'exam',
      title: 'Offline Exam',
      subtitle: 'Chapter Assessments',
      description:
        'Conduct timed MCQ assessments offline with question navigation, instant scorecards, and detailed answer explanations.',
      cta: 'Start Exam',
      icon: <ClipboardCheck className="h-8 w-8 text-white" />,
      topBar: 'from-[#F36F00] to-[#FB923C]',
      iconGradient: 'from-[#F36F00] to-[#D95F00]',
      badgeBg: 'bg-orange-50 text-[#D95F00] ring-orange-200',
      ringHover: 'hover:border-[#F36F00]/50 hover:shadow-orange-900/10',
      btnClass: 'bg-[#F36F00] hover:bg-[#D95F00] text-white shadow-orange-500/25',
    },
  ];

  return (
    <div className="animate-fade-slide-up mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
      {/* WOW Hero Banner with TechnoSchool Brand Theme & Mascot */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0E1E32] via-[#132944] to-[#0B3B3C] p-6 text-white shadow-2xl shadow-slate-900/20 sm:p-9 lg:p-10">
        {/* Ambient Brand Glows (Teal + Orange) */}
        <div className="pointer-events-none absolute -top-24 -left-16 h-72 w-72 rounded-full bg-[#009688]/20 blur-3xl" />
        <div className="pointer-events-none absolute -right-16 -bottom-24 h-80 w-80 rounded-full bg-[#F36F00]/20 blur-3xl" />

        <div className="relative grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
          {/* Left Content */}
          <div className="space-y-5 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold tracking-wider text-teal-200 uppercase ring-1 ring-white/15 backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5 text-[#FB923C]" />
              <span>India&apos;s Leading ICT &amp; STEM Education For Schools</span>
            </div>

            <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
              Education{' '}
              <span className="text-[#2DD4BF]">Redefined</span> —{' '}
              <span className="text-[#FB923C]">100% Offline</span>
            </h1>

            <p className="max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Welcome to the TechnoSchool Classroom Suite. Select a learning module
              below, choose your class and chapter, and launch interactive PPTs, HD
              videos, or offline exams on any school computer.
            </p>

            {/* Quick Curriculum Stats */}
            <div className="grid max-w-lg grid-cols-3 gap-3 pt-2">
              <div className="rounded-2xl bg-white/10 p-3.5 ring-1 ring-white/15 backdrop-blur-xs">
                <div className="flex items-center gap-2 text-teal-300">
                  <BookOpen className="h-4 w-4" />
                  <span className="text-xl font-extrabold text-white">
                    {curriculum.length}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] font-semibold tracking-wide text-slate-300 uppercase">
                  Classes
                </div>
              </div>

              <div className="rounded-2xl bg-white/10 p-3.5 ring-1 ring-white/15 backdrop-blur-xs">
                <div className="flex items-center gap-2 text-[#FB923C]">
                  <Cpu className="h-4 w-4" />
                  <span className="text-xl font-extrabold text-white">
                    {totalChapters}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] font-semibold tracking-wide text-slate-300 uppercase">
                  Chapters
                </div>
              </div>

              <div className="rounded-2xl bg-white/10 p-3.5 ring-1 ring-white/15 backdrop-blur-xs">
                <div className="flex items-center gap-2 text-emerald-300">
                  <ShieldCheck className="h-4 w-4" />
                  <span className="text-xl font-extrabold text-white">0</span>
                </div>
                <div className="mt-0.5 text-[11px] font-semibold tracking-wide text-slate-300 uppercase">
                  Internet Needed
                </div>
              </div>
            </div>
          </div>

          {/* Right Visual Showcase: Teacher Mascot + Education Kit */}
          <div className="relative hidden items-center justify-center lg:col-span-5 lg:flex">
            <div className="relative flex h-64 w-full items-center justify-center rounded-3xl bg-gradient-to-br from-white/10 to-white/5 p-4 ring-1 ring-white/15 backdrop-blur-xs">
              <img
                src={educationKitImg}
                alt="TechnoSchool Digital Learning Kit"
                className="h-48 w-auto object-contain drop-shadow-2xl"
              />
              <img
                src={teacherMascotImg}
                alt="TechnoSchool Mentor"
                className=" -ml-8 h-60 w-auto object-contain drop-shadow-2xl"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Section Title */}
      <div className="mt-9 mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-[#112236] sm:text-2xl">
            Choose Learning Mode
          </h2>
          <p className="text-sm text-slate-500">
            Step 1 of 3 — Select PPT, Video, or Offline Exam to begin
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-500 shadow-xs ring-1 ring-slate-200/80">
          <span className="h-2 w-2 rounded-full bg-[#009688]" />
          <span>Flow: Select Mode → Select Class → Select Chapter</span>
        </div>
      </div>

      {/* 3 Primary Module Cards */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {modules.map((mod) => (
          <button
            key={mod.mode}
            type="button"
            onClick={() => onSelectMode(mod.mode)}
            className={`group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-slate-200/90 bg-white p-7 text-left shadow-sm transition-all duration-200 hover:-translate-y-1.5 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009688] ${mod.ringHover}`}
          >
            {/* Top Brand Accent Bar */}
            <div
              className={`absolute top-0 right-0 left-0 h-1.5 bg-gradient-to-r ${mod.topBar}`}
            />

            <div>
              <div className="mt-1 mb-6 flex items-start justify-between gap-3">
                <div
                  className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br shadow-lg transition-transform duration-200 group-hover:scale-105 ${mod.iconGradient}`}
                >
                  {mod.icon}
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ${mod.badgeBg}`}
                >
                  {mod.subtitle}
                </span>
              </div>

              <h3 className="text-2xl font-extrabold tracking-tight text-[#112236]">
                {mod.title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                {mod.description}
              </p>
            </div>

            <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
              <span className="text-xs font-semibold text-slate-400">
                Class &amp; Chapter Wise
              </span>
              <span
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold shadow-sm transition ${mod.btnClass}`}
              >
                <span>{mod.cta}</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};
