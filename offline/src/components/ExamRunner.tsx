import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Award,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  RotateCcw,
  Star,
  X,
  XCircle,
} from 'lucide-react';
import { ConfettiBurst } from './ConfettiBurst';
import { TechnoBuddy } from './TechnoBuddy';
import { ModeArtwork } from './ModeArtwork';
import { FloatingDoodles } from './FloatingDoodles';
import { playFanfare, playGentleTryAgain, playPop } from '../utils/sounds';
import { recordQuizResultForStickers } from '../utils/stickers';
import {
  ChapterItem,
  ClassItem,
  ExamData,
  ExamResultRecord,
  RichExamPayload,
} from '../types/curriculum';

interface ExamRunnerProps {
  selectedClass: ClassItem;
  chapter: ChapterItem;
  onBack: () => void;
}

type QuestionKind =
  | 'TRUE/FALSE'
  | 'MULTIPLE CHOICE'
  | 'MULTIPLE RESPONSE'
  | 'MATCHING'
  | 'SEQUENCE'
  | 'FILL IN THE BLANKS'
  | 'IMAGE IDENTIFICATION'
  | 'MISSING LETTERS'
  | 'PICTURE LABELLING';

interface NormalizedQuestion {
  id: string;
  partLabel: string;
  type: QuestionKind;
  marks: number;
  caseSensitive?: boolean;
  questionHtml: string;
  optionsHtml: string[];
  correctIndices: number[];
  leftItemsHtml?: string[];
  rightItemsHtml?: string[];
  correctMatches?: Record<number, number>;
  sequenceCorrect?: string[];
  sequenceInitial?: string[];
  acceptedTextAnswers?: string[];
  labelAnswers?: string[];
  explanation?: string;
}

const FALLBACK_EXAM = (chapter: ChapterItem): ExamData => ({
  title: `Chapter ${chapter.number}: ${chapter.title}`,
  durationMinutes: chapter.exam.durationMinutes || 10,
  passingPercentage: 50,
  questions: [
    {
      id: 'fq1',
      question: `What is the primary topic covered in "${chapter.title}"?`,
      options: [chapter.title, 'Unrelated topic', 'Manual typewriting', 'None of the above'],
      correctIndex: 0,
      explanation: `This chapter focuses on ${chapter.title}.`,
    },
    {
      id: 'fq2',
      question: 'Which approach does TechnoSchool use in ICT labs?',
      options: ['Rote learning', 'One Period, One Project', 'Paper-only theory', 'None'],
      correctIndex: 1,
      explanation: 'TechnoSchool emphasizes hands-on, project-based learning.',
    },
  ],
});

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function deterministicShuffle<T>(arr: T[], seed: number): T[] {
  const copy = [...arr];
  let s = seed || 42;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (s * 16807) % 2147483647;
    const j = s % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  // Ensure shuffled differs from original when length > 1
  if (copy.length > 1 && copy.every((v, idx) => v === arr[idx])) {
    [copy[0], copy[1]] = [copy[1], copy[0]];
  }
  return copy;
}

function normStr(val: string, caseSensitive?: boolean): string {
  const cleaned = val.trim().replace(/\s+/g, ' ');
  return caseSensitive ? cleaned : cleaned.toLowerCase();
}

function normalizeRichExam(payload: RichExamPayload): {
  title: string;
  durationMinutes: number;
  totalMarks: number;
  passingPercentage: number;
  questions: NormalizedQuestion[];
} {
  const questions: NormalizedQuestion[] = [];

  for (const part of payload.QUESTION_DETAILS || []) {
    for (const q of part.questions || []) {
      const qType = (q.QUESTION_TYPE || part.questionType || 'MULTIPLE CHOICE')
        .trim()
        .toUpperCase();
      const partLabel = `Part ${part.partName} • ${part.heading || qType}`;
      const caseSensitive = String(q.IS_CASE_SENSITIVE || '').toLowerCase() === 'true';

      if (qType === 'TRUE/FALSE') {
        const isTrue = String(q.CORRECT_ANSWER || '').trim().toLowerCase() === 'true';
        questions.push({
          id: `rq-${q.ID}`,
          partLabel,
          type: 'TRUE/FALSE',
          marks: q.MARK || 1,
          questionHtml: q.QUESTION,
          optionsHtml: ['True', 'False'],
          correctIndices: [isTrue ? 0 : 1],
        });
      } else if (qType === 'MATCHING') {
        const left = safeParseJson<{ items?: string[] }>(q.LEFT_ITEMS, { items: [] }).items || [];
        const right = safeParseJson<{ items?: string[] }>(q.RIGHT_ITEMS, { items: [] }).items || [];
        const rawMatches = safeParseJson<Record<string, number>>(q.CORRECT_MATCHES, {});
        const correctMatches: Record<number, number> = {};
        for (const [k, v] of Object.entries(rawMatches)) {
          correctMatches[Number(k)] = Number(v);
        }
        questions.push({
          id: `rq-${q.ID}`,
          partLabel,
          type: 'MATCHING',
          marks: q.MARK || 1,
          questionHtml: q.QUESTION,
          optionsHtml: [],
          correctIndices: [],
          leftItemsHtml: left,
          rightItemsHtml: right,
          correctMatches,
        });
      } else if (qType === 'SEQUENCE') {
        const seqCorrect = safeParseJson<string[]>(q.SEQUENCE_ANSWER, []).filter(Boolean);
        questions.push({
          id: `rq-${q.ID}`,
          partLabel,
          type: 'SEQUENCE',
          marks: q.MARK || seqCorrect.length || 1,
          questionHtml: q.QUESTION,
          optionsHtml: [],
          correctIndices: [],
          sequenceCorrect: seqCorrect,
          sequenceInitial: deterministicShuffle(seqCorrect, q.ID),
        });
      } else if (qType === 'FILL IN THE BLANKS' || qType === 'IMAGE IDENTIFICATION') {
        const accepted = safeParseJson<string[]>(q.FILLBLANK_ANSWER, []).filter(Boolean);
        if (accepted.length === 0 && q.CORRECT_ANSWER) accepted.push(q.CORRECT_ANSWER);
        questions.push({
          id: `rq-${q.ID}`,
          partLabel,
          type: qType as QuestionKind,
          marks: q.MARK || 1,
          caseSensitive,
          questionHtml: q.QUESTION,
          optionsHtml: [],
          correctIndices: [],
          acceptedTextAnswers: accepted,
        });
      } else if (qType === 'MISSING LETTERS') {
        const ans = String(q.CORRECT_ANSWER || '').trim();
        questions.push({
          id: `rq-${q.ID}`,
          partLabel,
          type: 'MISSING LETTERS',
          marks: q.MARK || 1,
          caseSensitive,
          questionHtml: q.QUESTION,
          optionsHtml: [],
          correctIndices: [],
          acceptedTextAnswers: ans ? [ans] : [],
        });
      } else if (qType === 'PICTURE LABELLING') {
        const labels = safeParseJson<string[]>(q.LABELLING_ANSWER, []).filter(Boolean);
        questions.push({
          id: `rq-${q.ID}`,
          partLabel,
          type: 'PICTURE LABELLING',
          marks: q.MARK || labels.length || 1,
          caseSensitive,
          questionHtml: q.QUESTION,
          optionsHtml: [],
          correctIndices: [],
          labelAnswers: labels,
        });
      } else if (qType === 'MULTIPLE RESPONSE') {
        const opts = safeParseJson<string[]>(q.MULTIPLE_RESPONSE_OPTIONS, []).filter(Boolean);
        const ans = safeParseJson<number[]>(q.MULTIPLE_RESPONSE_ANSWER, []);
        questions.push({
          id: `rq-${q.ID}`,
          partLabel,
          type: 'MULTIPLE RESPONSE',
          marks: q.MARK || 1,
          questionHtml: q.QUESTION,
          optionsHtml: opts,
          correctIndices: ans.slice().sort((a, b) => a - b),
        });
      } else {
        const opts = [q.OPTION_A, q.OPTION_B, q.OPTION_C, q.OPTION_D].filter(
          (o): o is string => Boolean(o && o.trim())
        );
        const letter = String(q.CORRECT_ANSWER || 'A').trim().toUpperCase();
        const idxMap: Record<string, number> = { A: 0, B: 1, C: 2, D: 3 };
        questions.push({
          id: `rq-${q.ID}`,
          partLabel,
          type: 'MULTIPLE CHOICE',
          marks: q.MARK || 1,
          questionHtml: q.QUESTION,
          optionsHtml: opts,
          correctIndices: [idxMap[letter] ?? 0],
        });
      }
    }
  }

  const computedMarks = questions.reduce((s, q) => s + q.marks, 0);
  const totalMarks = payload.TOTAL_MARKS || computedMarks;
  const passPct =
    payload.PASS_MARKS && totalMarks > 0
      ? Math.round((payload.PASS_MARKS / totalMarks) * 100)
      : 40;

  return {
    title: payload.EXAM_TITLE || payload.EXAM_ID || 'Practice Test',
    durationMinutes: Number(payload.DURATION) || 45,
    totalMarks,
    passingPercentage: passPct,
    questions,
  };
}

