import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  FileCode2,
  FileText,
  LayoutTemplate,
  Sparkles,
} from 'lucide-react';
import { ChapterItem, ClassItem, TemplateResource } from '../types/curriculum';
import { getChapterTopicIcon } from '../utils/chapterIcon';

interface TemplateViewerProps {
  selectedClass: ClassItem;
  chapter: ChapterItem;
  onBack: () => void;
}

const buildDefaultTemplates = (
  selectedClass: ClassItem,
  chapter: ChapterItem
): TemplateResource[] => [
  {
    id: 'tpl-worksheet',
    title: `${chapter.title} — Lab Activity Sheet`,
    format: 'Classroom Worksheet',
    description:
      'Step-by-step "One Period, One Project" lab instructions for students to complete during the practical period.',
    starterContent: `# TechnoSchool Lab Worksheet
Class: ${selectedClass.name}
Chapter ${chapter.number}: ${chapter.title}
Subject: ${chapter.subject}

## Objective
${chapter.description}

## Practical Steps
1. Open the required software / lab tool on your workstation.
2. Follow the teacher's PPT demonstration slide by slide.
3. Save your work as: "${selectedClass.id}_Ch${chapter.number}_YourName"
4. Submit to your teacher for review and take the Offline Exam.`,
  },
  {
    id: 'tpl-project',
    title: 'Project Starter Template',
    format: 'Starter Code / Outline',
    description:
      'Ready-to-use structured starter template that students can copy or adapt for hands-on practice.',
    starterContent: `<!-- TechnoSchool Starter Template | ${selectedClass.name} - Ch ${chapter.number} -->
Title: ${chapter.title}
Student Name: ______________________
Roll Number:  ______________________
Date:         ______________________

Notes & Observations:
- Key Concept 1:
- Key Concept 2:
- Output / Result Verified: [ ] Yes  [ ] Needs Practice`,
  },
  {
    id: 'tpl-rubric',
    title: 'Teacher Evaluation Checklist',
    format: 'Assessment Rubric',
    description:
      'Quick classroom rubric for teachers to grade student practical work offline.',
    starterContent: `TechnoSchool Practical Evaluation — ${selectedClass.name} (Chapter ${chapter.number})
1. Concept Understanding (4 Marks)
2. Hands-on Execution & Accuracy (4 Marks)
3. Creativity & Lab Discipline (2 Marks)
Total: 10 Marks`,
  },
];

