import React from 'react';
import { Lightbulb, Pencil, Send, Sparkles, Star } from 'lucide-react';

interface FloatingDoodlesProps {
  className?: string;
}

export const FloatingDoodles: React.FC<FloatingDoodlesProps> = ({ className = '' }) => {
  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${className}`}
      aria-hidden="true"
    >
      <Star
        className="animate-float-slow absolute top-4 left-[6%] h-4 w-4 fill-amber-300/60 text-amber-400/70"
        style={{ animationDelay: '0s' }}
      />
      <Sparkles
        className="animate-float-reverse absolute top-5 right-[38%] h-4 w-4 text-[#009688]/40"
        style={{ animationDelay: '0.8s' }}
      />
      <Lightbulb
        className="animate-float-slow absolute bottom-4 left-[36%] h-4 w-4 text-[#FF7A00]/35"
        style={{ animationDelay: '1.4s' }}
      />
      <Pencil
        className="animate-float-reverse absolute right-[31%] bottom-3 h-4 w-4 rotate-12 text-teal-600/30"
        style={{ animationDelay: '0.4s' }}
      />
      <Send
        className="animate-float-slow absolute top-3 left-[44%] h-3.5 w-3.5 -rotate-12 text-sky-500/35"
        style={{ animationDelay: '2s' }}
      />
    </div>
  );
};