const MATCH_COLORS = [
  '#009688',
  '#FF7A00',
  '#2563EB',
  '#7C3AED',
  '#DB2777',
  '#059669',
  '#D97706',
  '#0891B2',
];

interface PuzzleMatchBoardProps {
  leftItemsHtml: string[];
  rightItemsHtml: string[];
  value: Record<number, number>;
  onChange: (next: Record<number, number>) => void;
}

const PuzzleMatchBoard: React.FC<PuzzleMatchBoardProps> = ({
  leftItemsHtml,
  rightItemsHtml,
  value,
  onChange,
}) => {
  const [pickedRightIdx, setPickedRightIdx] = useState<number | null>(null);
  const [hoverLeftIdx, setHoverLeftIdx] = useState<number | null>(null);

  const connectPair = (lIdx: number, rIdx: number) => {
    const next: Record<number, number> = {};
    for (const [k, v] of Object.entries(value)) {
      const keyNum = Number(k);
      if (keyNum !== lIdx && v !== rIdx) {
        next[keyNum] = v;
      }
    }
    next[lIdx] = rIdx;
    onChange(next);
  };

  const disconnectLeft = (lIdx: number) => {
    const next = { ...value };
    delete next[lIdx];
    onChange(next);
  };

  const usedRightSet = new Set(Object.values(value));
  const availableRightItems = rightItemsHtml
    .map((html, rIdx) => ({ html, rIdx }))
    .filter(({ rIdx }) => !usedRightSet.has(rIdx));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-bold text-[#00796B]">
          Drag a puzzle piece from the right tray and snap it onto its matching piece on the left (or click a piece then click a slot):
        </p>
        {Object.keys(value).length > 0 && (
          <button
            type="button"
            onClick={() => onChange({})}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
          >
            Reset Puzzle
          </button>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Interlocking Puzzle Rows */}
        <div className="space-y-3 lg:col-span-7">
          <div className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
            Snap Puzzle Pairs
          </div>
          {leftItemsHtml.map((leftHtml, lIdx) => {
            const matchedRightIdx = value[lIdx];
            const isMatched = matchedRightIdx !== undefined;
            const color = MATCH_COLORS[lIdx % MATCH_COLORS.length];
            const isHot = hoverLeftIdx === lIdx || (!isMatched && pickedRightIdx !== null);

            return (
              <div
                key={lIdx}
                onDragOver={(e) => {
                  e.preventDefault();
                  setHoverLeftIdx(lIdx);
                }}
                onDragLeave={() => setHoverLeftIdx((curr) => (curr === lIdx ? null : curr))}
                onDrop={(e) => {
                  e.preventDefault();
                  const raw = e.dataTransfer.getData('text/plain');
                  const rIdx = raw !== '' ? Number(raw) : pickedRightIdx;
                  if (rIdx !== null && Number.isFinite(rIdx)) {
                    connectPair(lIdx, rIdx);
                  }
                  setPickedRightIdx(null);
                  setHoverLeftIdx(null);
                }}
                onClick={() => {
                  if (pickedRightIdx !== null) {
                    connectPair(lIdx, pickedRightIdx);
                    setPickedRightIdx(null);
                  }
                }}
                className={`flex min-h-[76px] items-stretch transition ${
                  pickedRightIdx !== null && !isMatched ? 'cursor-pointer' : ''
                }`}
              >
                {/* LEFT PUZZLE PIECE (with protruding tab on right edge) */}
                <div
                  className="relative flex flex-1 items-center gap-3 rounded-l-2xl border-2 bg-white px-3.5 py-2.5 pr-6 shadow-xs"
                  style={{ borderColor: color }}
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold text-white"
                    style={{ backgroundColor: color }}
                  >
                    {lIdx + 1}
                  </span>
                  <div
                    className="min-w-0 flex-1 text-xs font-bold text-[#112236] sm:text-sm [&_figure]:m-0 [&_img]:h-14 [&_img]:w-14 [&_img]:rounded-lg [&_img]:border [&_img]:border-slate-100 [&_img]:bg-white [&_img]:object-contain [&_img]:p-1 [&_p]:m-0"
                    dangerouslySetInnerHTML={{ __html: leftHtml }}
                  />

                  {/* Protruding Jigsaw Tab (Right Edge) */}
                  <span
                    className="pointer-events-none absolute top-1/2 -right-[13px] z-20 h-6 w-6 -translate-y-1/2 rounded-full border-2 bg-white"
                    style={{
                      borderColor: color,
                      clipPath: 'inset(0 0 0 46%)',
                    }}
                  />
                  {/* Mask vertical seam inside tab */}
                  <span className="pointer-events-none absolute top-1/2 -right-[2px] z-10 h-5 w-[6px] -translate-y-1/2 bg-white" />
                </div>

                {/* RIGHT PUZZLE PIECE (Snapped OR Empty Socket) */}
                {isMatched ? (
                  <div
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', String(matchedRightIdx));
                      setPickedRightIdx(matchedRightIdx);
                    }}
                    onDragEnd={() => setPickedRightIdx(null)}
                    className="relative flex flex-1 cursor-grab items-center justify-between gap-2 rounded-r-2xl border-2 border-l-0 py-2.5 pr-2.5 pl-6 shadow-xs active:cursor-grabbing"
                    style={{
                      borderColor: color,
                      backgroundColor: `${color}12`,
                    }}
                  >
                    {/* Inner concave socket shadow matching left tab */}
                    <div
                      className="min-w-0 flex-1 text-xs font-bold text-[#112236] sm:text-sm [&_figure]:m-0 [&_img]:h-14 [&_img]:w-14 [&_img]:rounded-lg [&_img]:bg-white [&_img]:object-contain [&_img]:p-1 [&_p]:m-0"
                      dangerouslySetInnerHTML={{ __html: rightItemsHtml[matchedRightIdx] || '' }}
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        disconnectLeft(lIdx);
                      }}
                      title="Unsnap puzzle piece"
                      className="shrink-0 rounded-full bg-white/90 p-1 text-slate-400 shadow-xs transition hover:bg-red-50 hover:text-red-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div
                    className={`relative flex flex-1 items-center justify-center rounded-r-2xl border-2 border-l-0 border-dashed px-4 pl-6 text-center transition ${
                      hoverLeftIdx === lIdx
                        ? 'border-[#FF7A00] bg-orange-50'
                        : isHot
                        ? 'border-[#009688] bg-teal-50/40'
                        : 'border-slate-300 bg-slate-50/80'
                    }`}
                  >
                    <span className="text-[11px] font-bold text-slate-400">
                      {hoverLeftIdx === lIdx ? 'Release to Snap!' : 'Snap piece here'}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Right: Puzzle Pieces Tray */}
        <div className="space-y-3 lg:col-span-5">
          <div className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
            Puzzle Pieces ({availableRightItems.length} left)
          </div>

          {availableRightItems.length === 0 ? (
            <div className="flex min-h-[120px] flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-emerald-200 bg-emerald-50/60 p-5 text-center">
              <Check className="h-6 w-6 text-emerald-600" />
              <span className="text-xs font-extrabold text-emerald-700">
                All puzzle pieces snapped!
              </span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {availableRightItems.map(({ html, rIdx }) => {
                const isPicked = pickedRightIdx === rIdx;
                return (
                  <div
                    key={rIdx}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData('text/plain', String(rIdx));
                      setPickedRightIdx(rIdx);
                    }}
                    onDragEnd={() => setPickedRightIdx(null)}
                    onClick={() => setPickedRightIdx((curr) => (curr === rIdx ? null : rIdx))}
                    className={`relative flex min-h-[68px] cursor-grab items-center rounded-2xl border-2 bg-white px-4 py-2.5 pl-6 shadow-xs transition active:cursor-grabbing ${
                      isPicked
                        ? 'border-[#FF7A00] bg-orange-50/60 ring-2 ring-[#FF7A00]/25'
                        : 'border-slate-200 hover:border-[#009688] hover:shadow-md'
                    }`}
                  >
                    {/* Concave Puzzle Cutout Notch on Left Edge */}
                    <span
                      className={`pointer-events-none absolute top-1/2 -left-[11px] h-5 w-5 -translate-y-1/2 rounded-full border-2 bg-[#f8fafc] transition ${
                        isPicked ? 'border-[#FF7A00]' : 'border-slate-200'
                      }`}
                      style={{
                        clipPath: 'inset(0 0 0 46%)',
                      }}
                    />

                    <div
                      className="flex min-w-0 flex-1 items-center justify-center text-xs font-bold text-[#112236] sm:text-sm [&_figure]:m-0 [&_img]:h-14 [&_img]:w-14 [&_img]:rounded-lg [&_img]:object-contain [&_p]:m-0"
                      dangerouslySetInnerHTML={{ __html: html }}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const ExamRunner: React.FC<ExamRunnerProps> = ({
  selectedClass,
  chapter,
  onBack,
}) => {
  const [loadedRichExam, setLoadedRichExam] = useState<RichExamPayload | null>(
    chapter.exam.richExam || null
  );

  useEffect(() => {
    setLoadedRichExam(chapter.exam.richExam || null);
    if (!chapter.exam.richExam && chapter.exam.examUrl) {
      fetch(chapter.exam.examUrl)
        .then((r) => (r.ok ? r.json() : null))
        .then((data: RichExamPayload | null) => {
          if (data && Array.isArray(data.QUESTION_DETAILS)) {
            setLoadedRichExam(data);
          }
        })
        .catch(() => {});
    }
  }, [chapter.id, chapter.exam.richExam, chapter.exam.examUrl]);

  const examBundle = useMemo(() => {
    if (loadedRichExam) {
      return normalizeRichExam(loadedRichExam);
    }
    const base = chapter.exam.demoExam || FALLBACK_EXAM(chapter);
    const questions: NormalizedQuestion[] = base.questions.map((q) => ({
      id: q.id,
      partLabel: `Chapter ${chapter.number} • Multiple Choice`,
      type: 'MULTIPLE CHOICE',
      marks: 1,
      questionHtml: q.question,
      optionsHtml: q.options,
      correctIndices: [q.correctIndex],
      explanation: q.explanation,
    }));
    return {
      title: base.title,
      durationMinutes: base.durationMinutes,
      totalMarks: questions.length,
      passingPercentage: base.passingPercentage,
      questions,
    };
  }, [loadedRichExam, chapter]);

  const questions = examBundle.questions;
  const [phase, setPhase] = useState<'intro' | 'active' | 'result'>('intro');
  const [newStickersCount, setNewStickersCount] = useState(0);
  const [currentIdx, setCurrentIdx] = useState(0);

  // Answers state for all 9 types
  const [answers, setAnswers] = useState<Record<string, number[]>>({});
  const [matchAnswers, setMatchAnswers] = useState<Record<string, Record<number, number>>>({});
  const [seqAnswers, setSeqAnswers] = useState<Record<string, string[]>>({});
  const [textAnswers, setTextAnswers] = useState<Record<string, string>>({});
  const [labelAnswers, setLabelAnswers] = useState<Record<string, string[]>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(examBundle.durationMinutes * 60);

  // Drag & Drop helper state (for Sequence & Picture Labelling)
  const [dragSeqPayload, setDragSeqPayload] = useState<{ text: string; fromSlot?: number } | null>(null);
  const [dragLabelPayload, setDragLabelPayload] = useState<{ text: string; fromSlot?: number } | null>(null);

  // Confirmation Modals
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);

  useEffect(() => {
    if (phase !== 'active') return;
    if (secondsLeft <= 0) {
      confirmAndSubmit();
      return;
    }
    const timer = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, secondsLeft]);

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const startExam = () => {
    setAnswers({});
    setMatchAnswers({});
    setTextAnswers({});
    setLabelAnswers({});
    setFlagged({});
    setSeqAnswers({});
    setCurrentIdx(0);
    setSecondsLeft(examBundle.durationMinutes * 60);
    setShowSubmitModal(false);
    setShowExitModal(false);
    setPhase('active');
  };

  const getScoreForQuestion = (q: NormalizedQuestion): number => {
    if (q.type === 'MATCHING') {
      const userMap = matchAnswers[q.id] || {};
      const expected = q.correctMatches || {};
      const keys = Object.keys(expected);
      if (keys.length === 0) return 0;
      const correctCount = keys.filter((k) => userMap[Number(k)] === expected[Number(k)]).length;
      return Math.round((correctCount / keys.length) * q.marks);
    }
    if (q.type === 'SEQUENCE') {
      const userArr = seqAnswers[q.id] || [];
      const expArr = q.sequenceCorrect || [];
      if (expArr.length === 0) return 0;
      return userArr.length === expArr.length && userArr.every((v, i) => v === expArr[i])
        ? q.marks
        : 0;
    }
    if (
      q.type === 'FILL IN THE BLANKS' ||
      q.type === 'IMAGE IDENTIFICATION' ||
      q.type === 'MISSING LETTERS'
    ) {
      const val = normStr(textAnswers[q.id] || '', q.caseSensitive);
      if (!val) return 0;
      const accepted = (q.acceptedTextAnswers || []).map((a) => normStr(a, q.caseSensitive));
      return accepted.includes(val) ? q.marks : 0;
    }
    if (q.type === 'PICTURE LABELLING') {
      const exp = q.labelAnswers || [];
      const userArr = labelAnswers[q.id] || [];
      if (exp.length === 0) return 0;
      const okCount = exp.filter(
        (ans, idx) => normStr(userArr[idx] || '', q.caseSensitive) === normStr(ans, q.caseSensitive)
      ).length;
      return Math.round((okCount / exp.length) * q.marks);
    }
    const userArr = (answers[q.id] || []).slice().sort((a, b) => a - b);
    const expArr = q.correctIndices.slice().sort((a, b) => a - b);
    return userArr.length === expArr.length && userArr.every((v, i) => v === expArr[i])
      ? q.marks
      : 0;
  };

  const isQuestionCorrect = (q: NormalizedQuestion): boolean =>
    getScoreForQuestion(q) === q.marks;

  const isQuestionAnswered = (q: NormalizedQuestion): boolean => {
    if (q.type === 'MATCHING') {
      const userMap = matchAnswers[q.id] || {};
      return (q.leftItemsHtml?.length || 0) > 0 && Object.keys(userMap).length === q.leftItemsHtml?.length;
    }
    if (q.type === 'SEQUENCE') {
      return (seqAnswers[q.id] || []).some((v) => v && v.trim().length > 0);
    }
    if (
      q.type === 'FILL IN THE BLANKS' ||
      q.type === 'IMAGE IDENTIFICATION' ||
      q.type === 'MISSING LETTERS'
    ) {
      return Boolean((textAnswers[q.id] || '').trim());
    }
    if (q.type === 'PICTURE LABELLING') {
      const userArr = labelAnswers[q.id] || [];
      return userArr.some((v) => v && v.trim().length > 0);
    }
    return (answers[q.id] || []).length > 0;
  };

  const earnedMarks = questions.reduce((sum, q) => sum + getScoreForQuestion(q), 0);

  const confirmAndSubmit = () => {
    setShowSubmitModal(false);
    const percentage =
      examBundle.totalMarks > 0 ? Math.round((earnedMarks / examBundle.totalMarks) * 100) : 0;
    const record: ExamResultRecord = {
      id: `${Date.now()}`,
      studentName: 'Student',
      rollNumber: '-',
      classId: selectedClass.id,
      className: selectedClass.name,
      chapterId: chapter.id,
      chapterTitle: chapter.title,
      score: earnedMarks,
      totalQuestions: examBundle.totalMarks,
      percentage,
      passed: percentage >= examBundle.passingPercentage,
      submittedAt: new Date().toISOString(),
    };
    try {
      const existing = JSON.parse(localStorage.getItem('technoschool_exam_history') || '[]');
      localStorage.setItem(
        'technoschool_exam_history',
        JSON.stringify([record, ...existing].slice(0, 50))
      );
    } catch {
      // ignore
    }
    const didPass = percentage >= examBundle.passingPercentage;
    if (didPass) playFanfare();
    else playGentleTryAgain();
    const newly = recordQuizResultForStickers(percentage, didPass);
    setNewStickersCount(newly.length);
    setPhase('result');
  };

  // 1. INTRO SCREEN — Hardcover Quiz Booklet Cover
  if (phase === 'intro') {
    return (
      <div className="animate-fade-slide-up relative mx-auto flex min-h-[calc(100vh-88px)] max-w-5xl flex-col justify-center px-4 py-8 sm:px-6">
        <FloatingDoodles className="opacity-70" />

        <div className="relative z-10 mb-4">
          <button
            type="button"
            onClick={onBack}
            className="jelly-btn inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:border-[#FF7A00]/50 hover:text-[#D95F00]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
        </div>

        <div className="book-card relative z-10 flex overflow-hidden rounded-3xl border-2 border-slate-200/90 bg-white shadow-xl">
          {/* Vibrant Orange Stitched Book Spine */}
          <div className="relative w-4 shrink-0 bg-gradient-to-b from-[#FF7A00] to-[#D95F00]">
            <div className="book-spine-groove absolute inset-0" />
          </div>

          <div className="relative grid flex-1 md:grid-cols-12">
            {/* Clipped Quiz Ribbon Bookmark */}
            <div className="bookmark-ribbon absolute top-0 right-7 z-20 bg-gradient-to-b from-[#FF7A00] to-[#D95F00] px-3 pt-2 pb-3 text-[9px] font-extrabold tracking-wider text-white uppercase shadow-sm">
              Quiz
            </div>

            {/* Left Column: 3D Pixar-Style Practice Test Illustration + TechnoBuddy */}
            <div className="flex flex-col items-center justify-between gap-4 bg-gradient-to-br from-[#FFF4E6] via-[#FFFBF5] to-[#E2F5F2]/70 p-6 md:col-span-5">
              <div className="w-full overflow-hidden rounded-3xl border-4 border-white shadow-lg transition-transform duration-300 hover:scale-[1.03]">
                <ModeArtwork mode="exam" className="h-56 w-full md:h-64" />
              </div>
              <TechnoBuddy mood="wave" size="sm" message="Ready to earn a star?" />
            </div>

            {/* Right Column: Quiz Details, Friendly Tips & Shimmer CTA */}
            <div className="pattern-ruled flex flex-col justify-between p-7 sm:p-9 md:col-span-7">
              <div>
                <span className="inline-block rounded-full bg-orange-50 px-3 py-1 text-[11px] font-extrabold tracking-wider text-[#D95F00] uppercase shadow-xs ring-1 ring-orange-200">
                  {selectedClass.name} • Chapter {chapter.number} • Practice Test
                </span>

                <h1 className="mt-3 pr-10 text-2xl font-extrabold tracking-tight text-[#0A111F] sm:text-3xl">
                  {examBundle.title}
                </h1>

                <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
                  <div className="rounded-2xl border border-slate-200 bg-white px-3 py-3 shadow-xs">
                    <div className="text-xl font-extrabold text-[#112236]">{questions.length}</div>
                    <div className="text-[10px] font-bold tracking-wide text-slate-500 uppercase">
                      Questions
                    </div>
                  </div>
                  <div className="rounded-2xl border border-teal-200 bg-teal-50/60 px-3 py-3 shadow-xs">
                    <div className="text-xl font-extrabold text-[#00796B]">{examBundle.totalMarks}</div>
                    <div className="text-[10px] font-bold tracking-wide text-[#00796B] uppercase">
                      Total Marks
                    </div>
                  </div>
                  <div className="rounded-2xl border border-orange-200 bg-orange-50/60 px-3 py-3 shadow-xs">
                    <div className="text-xl font-extrabold text-[#D95F00]">{examBundle.durationMinutes}m</div>
                    <div className="text-[10px] font-bold tracking-wide text-[#D95F00] uppercase">
                      Minutes
                    </div>
                  </div>
                </div>

                <div className="mt-5 space-y-2 rounded-2xl border border-dashed border-slate-200 bg-white/90 p-4 text-xs font-semibold text-slate-600">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#009688]" />
                    <span>Read each question carefully &amp; answer at your own pace.</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FF7A00]" />
                    <span>See all correct answers in the Answer Key Review at the end.</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Star className="h-4 w-4 shrink-0 fill-amber-400 text-amber-400" />
                    <span>Pass to unlock confetti &amp; shiny Trophy Stickers!</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  playPop();
                  startExam();
                }}
                className="shimmer-btn jelly-btn mt-6 w-full rounded-2xl bg-gradient-to-r from-[#FF7A00] to-[#D95F00] py-4 text-base font-extrabold text-white shadow-lg shadow-orange-500/25 transition hover:-translate-y-0.5 hover:brightness-110"
              >
                Start Practice Test ({questions.length} Questions • {examBundle.totalMarks} Marks)
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. ACTIVE EXAM SCREEN
  if (phase === 'active') {
    const q = questions[currentIdx];
    const answeredCount = questions.filter(isQuestionAnswered).length;
    const isLowTime = secondsLeft < 120;

    return (
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {/* Top Status Bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowExitModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-red-50 hover:border-red-200 hover:text-red-600"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Exit
            </button>
            <div>
              <div className="text-xs font-bold text-[#F36F00] uppercase">{q.partLabel}</div>
              <div className="text-sm font-extrabold text-[#112236]">
                Question {currentIdx + 1} of {questions.length} ({q.marks} Marks)
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div
              className={`flex items-center gap-2 rounded-xl px-4 py-2 font-mono text-sm font-extrabold ${
                isLowTime
                  ? 'animate-pulse bg-red-50 text-red-600 ring-1 ring-red-200'
                  : 'bg-slate-100 text-[#112236]'
              }`}
            >
              <Clock className="h-4 w-4" />
              <span>{formatTimer(secondsLeft)}</span>
            </div>

            <button
              type="button"
              onClick={() => setShowSubmitModal(true)}
              className="rounded-xl bg-[#009688] px-5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#00796B]"
            >
              Submit Test
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-8">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div
                className="prose prose-sm max-w-none text-base font-bold text-[#112236] [&_figure]:mt-3 [&_img]:max-w-full [&_img]:rounded-xl [&_img]:border [&_img]:border-slate-200 [&_img]:bg-slate-50 [&_img]:p-1.5"
                dangerouslySetInnerHTML={{ __html: q.questionHtml }}
              />

              <button
                type="button"
                onClick={() => setFlagged((f) => ({ ...f, [q.id]: !f[q.id] }))}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  flagged[q.id]
                    ? 'border-amber-300 bg-amber-50 text-amber-700'
                    : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                }`}
              >
                <Flag className="h-3.5 w-3.5" />
                <span>{flagged[q.id] ? 'Flagged' : 'Flag'}</span>
              </button>
            </div>

            {/* TRUE/FALSE, MULTIPLE CHOICE, MULTIPLE RESPONSE */}
            {(q.type === 'TRUE/FALSE' ||
              q.type === 'MULTIPLE CHOICE' ||
              q.type === 'MULTIPLE RESPONSE') && (
              <div className="space-y-3">
                {q.type === 'MULTIPLE RESPONSE' && (
                  <p className="text-xs font-bold text-[#00796B]">Select all correct answers:</p>
                )}
                {q.optionsHtml.map((optHtml, idx) => {
                  const currentArr = answers[q.id] || [];
                  const isSelected = currentArr.includes(idx);
                  const letter = String.fromCharCode(65 + idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        if (q.type === 'MULTIPLE RESPONSE') {
                          const next = isSelected
                            ? currentArr.filter((x) => x !== idx)
                            : [...currentArr, idx];
                          setAnswers((prev) => ({ ...prev, [q.id]: next }));
                        } else {
                          setAnswers((prev) => ({ ...prev, [q.id]: [idx] }));
                        }
                      }}
                      className={`flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition ${
                        isSelected
                          ? 'border-[#009688] bg-teal-50/70 ring-2 ring-[#009688]/20'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold ${
                          isSelected ? 'bg-[#009688] text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {letter}
                      </span>
                      <div
                        className="text-sm font-semibold text-slate-800 [&_p]:m-0"
                        dangerouslySetInnerHTML={{ __html: optHtml }}
                      />
                    </button>
                  );
                })}
              </div>
            )}

            {/* PUZZLE CONNECT MATCHING */}
            {q.type === 'MATCHING' && q.leftItemsHtml && q.rightItemsHtml && (
              <PuzzleMatchBoard
                leftItemsHtml={q.leftItemsHtml}
                rightItemsHtml={q.rightItemsHtml}
                value={matchAnswers[q.id] || {}}
                onChange={(next) =>
                  setMatchAnswers((prev) => ({ ...prev, [q.id]: next }))
                }
              />
            )}

            {/* DRAG-TO-BOX SEQUENCE (Arrange the Steps — No 6-dot handles) */}
            {q.type === 'SEQUENCE' && (() => {
              const pool = q.sequenceInitial || q.sequenceCorrect || [];
              const totalSlots = (q.sequenceCorrect || pool).length;
              const currentSlots = Array.from({ length: totalSlots }, (_, i) => seqAnswers[q.id]?.[i] || '');
              const usedSet = new Set(currentSlots.filter(Boolean));

              const setSlot = (slotIdx: number, text: string, fromSlot?: number) => {
                setSeqAnswers((prev) => {
                  const arr = Array.from({ length: totalSlots }, (_, i) => prev[q.id]?.[i] || '');
                  const prevVal = arr[slotIdx];
                  // Remove from old slot if moving/swapping
                  if (fromSlot !== undefined && fromSlot >= 0 && fromSlot < totalSlots) {
                    arr[fromSlot] = prevVal || '';
                  } else {
                    const existingIdx = arr.indexOf(text);
                    if (existingIdx !== -1 && existingIdx !== slotIdx) arr[existingIdx] = '';
                  }
                  arr[slotIdx] = text;
                  return { ...prev, [q.id]: arr };
                });
              };

              const clearSlot = (slotIdx: number) => {
                setSeqAnswers((prev) => {
                  const arr = Array.from({ length: totalSlots }, (_, i) => prev[q.id]?.[i] || '');
                  arr[slotIdx] = '';
                  return { ...prev, [q.id]: arr };
                });
              };

              const moveSlot = (from: number, to: number) => {
                if (to < 0 || to >= totalSlots) return;
                setSeqAnswers((prev) => {
                  const arr = Array.from({ length: totalSlots }, (_, i) => prev[q.id]?.[i] || '');
                  [arr[from], arr[to]] = [arr[to], arr[from]];
                  return { ...prev, [q.id]: arr };
                });
              };

              return (
                <div className="space-y-5">
                  <p className="text-xs font-bold text-[#00796B]">
                    Drag each step from the Steps Bank below and drop it into the correct Answer Box (or click a step then click a box):
                  </p>

                  {/* Answer Boxes (Step 1, Step 2, Step 3...) */}
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                      Answer Boxes (Correct Order)
                    </div>
                    {currentSlots.map((slotText, sIdx) => {
                      const isFilled = Boolean(slotText);
                      const isReadyToDrop = dragSeqPayload !== null;
                      return (
                        <div
                          key={sIdx}
                          draggable={isFilled}
                          onDragStart={(e) => {
                            if (!isFilled) return;
                            e.dataTransfer.setData('text/plain', JSON.stringify({ text: slotText, fromSlot: sIdx }));
                            setDragSeqPayload({ text: slotText, fromSlot: sIdx });
                          }}
                          onDragEnd={() => setDragSeqPayload(null)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            let payload = dragSeqPayload;
                            const raw = e.dataTransfer.getData('text/plain');
                            if (raw) {
                              try {
                                payload = JSON.parse(raw);
                              } catch {
                                payload = { text: raw };
                              }
                            }
                            if (payload?.text) {
                              setSlot(sIdx, payload.text, payload.fromSlot);
                            }
                            setDragSeqPayload(null);
                          }}
                          onClick={() => {
                            if (dragSeqPayload?.text) {
                              setSlot(sIdx, dragSeqPayload.text, dragSeqPayload.fromSlot);
                              setDragSeqPayload(null);
                            }
                          }}
                          className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-3.5 transition ${
                            isFilled
                              ? 'cursor-grab border-[#009688] bg-teal-50/50 active:cursor-grabbing'
                              : isReadyToDrop
                              ? 'cursor-pointer border-dashed border-[#FF7A00] bg-orange-50/40'
                              : 'border-dashed border-slate-300 bg-slate-50/70'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold text-white ${
                                isFilled ? 'bg-[#009688]' : 'bg-[#112236]'
                              }`}
                            >
                              {sIdx + 1}
                            </span>
                            {isFilled ? (
                              <span className="text-sm font-bold text-[#112236]">{slotText}</span>
                            ) : (
                              <span className="text-xs font-semibold text-slate-400">
                                Drop Step {sIdx + 1} answer here
                              </span>
                            )}
                          </div>

                          {isFilled && (
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                disabled={sIdx === 0}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveSlot(sIdx, sIdx - 1);
                                }}
                                title="Move up"
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={sIdx === totalSlots - 1}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  moveSlot(sIdx, sIdx + 1);
                                }}
                                title="Move down"
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  clearSlot(sIdx);
                                }}
                                title="Remove from box"
                                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-400 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Steps Bank (Draggable, NO 6-dot handles) */}
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                      Steps Bank (Drag to Answer Box)
                    </div>
                    <div className="grid gap-2.5">
                      {pool.map((stepText, idx) => {
                        const isUsed = usedSet.has(stepText);
                        const isPicked = dragSeqPayload?.text === stepText && dragSeqPayload.fromSlot === undefined;
                        return (
                          <div
                            key={`${stepText}-${idx}`}
                            draggable={!isUsed}
                            onDragStart={(e) => {
                              e.dataTransfer.setData('text/plain', JSON.stringify({ text: stepText }));
                              setDragSeqPayload({ text: stepText });
                            }}
                            onDragEnd={() => setDragSeqPayload(null)}
                            onClick={() => {
                              if (isUsed) return;
                              setDragSeqPayload((curr) =>
                                curr?.text === stepText && curr.fromSlot === undefined ? null : { text: stepText }
                              );
                            }}
                            className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-bold shadow-xs transition ${
                              isPicked
                                ? 'cursor-pointer border-[#FF7A00] bg-orange-50 text-[#112236] ring-2 ring-[#FF7A00]/30'
                                : isUsed
                                ? 'cursor-default border-emerald-200 bg-emerald-50/40 text-slate-400 line-through'
                                : 'cursor-grab border-slate-200 bg-white text-[#112236] hover:border-[#009688] active:cursor-grabbing'
                            }`}
                          >
                            <span>{stepText}</span>
                            {isUsed && <Check className="h-4 w-4 shrink-0 text-emerald-600" />}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* FILL IN THE BLANKS, IMAGE IDENTIFICATION, MISSING LETTERS */}
            {(q.type === 'FILL IN THE BLANKS' ||
              q.type === 'IMAGE IDENTIFICATION' ||
              q.type === 'MISSING LETTERS') && (
              <div className="space-y-3">
                <label className="block text-xs font-bold tracking-wider text-slate-600 uppercase">
                  Type Your Answer
                </label>
                <input
                  type="text"
                  value={textAnswers[q.id] || ''}
                  onChange={(e) =>
                    setTextAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                  }
                  placeholder="Enter your answer here..."
                  className="w-full rounded-2xl border border-slate-300 bg-slate-50/40 px-4 py-3.5 text-base font-bold text-[#0A111F] focus:border-[#009688] focus:bg-white focus:ring-2 focus:ring-[#009688]/20 focus:outline-none"
                />
              </div>
            )}

            {/* PICTURE LABELLING (Drag Answer Chips into Label Boxes) */}
            {q.type === 'PICTURE LABELLING' && q.labelAnswers && (() => {
              const totalLabels = q.labelAnswers.length;
              const currentSlots = Array.from({ length: totalLabels }, (_, i) => labelAnswers[q.id]?.[i] || '');
              const seed = Number(q.id.replace(/\D/g, '')) || 17;
              const wordBank = deterministicShuffle(q.labelAnswers, seed);
              const usedSet = new Set(currentSlots.filter(Boolean));

              const setLabelSlot = (slotIdx: number, text: string, fromSlot?: number) => {
                setLabelAnswers((prev) => {
                  const arr = Array.from({ length: totalLabels }, (_, i) => prev[q.id]?.[i] || '');
                  const prevVal = arr[slotIdx];
                  if (fromSlot !== undefined && fromSlot >= 0 && fromSlot < totalLabels) {
                    arr[fromSlot] = prevVal || '';
                  } else {
                    const existingIdx = arr.indexOf(text);
                    if (existingIdx !== -1 && existingIdx !== slotIdx) arr[existingIdx] = '';
                  }
                  arr[slotIdx] = text;
                  return { ...prev, [q.id]: arr };
                });
              };

              const clearLabelSlot = (slotIdx: number) => {
                setLabelAnswers((prev) => {
                  const arr = Array.from({ length: totalLabels }, (_, i) => prev[q.id]?.[i] || '');
                  arr[slotIdx] = '';
                  return { ...prev, [q.id]: arr };
                });
              };

              return (
                <div className="space-y-4">
                  <p className="text-xs font-bold text-[#00796B]">
                    Drag the correct label from the Answer Box below and drop it onto each numbered part (or click a label then click a box):
                  </p>

                  {/* Answer Bank */}
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="mb-2.5 text-[11px] font-extrabold tracking-wider text-slate-500 uppercase">
                      Answer Box (Drag Labels)
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {wordBank.map((labelText, wIdx) => {
                        const isUsed = usedSet.has(labelText);
                        const isPicked =
                          dragLabelPayload?.text === labelText && dragLabelPayload.fromSlot === undefined;
                        return (
                          <div
                            key={`${labelText}-${wIdx}`}
                            draggable={!isUsed}
                            onDragStart={(e) => {
                              e.dataTransfer.setData('text/plain', JSON.stringify({ text: labelText }));
                              setDragLabelPayload({ text: labelText });
                            }}
                            onDragEnd={() => setDragLabelPayload(null)}
                            onClick={() => {
                              if (isUsed) return;
                              setDragLabelPayload((curr) =>
                                curr?.text === labelText && curr.fromSlot === undefined
                                  ? null
                                  : { text: labelText }
                              );
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold shadow-xs transition ${
                              isPicked
                                ? 'cursor-pointer border-[#FF7A00] bg-orange-50 text-[#112236] ring-2 ring-[#FF7A00]/30'
                                : isUsed
                                ? 'cursor-default border-emerald-200 bg-emerald-50/50 text-slate-400 line-through'
                                : 'cursor-grab border-slate-200 bg-white text-[#112236] hover:border-[#009688] active:cursor-grabbing'
                            }`}
                          >
                            <span>{labelText}</span>
                            {isUsed && <Check className="h-3.5 w-3.5 text-emerald-600" />}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Numbered Target Drop Boxes */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    {currentSlots.map((placedText, idx) => {
                      const isFilled = Boolean(placedText);
                      const isReady = dragLabelPayload !== null;
                      return (
                        <div
                          key={idx}
                          draggable={isFilled}
                          onDragStart={(e) => {
                            if (!isFilled) return;
                            e.dataTransfer.setData(
                              'text/plain',
                              JSON.stringify({ text: placedText, fromSlot: idx })
                            );
                            setDragLabelPayload({ text: placedText, fromSlot: idx });
                          }}
                          onDragEnd={() => setDragLabelPayload(null)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            e.preventDefault();
                            let payload = dragLabelPayload;
                            const raw = e.dataTransfer.getData('text/plain');
                            if (raw) {
                              try {
                                payload = JSON.parse(raw);
                              } catch {
                                payload = { text: raw };
                              }
                            }
                            if (payload?.text) {
                              setLabelSlot(idx, payload.text, payload.fromSlot);
                            }
                            setDragLabelPayload(null);
                          }}
                          onClick={() => {
                            if (dragLabelPayload?.text) {
                              setLabelSlot(idx, dragLabelPayload.text, dragLabelPayload.fromSlot);
                              setDragLabelPayload(null);
                            }
                          }}
                          className={`flex items-center justify-between gap-2.5 rounded-xl border-2 px-3 py-2.5 transition ${
                            isFilled
                              ? 'cursor-grab border-[#009688] bg-teal-50/50 active:cursor-grabbing'
                              : isReady
                              ? 'cursor-pointer border-dashed border-[#FF7A00] bg-orange-50/40'
                              : 'border-dashed border-slate-300 bg-slate-50/60'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold text-white ${
                                isFilled ? 'bg-[#009688]' : 'bg-[#112236]'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            {isFilled ? (
                              <span className="truncate text-sm font-bold text-[#112236]">
                                {placedText}
                              </span>
                            ) : (
                              <span className="text-xs font-semibold text-slate-400">
                                Drop label {idx + 1} here
                              </span>
                            )}
                          </div>

                          {isFilled && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                clearLabelSlot(idx);
                              }}
                              title="Return to answer box"
                              className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Bottom Prev / Next / Finish */}
            <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Previous</span>
              </button>

              {currentIdx < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#112236] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#1a3350]"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowSubmitModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#009688] px-6 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#00796B]"
                >
                  <span>Finish &amp; View Score</span>
                </button>
              )}
            </div>
          </div>

          {/* Question Palette */}
          <aside className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-4">
            <h3 className="text-sm font-extrabold text-[#112236]">Question Palette</h3>
            <p className="mt-1 text-xs text-slate-500">
              {answeredCount} of {questions.length} answered
            </p>
            <div className="mt-4 grid grid-cols-5 gap-2">
              {questions.map((item, idx) => {
                const isCurr = idx === currentIdx;
                const isAns = isQuestionAnswered(item);
                const isFlag = flagged[item.id];
                let btnStyle = 'border-slate-200 bg-slate-50 text-slate-600';
                if (isFlag) btnStyle = 'border-amber-300 bg-amber-100 text-amber-800';
                else if (isAns) btnStyle = 'border-teal-300 bg-teal-100 text-[#00796B]';
                if (isCurr) btnStyle += ' ring-2 ring-[#112236]';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCurrentIdx(idx)}
                    className={`flex h-10 items-center justify-center rounded-xl border text-xs font-extrabold transition ${btnStyle}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
          </aside>
        </div>

        {/* Submit / Finish Confirmation Modal */}
        {showSubmitModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
              <h3 className="text-lg font-extrabold text-[#0A111F]">Submit Practice Test?</h3>
              <p className="mt-2 text-sm text-slate-600">
                You have answered <strong>{answeredCount}</strong> of{' '}
                <strong>{questions.length}</strong> questions. Once submitted, you will see your
                score and Answer Key Review.
              </p>
              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowSubmitModal(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Continue Test
                </button>
                <button
                  type="button"
                  onClick={confirmAndSubmit}
                  className="rounded-xl bg-[#009688] px-5 py-2.5 text-xs font-extrabold text-white shadow hover:bg-[#00796B]"
                >
                  Yes, Submit Test
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Exit / Back Confirmation Modal */}
        {showExitModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-extrabold text-[#0A111F]">Exit Practice Test?</h3>
              </div>
              <p className="mt-3 text-sm text-slate-600">
                Are you sure you want to leave? Your current answers will not be saved.
              </p>
              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowExitModal(false)}
                  className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Stay in Test
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="rounded-xl bg-red-600 px-5 py-2.5 text-xs font-extrabold text-white shadow hover:bg-red-700"
                >
                  Yes, Exit
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 3. RESULT SCREEN & ANSWER KEY REVIEW
  const percentage =
    examBundle.totalMarks > 0 ? Math.round((earnedMarks / examBundle.totalMarks) * 100) : 0;
  const passed = percentage >= examBundle.passingPercentage;
  const starsEarned = percentage >= 85 ? 3 : percentage >= 60 ? 2 : percentage > 0 ? 1 : 0;
  const cheerLabel =
    percentage >= 85
      ? 'Super Star!'
      : percentage >= 60
      ? 'Great Job!'
      : passed
      ? 'Well Done!'
      : 'Keep Practicing!';

  return (
    <div className="animate-fade-slide-up mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <ConfettiBurst active={passed} />
      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
        <div
          className={`px-8 py-8 text-white ${
            passed
              ? 'bg-gradient-to-r from-[#00796B] to-[#009688]'
              : 'bg-gradient-to-r from-[#D95F00] to-[#F36F00]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-3 py-1 text-xs font-bold uppercase">
                  <Award className="h-3.5 w-3.5" />
                  {cheerLabel}
                </span>
                <div className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      style={{ animationDelay: `${s * 140}ms` }}
                      className={`h-4 w-4 ${
                        s <= starsEarned
                          ? 'animate-star-pop fill-amber-300 text-amber-200'
                          : 'text-white/35'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <TechnoBuddy mood={passed ? 'cheer' : 'think'} size="md" />
                <div>
                  <h1 className="text-3xl font-extrabold">
                    Score: {earnedMarks} / {examBundle.totalMarks} ({percentage}%)
                  </h1>
                  <p className="mt-1 text-sm text-white/90">
                    {selectedClass.name} — {examBundle.title}
                    {newStickersCount > 0 && (
                      <span className="ml-2 inline-block rounded-full bg-amber-300 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-900">
                        +{newStickersCount} New Sticker{newStickersCount === 1 ? '' : 's'}!
                      </span>
                    )}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                type="button"
                onClick={startExam}
                className="jelly-btn inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-slate-900 shadow-sm"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Retake</span>
              </button>
              <button
                type="button"
                onClick={onBack}
                className="jelly-btn inline-flex items-center gap-2 rounded-xl bg-slate-900/30 px-4 py-2.5 text-xs font-extrabold text-white"
              >
                <span>Back</span>
              </button>
            </div>
          </div>
        </div>

        <div className="space-y-4 p-6 sm:p-8">
          <h2 className="text-base font-extrabold text-[#112236]">Answer Key Review</h2>
          {questions.map((q, idx) => {
            const pts = getScoreForQuestion(q);
            const ok = isQuestionCorrect(q);
            return (
              <div
                key={q.id}
                className={`rounded-2xl border p-4 ${
                  ok ? 'border-emerald-200 bg-emerald-50/40' : 'border-rose-200 bg-rose-50/40'
                }`}
              >
                <div className="flex items-start gap-3">
                  {ok ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-500">
                      Q{idx + 1} • {q.partLabel} ({pts}/{q.marks} marks)
                    </div>
                    <div
                      className="mt-1 text-sm font-bold text-slate-900 [&_img]:mt-2 [&_img]:max-w-full [&_img]:rounded-lg"
                      dangerouslySetInnerHTML={{ __html: q.questionHtml }}
                    />

                    {/* Review for MCQ / T/F / Multi-Response */}
                    {(q.type === 'TRUE/FALSE' ||
                      q.type === 'MULTIPLE CHOICE' ||
                      q.type === 'MULTIPLE RESPONSE') && (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs">
                          <div className="text-[10px] font-extrabold tracking-wider text-slate-500 uppercase">
                            Your Answer
                          </div>
                          {(answers[q.id] || []).length > 0 ? (
                            <div className="mt-1 space-y-1 font-semibold">
                              {(answers[q.id] || []).map((optIdx) => (
                                <div key={optIdx} className="flex items-center gap-1.5 [&_p]:m-0">
                                  <span className="font-extrabold">
                                    {String.fromCharCode(65 + optIdx)}.
                                  </span>
                                  <span
                                    dangerouslySetInnerHTML={{
                                      __html: q.optionsHtml[optIdx] || '',
                                    }}
                                  />
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="mt-1 italic text-slate-400">Not answered</div>
                          )}
                        </div>
                        <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-950">
                          <div className="text-[10px] font-extrabold tracking-wider text-emerald-700 uppercase">
                            Correct Answer
                          </div>
                          <div className="mt-1 space-y-1 font-semibold">
                            {q.correctIndices.map((optIdx) => (
                              <div key={optIdx} className="flex items-center gap-1.5 [&_p]:m-0">
                                <span className="font-extrabold text-emerald-700">
                                  {String.fromCharCode(65 + optIdx)}.
                                </span>
                                <span
                                  dangerouslySetInnerHTML={{
                                    __html: q.optionsHtml[optIdx] || '',
                                  }}
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Review for Matching */}
                    {q.type === 'MATCHING' && q.leftItemsHtml && q.rightItemsHtml && (
                      <div className="mt-3 space-y-2">
                        <div className="text-[10px] font-extrabold tracking-wider text-emerald-700 uppercase">
                          Correct Matching Pairs
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {q.leftItemsHtml.map((leftHtml, lIdx) => {
                            const corrIdx = q.correctMatches?.[lIdx];
                            return (
                              <div
                                key={lIdx}
                                className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs"
                              >
                                <div
                                  className="font-semibold [&_img]:h-10 [&_img]:w-10 [&_img]:object-contain [&_p]:m-0"
                                  dangerouslySetInnerHTML={{ __html: leftHtml }}
                                />
                                <span className="font-extrabold text-emerald-700">→</span>
                                {corrIdx !== undefined && (
                                  <div
                                    className="font-bold text-emerald-800 [&_img]:h-10 [&_img]:w-10 [&_img]:object-contain [&_p]:m-0"
                                    dangerouslySetInnerHTML={{
                                      __html: q.rightItemsHtml![corrIdx] || '',
                                    }}
                                  />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Review for Sequence */}
                    {q.type === 'SEQUENCE' && q.sequenceCorrect && (
                      <div className="mt-3 rounded-xl border border-emerald-300 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-950">
                        <div className="text-[10px] font-extrabold tracking-wider text-emerald-700 uppercase">
                          Correct Sequence
                        </div>
                        <ol className="mt-1 list-decimal space-y-0.5 pl-4 font-semibold">
                          {q.sequenceCorrect.map((st, i) => (
                            <li key={i}>{st}</li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {/* Review for Fill in Blanks / Image ID / Missing Letters */}
                    {(q.type === 'FILL IN THE BLANKS' ||
                      q.type === 'IMAGE IDENTIFICATION' ||
                      q.type === 'MISSING LETTERS') && (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        <div className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs">
                          <div className="text-[10px] font-extrabold text-slate-500 uppercase">
                            Your Answer
                          </div>
                          <div className="mt-1 font-semibold">
                            {(textAnswers[q.id] || '').trim() || (
                              <span className="italic text-slate-400">Not answered</span>
                            )}
                          </div>
                        </div>
                        <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-950">
                          <div className="text-[10px] font-extrabold text-emerald-700 uppercase">
                            Correct Answer
                          </div>
                          <div className="mt-1 font-bold">
                            {(q.acceptedTextAnswers || []).join(' / ')}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Review for Picture Labelling */}
                    {q.type === 'PICTURE LABELLING' && q.labelAnswers && (
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {q.labelAnswers.map((ans, lIdx) => (
                          <div
                            key={lIdx}
                            className="rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs"
                          >
                            <span className="font-extrabold text-[#112236]">#{lIdx + 1}:</span>{' '}
                            <span className="text-slate-500">
                              You: {(labelAnswers[q.id]?.[lIdx] || '').trim() || '—'}
                            </span>{' '}
                            • <span className="font-bold text-emerald-700">Correct: {ans}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {q.explanation && (
                      <p className="mt-2 text-xs text-slate-600">{q.explanation}</p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
