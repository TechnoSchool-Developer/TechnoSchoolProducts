import React from 'react';
import { createPortal } from 'react-dom';
import { Award, Lock, X } from 'lucide-react';
import { ALL_STICKERS } from '../utils/stickers';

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
  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="animate-fade-slide-up w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between bg-gradient-to-r from-[#009688] via-[#00796B] to-[#112236] px-6 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Award className="h-6 w-6 text-amber-300" />
            <div>
              <h2 className="text-base font-extrabold">My Sticker Book</h2>
              <p className="text-[11px] text-white/85">
                {earnedIds.length} of {ALL_STICKERS.length} stickers unlocked!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-white/15 p-1.5 text-white transition hover:bg-white/25"
            aria-label="Close Sticker Book"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-3">
          {ALL_STICKERS.map((st, idx) => {
            const unlocked = earnedIds.includes(st.id);
            return (
              <div
                key={st.id}
                style={{ animationDelay: `${idx * 60}ms` }}
                className={`relative flex flex-col items-center rounded-2xl border-2 p-3.5 text-center transition ${
                  unlocked
                    ? 'animate-star-pop border-amber-200 bg-amber-50/50 shadow-xs'
                    : 'border-dashed border-slate-200 bg-slate-50 opacity-60'
                }`}
              >
                <div
                  className={`mb-2 flex h-12 w-12 items-center justify-center rounded-2xl text-2xl shadow-sm ${
                    unlocked
                      ? `bg-gradient-to-br text-white ${st.color}`
                      : 'bg-slate-200 text-slate-400'
                  }`}
                >
                  {unlocked ? st.emoji : <Lock className="h-5 w-5" />}
                </div>
                <div className="text-xs font-extrabold text-[#112236]">{st.title}</div>
                <div className="mt-0.5 text-[10px] leading-tight text-slate-500">
                  {st.subtitle}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>,
    document.body
  );
};
