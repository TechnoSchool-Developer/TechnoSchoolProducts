import React from 'react';

interface TechnoBuddyProps {
  mood?: 'wave' | 'happy' | 'cheer' | 'think';
  size?: 'sm' | 'md' | 'lg';
  message?: string;
}

export const TechnoBuddy: React.FC<TechnoBuddyProps> = ({
  mood = 'wave',
  size = 'md',
  message,
}) => {
  const px = size === 'sm' ? 48 : size === 'lg' ? 88 : 68;

  return (
    <div className="inline-flex items-end gap-2 select-none">
      <div
        className={`relative shrink-0 ${
          mood === 'cheer'
            ? 'animate-bounce'
            : mood === 'think'
            ? 'animate-float-reverse'
            : 'animate-float-slow'
        }`}
        style={{ width: px, height: px }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 100 100" className="h-full w-full drop-shadow-md">
          {/* Antenna */}
          <line x1="50" y1="18" x2="50" y2="8" stroke="#00796B" strokeWidth="4" strokeLinecap="round" />
          <circle cx="50" cy="7" r="5" fill="#FF7A00" />
          {/* Left & Right Ears */}
          <rect x="10" y="40" width="9" height="18" rx="4" fill="#FF7A00" />
          <rect x="81" y="40" width="9" height="18" rx="4" fill="#FF7A00" />
          {/* Head */}
          <rect x="17" y="20" width="66" height="54" rx="18" fill="#009688" stroke="#00695C" strokeWidth="3" />
          {/* Face Screen */}
          <rect x="25" y="29" width="50" height="34" rx="11" fill="#112236" />
          {/* Blinking Eyes */}
          <g className="buddy-blink" style={{ transformOrigin: '50px 43px' }}>
            {mood === 'cheer' ? (
              <>
                <path d="M33 44 Q39 36 45 44" stroke="#00C2CB" strokeWidth="4" fill="none" strokeLinecap="round" />
                <path d="M55 44 Q61 36 67 44" stroke="#00C2CB" strokeWidth="4" fill="none" strokeLinecap="round" />
              </>
            ) : (
              <>
                <circle cx="39" cy="42" r="4.8" fill="#00C2CB" />
                <circle cx="40.5" cy="40.5" r="1.5" fill="#FFFFFF" />
                <circle cx="61" cy="42" r="4.8" fill="#00C2CB" />
                <circle cx="62.5" cy="40.5" r="1.5" fill="#FFFFFF" />
              </>
            )}
          </g>
          {/* Rosy Cheeks */}
          <circle cx="31" cy="51" r="3" fill="#FF7A00" opacity="0.65" />
          <circle cx="69" cy="51" r="3" fill="#FF7A00" opacity="0.65" />
          {/* Smile / Mouth */}
          {mood === 'think' ? (
            <line x1="44" y1="53" x2="56" y2="52" stroke="#FACC15" strokeWidth="3" strokeLinecap="round" />
          ) : (
            <path
              d={mood === 'cheer' ? 'M40 50 Q50 61 60 50' : 'M42 51 Q50 57 58 51'}
              stroke="#FFFFFF"
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
            />
          )}
          {/* Mini Book Body */}
          <rect x="30" y="75" width="40" height="17" rx="6" fill="#FF7A00" stroke="#D95F00" strokeWidth="2.5" />
          <line x1="50" y1="75" x2="50" y2="92" stroke="#FFF6E9" strokeWidth="2.5" />
          {/* Waving Hand */}
          {mood === 'wave' && (
            <g className="buddy-wave" style={{ transformOrigin: '86px 76px' }}>
              <circle cx="90" cy="64" r="6" fill="#FACC15" stroke="#D95F00" strokeWidth="2" />
            </g>
          )}
          {mood === 'cheer' && (
            <>
              <circle cx="14" cy="24" r="3.5" fill="#FACC15" />
              <circle cx="88" cy="20" r="4" fill="#FF7A00" />
              <circle cx="84" cy="68" r="3" fill="#00C2CB" />
            </>
          )}
        </svg>
      </div>

      {message && (
        <div className="mb-2 max-w-[175px] rounded-2xl rounded-bl-sm border border-teal-200 bg-white px-3 py-1.5 text-[11px] font-extrabold text-[#112236] shadow-sm">
          {message}
        </div>
      )}
    </div>
  );
};
