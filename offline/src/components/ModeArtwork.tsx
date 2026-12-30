import React from 'react';
import { AppMode } from '../types/curriculum';

interface ModeArtworkProps {
  mode: AppMode;
  className?: string;
}

/**
 * Playful, lightweight vector storybook illustrations matching TechnoSchool's
 * Teal (#009688), Orange (#FF7A00), Navy (#112236), and Amber palette.
 */
export const ModeArtwork: React.FC<ModeArtworkProps> = ({ mode, className = 'h-32 w-full' }) => {
  if (mode === 'ppt') {
    return (
      <svg viewBox="0 0 220 140" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="taBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#CCFBF1" />
            <stop offset="100%" stopColor="#F0FDFA" />
          </linearGradient>
        </defs>
        <rect width="220" height="140" rx="22" fill="url(#taBg)" />
        {/* Floating Sparkles */}
        <circle cx="34" cy="28" r="5" fill="#FACC15" opacity="0.85" />
        <circle cx="192" cy="30" r="4" fill="#FF7A00" opacity="0.7" />
        <circle cx="182" cy="112" r="6" fill="#00C2CB" opacity="0.35" />
        {/* Easel Legs */}
        <path d="M88 98 L72 126" stroke="#112236" strokeWidth="6" strokeLinecap="round" />
        <path d="M132 98 L148 126" stroke="#112236" strokeWidth="6" strokeLinecap="round" />
        {/* Smartboard Frame */}
        <rect x="46" y="22" width="128" height="80" rx="14" fill="#FFFFFF" stroke="#009688" strokeWidth="5" />
        {/* Slide Content */}
        <rect x="62" y="38" width="54" height="10" rx="5" fill="#009688" />
        <rect x="62" y="55" width="42" height="7" rx="3.5" fill="#99F6E4" />
        <rect x="62" y="68" width="48" height="7" rx="3.5" fill="#99F6E4" />
        {/* Mini Chart Card on Slide */}
        <rect x="122" y="38" width="38" height="48" rx="8" fill="#FFF7ED" stroke="#FDBA74" strokeWidth="2.5" />
        <rect x="129" y="64" width="6" height="15" rx="3" fill="#009688" />
        <rect x="138" y="54" width="6" height="25" rx="3" fill="#FF7A00" />
        <rect x="147" y="46" width="6" height="33" rx="3" fill="#112236" />
        {/* Teacher Pointer Stick */}
        <path d="M168 106 L138 66" stroke="#F36F00" strokeWidth="5" strokeLinecap="round" />
        <circle cx="136" cy="64" r="5" fill="#FACC15" />
      </svg>
    );
  }

  if (mode === 'video') {
    return (
      <svg viewBox="0 0 220 140" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="cbtBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E0F2FE" />
            <stop offset="100%" stopColor="#F1F5F9" />
          </linearGradient>
        </defs>
        <rect width="220" height="140" rx="22" fill="url(#cbtBg)" />
        <circle cx="32" cy="34" r="6" fill="#00C2CB" opacity="0.55" />
        <circle cx="188" cy="26" r="5" fill="#FF7A00" opacity="0.7" />
        {/* Laptop Base */}
        <path d="M36 106 H184 L196 120 H24 Z" fill="#CBD5E1" stroke="#64748B" strokeWidth="2" />
        {/* Laptop Screen */}
        <rect x="46" y="24" width="128" height="82" rx="12" fill="#112236" stroke="#334155" strokeWidth="4" />
        {/* Play Button Circle */}
        <circle cx="110" cy="65" r="22" fill="#FF7A00" />
        <path d="M104 54 L124 65 L104 76 Z" fill="#FFFFFF" />
        {/* Headphones Accent */}
        <path d="M158 58 A22 22 0 0 1 190 72" stroke="#009688" strokeWidth="6" fill="none" strokeLinecap="round" />
        <rect x="183" y="68" width="12" height="18" rx="6" fill="#00796B" />
        {/* Progress Bar */}
        <rect x="64" y="94" width="92" height="5" rx="2.5" fill="#334155" />
        <rect x="64" y="94" width="46" height="5" rx="2.5" fill="#00C2CB" />
      </svg>
    );
  }

  if (mode === 'exam') {
    return (
      <svg viewBox="0 0 220 140" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="exBg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFEDD5" />
            <stop offset="100%" stopColor="#FFFBEB" />
          </linearGradient>
        </defs>
        <rect width="220" height="140" rx="22" fill="url(#exBg)" />
        {/* Floating Star */}
        <path
          d="M36 28 L40 38 L50 38 L42 44 L45 54 L36 48 L27 54 L30 44 L22 38 L32 38 Z"
          fill="#FACC15"
        />
        <circle cx="190" cy="36" r="5" fill="#009688" opacity="0.6" />
        {/* Clipboard */}
        <rect x="64" y="22" width="92" height="104" rx="14" fill="#FFFFFF" stroke="#F36F00" strokeWidth="4.5" />
        <rect x="88" y="14" width="44" height="16" rx="6" fill="#112236" />
        {/* Checklist Rows */}
        <circle cx="84" cy="50" r="8" fill="#10B981" />
        <path d="M80 50 L83 53 L88 47" stroke="#FFFFFF" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <rect x="98" y="46" width="44" height="8" rx="4" fill="#FED7AA" />

        <circle cx="84" cy="74" r="8" fill="#10B981" />
        <path d="M80 74 L83 77 L88 71" stroke="#FFFFFF" strokeWidth="2.5" fill="none" strokeLinecap="round" />
        <rect x="98" y="70" width="38" height="8" rx="4" fill="#FED7AA" />

        <circle cx="84" cy="98" r="8" fill="#FDE68A" />
        <rect x="98" y="94" width="44" height="8" rx="4" fill="#E2E8F0" />
        {/* Giant Pencil */}
        <g transform="translate(154 78) rotate(-32)">
          <rect x="0" y="0" width="46" height="14" rx="3" fill="#FACC15" stroke="#D95F00" strokeWidth="2" />
          <polygon points="46,0 59,7 46,14" fill="#FDE68A" stroke="#D95F00" strokeWidth="2" />
          <polygon points="55,4.8 59,7 55,9.2" fill="#112236" />
          <rect x="-8" y="0" width="9" height="14" rx="3" fill="#EC4899" />
        </g>
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 220 140" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="tmpBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FEF3C7" />
          <stop offset="100%" stopColor="#ECFDF5" />
        </linearGradient>
      </defs>
      <rect width="220" height="140" rx="22" fill="url(#tmpBg)" />
      {/* Layered Paper Sheets */}
      <g transform="rotate(-6 105 70)">
        <rect x="52" y="28" width="92" height="92" rx="12" fill="#CCFBF1" stroke="#009688" strokeWidth="3.5" />
      </g>
      <g transform="rotate(4 115 70)">
        <rect x="68" y="24" width="94" height="94" rx="12" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="4" />
        <rect x="84" y="40" width="62" height="10" rx="5" fill="#F59E0B" />
        <rect x="84" y="58" width="28" height="28" rx="6" fill="#009688" opacity="0.8" />
        <circle cx="132" cy="72" r="14" fill="#FF7A00" opacity="0.85" />
        <rect x="84" y="96" width="62" height="8" rx="4" fill="#CBD5E1" />
      </g>
      {/* Cute Sparkles */}
      <circle cx="38" cy="40" r="5" fill="#FF7A00" opacity="0.7" />
      <circle cx="186" cy="96" r="6" fill="#009688" opacity="0.55" />
    </svg>
  );
};
