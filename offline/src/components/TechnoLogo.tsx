import React from 'react';

interface TechnoLogoProps {
  className?: string;
  showText?: boolean;
}

export const TechnoLogo: React.FC<TechnoLogoProps> = ({
  className = '',
  showText = true,
}) => {
  return (
    <div className={`flex items-center gap-3 select-none ${className}`}>
      <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#2563EB] shadow-md shadow-blue-900/20 ring-1 ring-white/20">
        <svg
          viewBox="0 0 36 36"
          fill="none"
          className="h-6 w-6"
          aria-hidden="true"
        >
          {/* Circuit / Cube STEM emblem */}
          <path
            d="M18 4L30 11V25L18 32L6 25V11L18 4Z"
            stroke="#38BDF8"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M12 13H24M18 13V25"
            stroke="#FFFFFF"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="18" cy="9" r="2" fill="#F97316" />
        </svg>
      </div>

      {showText && (
        <div className="flex flex-col leading-none">
          <div className="flex items-center gap-1.5">
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              Techno<span className="text-blue-600">School</span>
            </span>
            <span className="rounded-md bg-blue-50 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-700 ring-1 ring-blue-200/80">
              Offline
            </span>
          </div>
          <span className="mt-0.5 text-[11px] font-medium tracking-wide text-slate-500">
            ICT • STEM • Robotics Learning Suite
          </span>
        </div>
      )}
    </div>
  );
};
