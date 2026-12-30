import React from 'react';
import { AppMode } from '../types/curriculum';
import teachingAidImg from '../assets/kids/mode-teaching-aid.jpg';
import cbtVideoImg from '../assets/kids/mode-cbt-video.jpg';
import practiceTestImg from '../assets/kids/mode-practice-test.jpg';
import templatesImg from '../assets/kids/mode-templates.jpg';

interface ModeArtworkProps {
  mode: AppMode;
  className?: string;
}

const ART_MAP: Record<AppMode, { src: string; alt: string }> = {
  ppt: {
    src: teachingAidImg,
    alt: 'Teaching Aid — Smartboard Presentation',
  },
  video: {
    src: cbtVideoImg,
    alt: 'CBT — Interactive Video Tutorial',
  },
  exam: {
    src: practiceTestImg,
    alt: 'Practice Test — Quiz & Activities',
  },
  template: {
    src: templatesImg,
    alt: 'Templates — Creative Worksheets',
  },
};

export const ModeArtwork: React.FC<ModeArtworkProps> = ({
  mode,
  className = 'h-40 w-full',
}) => {
  const art = ART_MAP[mode];
  return (
    <img
      src={art.src}
      alt={art.alt}
      className={`block object-cover object-center ${className}`}
      draggable={false}
    />
  );
};
