import React, { useEffect, useState } from 'react';
import {
  Award,
  ChevronRight,
  Clock,
  Home,
  Maximize2,
  Minimize2,
  Presentation,
  PlayCircle,
  ClipboardCheck,
  LayoutTemplate,
  SlidersHorizontal,
  LogOut,
  Volume2,
  VolumeX,
} from 'lucide-react';
import logoTextImg from '../../assets/images/text_format_logo.png';
import { AppMode, ChapterItem, ClassItem, LicenseStatus, SchoolConfig } from '../types/curriculum';
import { isSoundMuted, playPop, setSoundMuted } from '../utils/sounds';
import { getEarnedStickers } from '../utils/stickers';
import { StickerAlbumModal } from './StickerAlbumModal';

const THEME_KEY = 'techno_classroom_theme';
const THEMES = [
  { id: 'sunny', label: 'Sunny Desk', dot: '#FAF9F5', ring: '#F59E0B' },
  { id: 'sky', label: 'Sky Explorer', dot: '#BAE6FD', ring: '#0284C7' },
  { id: 'forest', label: 'Forest Library', dot: '#A7F3D0', ring: '#059669' },
  { id: 'candy', label: 'Candy Pop', dot: '#E9D5FF', ring: '#9333EA' },
] as const;

interface AppHeaderProps {
  schoolConfig?: SchoolConfig | null;
  licenseStatus?: LicenseStatus | null;
  selectedClass: ClassItem | null;
  selectedChapter: ChapterItem | null;
  mode: AppMode | null;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onGoHome: () => void;
  onGoClass: () => void;
  onGoChapter: () => void;
  onChangeClasses?: () => void;
  onLogout?: () => void;
}

const MODE_LABELS: Record<AppMode, { label: string; icon: React.ReactNode; color: string }> = {
  ppt: {
    label: 'Teaching Aid',
    icon: <Presentation className="h-3.5 w-3.5" />,
    color: 'text-[#00796B] bg-teal-50 ring-teal-200',
  },
  video: {
    label: 'CBT',
    icon: <PlayCircle className="h-3.5 w-3.5" />,
    color: 'text-[#112236] bg-slate-100 ring-slate-300',
  },
  exam: {
    label: 'Practice Test',
    icon: <ClipboardCheck className="h-3.5 w-3.5" />,
    color: 'text-[#D95F00] bg-orange-50 ring-orange-200',
  },
  template: {
    label: 'Templates',
    icon: <LayoutTemplate className="h-3.5 w-3.5" />,
    color: 'text-amber-700 bg-amber-50 ring-amber-200',
  },
};

