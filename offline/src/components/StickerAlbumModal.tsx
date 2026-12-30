import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Lock, Sparkles, X } from 'lucide-react';
import { ALL_STICKERS, getStudentRank, StickerDef } from '../utils/stickers';
import { TechnoBuddy } from './TechnoBuddy';
import { playPop, playSuccess } from '../utils/sounds';

interface StickerAlbumModalProps {
  open: boolean;
  earnedIds: string[];
  onClose: () => void;
}

export const StickerAlbumModal: React.FC<StickerAlbumModalProps> = ({
  open,
  earnedIds,
  onClose,
}) => {
  const [selectedSticker, setSelectedSticker] = useState<StickerDef | null>(null);

  if (!open) return null;

  const unlockedCount = earnedIds.length;
  const totalCount = ALL_STICKERS.length;
  const progressPct = Math.round((unlockedCount / totalCount) * 100);
  const rank = getStudentRank(unlockedCount);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="animate-fade-slide-up w-full max-w-2xl overflow-hidden rounded-3xl border-[3px] border-white bg-[#FAF9F5] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Celebratory Trophy Header */}
        <div className="relative overflow-hidden bg-gradient-to-r from-[#00796B] via-[#009688] to-[#112236] px-6 py-5 text-white">
          <div className="pointer-events-none absolute -top-10 -right-10 h-36 w-36 rounded-full bg-amber-300/20 blur-2xl" />
          <div className="relative flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <TechnoBuddy mood="cheer" size="sm" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-extrabold tracking-tight">My Trophy &amp; Sticker Book</h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-300 px-2.5 py-0.5 text-[10px] font-extrabold text-[#112236] uppercase shadow-xs">
                    <Sparkles className="h-3 w-3" />
                    {rank}
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-medium text-white/90">
                  {unlockedCount} of {totalCount} award badges unlocked — keep collecting!
                </p>
                {/* Progress Bar */}
                <div className="mt-2 h-2 w-56 max-w-full overflow-hidden rounded-full bg-white/25">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-300 to-yellow-200 transition-all duration-500"
                    style={{ width: `${Math.max(8, progressPct)}%` }}
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-white/15 p-2 text-white transition hover:bg-white/25"
              aria-label="Close Sticker Book"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Glossy Collectible Medal Shelf */}
        <div className="grid grid-cols-2 gap-4 p-5 sm:grid-cols-3">
          {ALL_STICKERS.map((st, idx) => {
            const unlocked = earnedIds.includes(st.id);
            const isSelected = selectedSticker?.id === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  setSelectedSticker(st);
                  if (unlocked) playSuccess();
                  else playPop();
                }}
                style={{ animationDelay: `${idx * 55}ms` }}
                className={`group relative flex flex-col items-center rounded-3xl border-2 px-3 pt-4 pb-3.5 text-center transition-all duration-200 ${
                  unlocked
                    ? `animate-star-pop bg-white shadow-md hover:-translate-y-1.5 hover:shadow-xl ${st.ring} ${
                        isSelected ? 'ring-4' : ''
                      }`
                    : 'border-dashed border-slate-300 bg-white/60 hover:bg-white/90'
                }`}
              >
                {/* Rarity Tier Pill */}
                <span
                  className={`mb-2.5 rounded-full px-2.5 py-0.5 text-[9px] font-extrabold tracking-wider uppercase ${
                    unlocked
                      ? `${st.ribbon} text-white shadow-xs`
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {unlocked ? st.tier : 'Locked'}
                </span>

                {/* Glossy Round Award Medallion + Ribbon Tails */}
                <div className="relative mb-3 flex flex-col items-center">
                  {/* Ribbon tails behind unlocked medal */}
                  {unlocked && (
                    <div className="pointer-events-none absolute -bottom-2 flex gap-2">
                      <div className={`h-5 w-3 -rotate-12 rounded-b-sm ${st.ribbon} opacity-85`} />
                      <div className={`h-5 w-3 rotate-12 rounded-b-sm ${st.ribbon} opacity-85`} />
                    </div>
                  )}

                  <div
                    className={`relative z-10 flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-white text-3xl transition-transform duration-200 group-hover:scale-110 ${
                      unlocked
                        ? `bg-gradient-to-br shadow-lg ${st.color} ${st.glow}`
                        : 'bg-slate-200 text-slate-400 grayscale'
                    }`}
                  >
                    {/* Glossy top-left shine highlight */}
                    {unlocked && (
                      <span className="pointer-events-none absolute top-1.5 left-2.5 h-3.5 w-6 -rotate-25 rounded-full bg-white/45 blur-[0.5px]" />
                    )}
                    <span className="relative">
                      {unlocked ? st.emoji : <Lock className="h-6 w-6" />}
                    </span>
                  </div>
                </div>

                <div className="text-xs font-extrabold text-[#112236]">{st.title}</div>
                <div className="mt-0.5 text-[10px] leading-snug text-slate-500">
                  {unlocked ? st.subtitle : st.tip}
                </div>
              </button>
            );
          })}
        </div>

        {/* Bottom Spotlight Bar */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-200/80 bg-white px-5 py-3 text-xs">
          {selectedSticker ? (
            <div className="flex items-center gap-2 font-bold text-[#112236]">
              <span className="text-lg">{earnedIds.includes(selectedSticker.id) ? selectedSticker.emoji : '🎯'}</span>
              <span>
                {earnedIds.includes(selectedSticker.id)
                  ? `Awesome! You earned "${selectedSticker.title}" (${selectedSticker.tier} Award)!`
                  : `To unlock "${selectedSticker.title}": ${selectedSticker.tip}`}
              </span>
            </div>
          ) : (
            <span className="font-semibold text-slate-500">
              Tap any badge to inspect it or see how to unlock!
            </span>
          )}
          <span className="shrink-0 font-extrabold text-[#00796B]">{progressPct}% Complete</span>
        </div>
      </div>
    </div>,
    document.body
  );
};