export const TemplateViewer: React.FC<TemplateViewerProps> = ({
  selectedClass,
  chapter,
  onBack,
}) => {
  const templates =
    chapter.template?.items && chapter.template.items.length > 0
      ? chapter.template.items
      : buildDefaultTemplates(selectedClass, chapter);

  const [selected, setSelected] = useState<TemplateResource>(templates[0]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleCopy = async (tpl: TemplateResource) => {
    if (!tpl.starterContent) return;
    try {
      await navigator.clipboard.writeText(tpl.starterContent);
      setCopiedId(tpl.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleOpenFile = async (tpl: TemplateResource) => {
    if (!tpl.filePath) return;
    if (window.technoAPI?.launchAsset) {
      const res = await window.technoAPI.launchAsset(tpl.filePath);
      setStatusMsg(res.ok ? `Opened ${tpl.title}` : res.error || 'Unable to open file.');
    } else {
      setStatusMsg('Native template files open in Desktop App (npm run dev).');
    }
  };

  return (
    <div className="animate-fade-slide-up mx-auto flex h-[calc(100vh-65px)] max-w-7xl flex-col gap-4 px-4 py-5 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs transition hover:bg-slate-50"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-amber-600 uppercase">
              <LayoutTemplate className="h-3.5 w-3.5" />
              <span>
                {selectedClass.name} • Chapter {chapter.number} • Templates
              </span>
            </div>
            <h1 className="text-xl font-extrabold text-[#112236] sm:text-2xl">
              {chapter.title} — Classroom Templates
            </h1>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 ring-1 ring-amber-200">
          <Sparkles className="h-3.5 w-3.5" />
          {templates.length} Ready Templates
        </span>
      </div>

      {/* Main 2-Column Template Workspace */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Tabbed Folder Template List */}
        <aside className="space-y-3 overflow-y-auto pr-1 lg:col-span-4">
          {templates.map((tpl) => {
            const isActive = selected.id === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => setSelected(tpl)}
                className={`relative flex w-full overflow-hidden rounded-2xl border-2 text-left transition ${
                  isActive
                    ? 'border-amber-500 bg-amber-50/70 shadow-md'
                    : 'border-slate-200 bg-white hover:border-amber-300 hover:bg-amber-50/30'
                }`}
              >
                <div
                  className={`w-2 shrink-0 ${
                    isActive ? 'bg-gradient-to-b from-amber-500 to-orange-500' : 'bg-slate-200'
                  }`}
                />
                <div className="p-4">
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-white px-2 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-700 uppercase ring-1 ring-amber-200">
                      <FileText className="h-3 w-3" />
                      {tpl.format}
                    </span>
                  </div>
                  <h2 className="text-sm font-extrabold text-[#112236]">
                    {tpl.title}
                  </h2>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Right: School Worksheet / Template Preview */}
        <section className="book-card flex min-h-0 flex-col overflow-hidden border border-slate-200 bg-white lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-100 bg-gradient-to-r from-amber-50 via-white to-[#FFF6E9] px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm">
                <FileCode2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-[#112236]">
                  {selected.title}
                </h3>
                <p className="text-[11px] font-bold tracking-wider text-amber-700 uppercase">
                  {selected.format}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {selected.starterContent && (
                <button
                  type="button"
                  onClick={() => handleCopy(selected)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#009688] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#00796B]"
                >
                  {copiedId === selected.id ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>Copy Template</span>
                    </>
                  )}
                </button>
              )}

              {selected.filePath && (
                <button
                  type="button"
                  onClick={() => handleOpenFile(selected)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#112236] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#1a3350]"
                >
                  <ExternalLink className="h-4 w-4" />
                  <span>Open File</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-1 flex-col items-center justify-center overflow-y-auto p-6">
            {selected.filePath && /\.(bmp|png|jpg|jpeg|gif)$/i.test(selected.filePath) ? (
              <div className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
                <img
                  src={`techno://media/${encodeURI(selected.filePath)}`}
                  alt={selected.title}
                  className="mx-auto max-h-[60vh] rounded-xl object-contain shadow-sm"
                />
              </div>
            ) : selected.starterContent ? (
              <pre className="w-full overflow-x-auto rounded-2xl bg-[#0E1E32] p-5 font-mono text-xs leading-relaxed text-teal-100 shadow-inner sm:text-sm">
                {selected.starterContent}
              </pre>
            ) : (
              /* Clean School Worksheet Launcher Card for .docx / .xlsx / .pptx files */
              <div className="pattern-ruled relative flex w-full max-w-md flex-col items-center overflow-hidden rounded-3xl border-2 border-dashed border-amber-300/90 bg-gradient-to-b from-amber-50/60 to-white px-8 py-12 text-center shadow-xs">
                <div className="pointer-events-none absolute right-4 bottom-3 text-amber-500/[0.08]">
                  {getChapterTopicIcon(chapter.title, 'h-24 w-24')}
                </div>
                <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-lg shadow-amber-500/25">
                  <FileText className="h-10 w-10" />
                </div>
                <span className="rounded-full bg-white px-3 py-1 text-[10px] font-extrabold tracking-wider text-amber-700 uppercase ring-1 ring-amber-200">
                  {selected.format} Worksheet
                </span>
                <h4 className="mt-3 text-lg font-extrabold text-[#112236]">
                  {selected.title}
                </h4>
                {selected.filePath && (
                  <button
                    type="button"
                    onClick={() => handleOpenFile(selected)}
                    className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#FF7A00] to-[#D95F00] px-7 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-orange-500/20 transition hover:-translate-y-0.5 hover:brightness-110"
                  >
                    <ExternalLink className="h-4 w-4" />
                    <span>Open File</span>
                  </button>
                )}
              </div>
            )}
            {statusMsg && (
              <p className="mt-3 text-xs font-semibold text-[#009688]">
                {statusMsg}
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