export const AppHeader: React.FC<AppHeaderProps> = ({
  schoolConfig,
  licenseStatus,
  selectedClass,
  selectedChapter,
  mode,
  isFullscreen,
  onToggleFullscreen,
  onGoHome,
  onGoClass,
  onGoChapter,
  onChangeClasses,
  onLogout,
}) => {
  const isExamMode = mode === 'exam';
  const [muted, setMuted] = useState(() => isSoundMuted());
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) || 'sunny';
    } catch {
      return 'sunny';
    }
  });
  const [showStickers, setShowStickers] = useState(false);
  const [earnedStickers, setEarnedStickers] = useState<string[]>(() => getEarnedStickers());

  useEffect(() => {
    document.documentElement.setAttribute('data-classroom-theme', theme);
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleSound = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) playPop();
  };

  const openStickers = () => {
    setEarnedStickers(getEarnedStickers());
    setShowStickers(true);
    playPop();
  };

  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-slate-200/90 bg-white/95 shadow-xs backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Official TechnoSchool Logo + Breadcrumbs (Classes -> Chapter -> Mode) */}
        <div className="flex min-w-0 flex-1 items-center gap-3 overflow-hidden">
          {isExamMode ? (
            <div className="flex shrink-0 items-center gap-2 rounded-xl py-1 pr-2 text-left">
              <img
                src={logoTextImg}
                alt="TechnoSchool — Education Redefined"
                className="h-8 w-auto object-contain sm:h-9"
              />
              {schoolConfig?.schoolName && (
                <span className="hidden max-w-[180px] truncate rounded-md bg-orange-50 px-2 py-0.5 text-[10px] font-bold text-[#D95F00] ring-1 ring-orange-200 lg:inline-block">
                  {schoolConfig.schoolName}
                </span>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onGoHome}
              className="flex shrink-0 items-center gap-2 rounded-xl py-1 pr-2 text-left transition hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009688]"
              title="Return to Class Selection"
            >
              <img
                src={logoTextImg}
                alt="TechnoSchool — Education Redefined"
                className="h-8 w-auto object-contain sm:h-9"
              />
              {schoolConfig?.schoolName && (
                <span className="hidden max-w-[180px] truncate rounded-md bg-orange-50 px-2 py-0.5 text-[10px] font-bold text-[#D95F00] ring-1 ring-orange-200 lg:inline-block">
                  {schoolConfig.schoolName}
                </span>
              )}
            </button>
          )}

          {!isExamMode && (
            <>
              {/* Classroom Mood Theme Dots */}
              <div
                className="hidden items-center gap-1 rounded-xl border border-slate-200 bg-slate-50/90 px-2 py-1.5 md:flex"
                title="Pick Your Classroom Mood"
              >
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTheme(t.id);
                      playPop();
                    }}
                    title={t.label}
                    className={`h-4 w-4 rounded-full border transition ${
                      theme === t.id ? 'scale-115 border-slate-700 ring-2 ring-teal-300' : 'border-slate-300 hover:scale-110'
                    }`}
                    style={{ backgroundColor: t.dot }}
                  />
                ))}
              </div>

              {/* My Sticker Book Button */}
              <button
                type="button"
                onClick={openStickers}
                className="jelly-btn inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-extrabold text-amber-700 shadow-xs transition hover:bg-amber-100"
                title="My Sticker Book"
              >
                <Award className="h-3.5 w-3.5 text-amber-500" />
                <span className="hidden sm:inline">Stickers</span>
                <span className="rounded-full bg-amber-500 px-1.5 py-0.2 text-[10px] text-white">
                  {earnedStickers.length}
                </span>
              </button>

              {/* Fun Sound Effects Toggle */}
              <button
                type="button"
                onClick={toggleSound}
                className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 shadow-xs transition hover:bg-slate-50"
                title={muted ? 'Turn Sounds ON' : 'Mute Sounds'}
              >
                {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-[#009688]" />}
              </button>
            </>
          )}

          {selectedClass && !isExamMode && (
            <nav
              aria-label="Breadcrumb"
              className="hidden min-w-0 items-center gap-1.5 overflow-hidden border-l border-slate-200 pl-3 text-sm lg:flex"
            >
              <button
                type="button"
                onClick={onGoHome}
                className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-[#112236]"
              >
                <Home className="h-3.5 w-3.5" />
                <span>Classes</span>
              </button>

              <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />

              <button
                type="button"
                onClick={onGoClass}
                className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  selectedChapter
                    ? 'text-slate-600 hover:bg-slate-100 hover:text-[#112236]'
                    : 'bg-[#112236] text-white'
                }`}
              >
                {selectedClass.name}
              </button>

              {selectedChapter && (
                <>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
                  <button
                    type="button"
                    onClick={onGoChapter}
                    className={`max-w-[200px] shrink-0 truncate whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                      mode
                        ? 'text-slate-600 hover:bg-slate-100 hover:text-[#112236]'
                        : 'bg-[#009688] text-white'
                    }`}
                  >
                    Ch {selectedChapter.number}: {selectedChapter.title}
                  </button>
                </>
              )}

              {mode && (
                <>
                  <ChevronRight className="h-4 w-4 text-slate-300" />
                  <span
                    className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold ring-1 ${MODE_LABELS[mode].color}`}
                  >
                    {MODE_LABELS[mode].icon}
                    <span>{MODE_LABELS[mode].label}</span>
                  </span>
                </>
              )}
            </nav>
          )}
        </div>

        {/* Right: Smartboard Controls */}
        <div className="flex shrink-0 items-center gap-2">
          {licenseStatus?.required &&
            typeof licenseStatus.daysRemaining === 'number' &&
            !isExamMode && (
              <span
                className={`hidden items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold ring-1 sm:inline-flex ${
                  licenseStatus.daysRemaining <= 7
                    ? 'bg-red-50 text-red-700 ring-red-200'
                    : licenseStatus.daysRemaining <= 30
                    ? 'bg-amber-50 text-amber-700 ring-amber-200'
                    : 'bg-teal-50 text-[#00796B] ring-teal-200'
                }`}
                title="Remaining days on this PC's annual license"
              >
                <Clock className="h-3.5 w-3.5" />
                <span>
                  {licenseStatus.daysRemaining}{' '}
                  {licenseStatus.daysRemaining === 1 ? 'Day' : 'Days'} Left
                </span>
              </span>
            )}

          {!isExamMode && (
            <>
              {/* Classroom Mood Theme Dots */}
              <div
                className="hidden items-center gap-1 rounded-xl border border-slate-200 bg-slate-50/90 px-2 py-1.5 md:flex"
                title="Pick Your Classroom Mood"
              >
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTheme(t.id);
                      playPop();
                    }}
                    title={t.label}
                    className={`h-4 w-4 rounded-full border transition ${
                      theme === t.id ? 'scale-115 border-slate-700 ring-2 ring-teal-300' : 'border-slate-300 hover:scale-110'
                    }`}
                    style={{ backgroundColor: t.dot }}
                  />
                ))}
              </div>

              {/* My Sticker Book Button */}
              <button
                type="button"
                onClick={openStickers}
                className="jelly-btn inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-extrabold text-amber-700 shadow-xs transition hover:bg-amber-100"
                title="My Sticker Book"
              >
                <Award className="h-3.5 w-3.5 text-amber-500" />
                <span className="hidden sm:inline">Stickers</span>
                <span className="rounded-full bg-amber-500 px-1.5 py-0.2 text-[10px] text-white">
                  {earnedStickers.length}
                </span>
              </button>

              {/* Fun Sound Effects Toggle */}
              <button
                type="button"
                onClick={toggleSound}
                className="rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 shadow-xs transition hover:bg-slate-50"
                title={muted ? 'Turn Sounds ON' : 'Mute Sounds'}
              >
                {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-[#009688]" />}
              </button>
            </>
          )}

          {selectedClass && !isExamMode && (
            <button
              type="button"
              onClick={onGoHome}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
            >
              <Home className="h-4 w-4" />
              <span className="hidden sm:inline">Classes</span>
            </button>
          )}

          {onChangeClasses && !selectedClass && !isExamMode && (
            <button
              type="button"
              onClick={onChangeClasses}
              className="flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-[#00796B] shadow-xs transition hover:bg-teal-100"
              title="Choose which ordered classes to display"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Change Classes</span>
            </button>
          )}

          {onLogout && !isExamMode && (
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-600 shadow-xs transition hover:bg-slate-50 hover:text-red-600"
              title="Logout"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="flex items-center gap-1.5 rounded-xl bg-[#112236] px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#1a3350]"
            title={isFullscreen ? 'Exit Fullscreen' : 'Smartboard Fullscreen'}
          >
            {isFullscreen ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
            <span className="hidden lg:inline">
              {isFullscreen ? 'Exit' : 'Fullscreen'}
            </span>
          </button>
        </div>
      </div>

      <StickerAlbumModal
        open={showStickers}
        earnedIds={earnedStickers}
        onClose={() => setShowStickers(false)}
      />
    </header>
  );
};
