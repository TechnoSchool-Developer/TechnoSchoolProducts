import React from 'react';
import {
  BookOpen,
  Bot,
  Code2,
  Cpu,
  FileText,
  Globe,
  HardDrive,
  Keyboard,
  Layers,
  Monitor,
  Mouse,
  Palette,
  Presentation,
  Scissors,
  Sparkles,
  Table2,
  Type,
  Wand2,
} from 'lucide-react';

export function getChapterTopicIcon(title: string, className = 'h-5 w-5'): React.ReactNode {
  const t = title.toLowerCase();

  if (t.includes('keyboard') || t.includes('key')) return <Keyboard className={className} />;
  if (t.includes('mouse')) return <Mouse className={className} />;
  if (t.includes('paint') || t.includes('brush') || t.includes('color') || t.includes('colour') || t.includes('draw') || t.includes('photoshop') || t.includes('filter')) {
    return <Palette className={className} />;
  }
  if (t.includes('erase')) return <Scissors className={className} />;
  if (t.includes('wordpad') || t.includes('ms word') || t.includes('document')) {
    return <FileText className={className} />;
  }
  if (t.includes('powerpoint') || t.includes('slide') || t.includes('present')) {
    return <Presentation className={className} />;
  }
  if (t.includes('scratch') || t.includes('html') || t.includes('program') || t.includes('code') || t.includes('coding')) {
    return <Code2 className={className} />;
  }
  if (t.includes('robo') || t.includes('ai') || t.includes('robot')) {
    return <Bot className={className} />;
  }
  if (t.includes('access') || t.includes('table') || t.includes('excel') || t.includes('sheet')) {
    return <Table2 className={className} />;
  }
  if (t.includes('internet') || t.includes('web') || t.includes('link') || t.includes('list')) {
    return <Globe className={className} />;
  }
  if (t.includes('hardware') || t.includes('inside') || t.includes('technology')) {
    return <Cpu className={className} />;
  }
  if (t.includes('window') || t.includes('desktop')) {
    return <Layers className={className} />;
  }
  if (t.includes('stick') || t.includes('animat')) {
    return <Wand2 className={className} />;
  }
  if (t.includes('text') || t.includes('number') || t.includes('font')) {
    return <Type className={className} />;
  }
  if (t.includes('computer') || t.includes('part') || t.includes('device')) {
    return <Monitor className={className} />;
  }
  if (t.includes('file') || t.includes('storage')) {
    return <HardDrive className={className} />;
  }
  if (t.includes('intro')) {
    return <Sparkles className={className} />;
  }
  return <BookOpen className={className} />;
}
