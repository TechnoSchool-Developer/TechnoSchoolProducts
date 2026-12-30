import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  Circle,
  Clock,
  Eraser,
  Film,
  Highlighter,
  Maximize2,
  Minimize2,
  Minus,
  MousePointer2,
  Move,
  Palette,
  Pause,
  PenLine,
  Play,
  RotateCcw,
  Shapes,
  Square,
  Trash2,
  Type,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ChapterItem, ClassItem } from '../types/curriculum';
import { getChapterTopicIcon } from '../utils/chapterIcon';

interface VideoPlayerProps {
  selectedClass: ClassItem;
  chapter: ChapterItem;
  onBack: () => void;
}

type ShapeKind = 'circle' | 'rect' | 'line' | 'arrow';
type DrawTool =
  | 'pointer'
  | 'move'
  | 'pen'
  | 'crayon'
  | 'highlighter'
  | 'eraser'
  | 'text'
  | ShapeKind;

interface DrawAction {
  id: string;
  tool: Exclude<DrawTool, 'pointer' | 'move'>;
  color: string;
  size: number;
  points: Array<{ x: number; y: number }>;
  text?: string;
}

interface PendingTextBox {
  canvasX: number;
  canvasY: number;
  pctX: number;
  pctY: number;
  value: string;
}

const DRAW_COLORS = [
  { name: 'Red', value: '#EF4444' },
  { name: 'Orange', value: '#FF7A00' },
  { name: 'Yellow', value: '#FACC15' },
  { name: 'Green', value: '#22C55E' },
  { name: 'Teal', value: '#00C2CB' },
  { name: 'Blue', value: '#3B82F6' },
  { name: 'White', value: '#FFFFFF' },
];

const SHAPE_OPTIONS: Array<{ id: ShapeKind; label: string }> = [
  { id: 'circle', label: 'Circle' },
  { id: 'rect', label: 'Rectangle' },
  { id: 'line', label: 'Line' },
  { id: 'arrow', label: 'Arrow' },
];

const isShapeTool = (t: DrawTool): t is ShapeKind =>
  t === 'circle' || t === 'rect' || t === 'line' || t === 'arrow';

const makeActionId = () => `a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

function seededNoise(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function getActionBounds(
  act: DrawAction,
  ctx?: CanvasRenderingContext2D | null
): { x1: number; y1: number; x2: number; y2: number } {
  if (act.tool === 'text' && act.points[0]) {
    const p = act.points[0];
    const label = act.text || '';
    const fontSize = Math.max(16, act.size || 22);
    let width = label.length * fontSize * 0.58 + 18;
    if (ctx) {
      ctx.save();
      ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
      width = ctx.measureText(label).width + 18;
      ctx.restore();
    }
    const height = fontSize + 14;
    return {
      x1: p.x - 9,
      y1: p.y - height + 10,
      x2: p.x - 9 + width,
      y2: p.y + 10,
    };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const pt of act.points) {
    if (pt.x < minX) minX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y > maxY) maxY = pt.y;
  }
  const pad = Math.max(10, act.size * 0.8);
  return { x1: minX - pad, y1: minY - pad, x2: maxX + pad, y2: maxY + pad };
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  selectedClass,
  chapter,
  onBack,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const videoItems =
    chapter.video.videoItems && chapter.video.videoItems.length > 0
      ? chapter.video.videoItems
      : chapter.video.videoUrl || chapter.video.exePath
      ? [
          {
            title: chapter.title,
            videoUrl: chapter.video.videoUrl,
            exePath: chapter.video.exePath,
          },
        ]
      : [];

  const mp4Items = videoItems.filter((v) => Boolean(v.videoUrl));
  const hasInAppVideo = mp4Items.length > 0 || Boolean(chapter.video.videoUrl);

  const [activeIdx, setActiveIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState('00:00');
  const [duration, setDuration] = useState(chapter.video.durationLabel || '00:00');
  const [launchStatus, setLaunchStatus] = useState<string | null>(null);

  // Smartboard Annotation State
  const [drawTool, setDrawTool] = useState<DrawTool>('pointer');
  const [lastShape, setLastShape] = useState<ShapeKind>('circle');
  const [showShapesMenu, setShowShapesMenu] = useState(false);
  const [drawColor, setDrawColor] = useState<string>('#EF4444');
  const [actions, setActions] = useState<DrawAction[]>([]);
  const [selectedActionId, setSelectedActionId] = useState<string | null>(null);
  const [pendingText, setPendingText] = useState<PendingTextBox | null>(null);
  const textInputRef = useRef<HTMLInputElement>(null);
  const activeActionRef = useRef<DrawAction | null>(null);
  const isDrawingRef = useRef(false);
  const dragMoveRef = useRef<{
    actionId: string;
    startX: number;
    startY: number;
    origPoints: Array<{ x: number; y: number }>;
  } | null>(null);

  const activeVideoUrl =
    mp4Items[activeIdx]?.videoUrl || chapter.video.videoUrl || undefined;
  const activeTitle = mp4Items[activeIdx]?.title || chapter.title;

  useEffect(() => {
    setActiveIdx(0);
    setProgress(0);
    setCurrentTime('00:00');
    setIsPlaying(false);
    setLaunchStatus(null);
    setActions([]);
    setSelectedActionId(null);
    setPendingText(null);
    setShowShapesMenu(false);
    setDrawTool('pointer');
  }, [chapter.id]);

  useEffect(() => {
    if (pendingText && textInputRef.current) {
      textInputRef.current.focus();
    }
  }, [pendingText]);

  const drawSingleAction = (ctx: CanvasRenderingContext2D, act: DrawAction) => {
    if (act.points.length === 0) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (act.tool === 'text' && act.text) {
      const p = act.points[0];
      const fontSize = Math.max(16, act.size || 22);
      ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
      const tw = ctx.measureText(act.text).width;
      const padX = 9;
      const boxH = fontSize + 12;
      const boxY = p.y - fontSize - 2;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.beginPath();
      ctx.roundRect(p.x - padX, boxY, tw + padX * 2, boxH, 8);
      ctx.fill();
      ctx.strokeStyle = act.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = act.color;
      ctx.fillText(act.text, p.x, p.y);
      ctx.restore();
      return;
    }

    if (act.tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = act.size;
    } else if (act.tool === 'highlighter') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.36;
      ctx.lineCap = 'butt';
      ctx.strokeStyle = act.color;
      ctx.lineWidth = act.size;
    } else if (act.tool === 'crayon') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = act.color;
      ctx.fillStyle = act.color;
      // Grainy wax crayon stroke: base rough line + deterministic speckles
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = act.size;
      ctx.beginPath();
      ctx.moveTo(act.points[0].x, act.points[0].y);
      for (let i = 1; i < act.points.length; i++) {
        ctx.lineTo(act.points[i].x, act.points[i].y);
      }
      if (act.points.length === 1) {
        ctx.lineTo(act.points[0].x + 0.1, act.points[0].y + 0.1);
      }
      ctx.stroke();
      for (let i = 0; i < act.points.length; i++) {
        const pt = act.points[i];
        for (let k = 0; k < 5; k++) {
          const s = i * 17 + k * 31 + act.id.length;
          const ox = (seededNoise(s) - 0.5) * act.size * 1.15;
          const oy = (seededNoise(s + 9) - 0.5) * act.size * 1.15;
          const r = 1 + seededNoise(s + 21) * 2.2;
          ctx.globalAlpha = 0.35 + seededNoise(s + 43) * 0.45;
          ctx.beginPath();
          ctx.arc(pt.x + ox, pt.y + oy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      return;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.strokeStyle = act.color;
      ctx.lineWidth = act.size;
    }

    if (act.tool === 'circle' && act.points.length >= 2) {
      const p0 = act.points[0];
      const p1 = act.points[act.points.length - 1];
      const cx = (p0.x + p1.x) / 2;
      const cy = (p0.y + p1.y) / 2;
      const rx = Math.abs(p1.x - p0.x) / 2;
      const ry = Math.abs(p1.y - p0.y) / 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.max(1, rx), Math.max(1, ry), 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (act.tool === 'rect' && act.points.length >= 2) {
      const p0 = act.points[0];
      const p1 = act.points[act.points.length - 1];
      ctx.beginPath();
      ctx.rect(
        Math.min(p0.x, p1.x),
        Math.min(p0.y, p1.y),
        Math.abs(p1.x - p0.x),
        Math.abs(p1.y - p0.y)
      );
      ctx.stroke();
    } else if (act.tool === 'line' && act.points.length >= 2) {
      const p0 = act.points[0];
      const p1 = act.points[act.points.length - 1];
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    } else if (act.tool === 'arrow' && act.points.length >= 2) {
      const p0 = act.points[0];
      const p1 = act.points[act.points.length - 1];
      const angle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
      const headLen = Math.max(14, act.size * 4);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.fillStyle = act.color;
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(
        p1.x - headLen * Math.cos(angle - Math.PI / 6),
        p1.y - headLen * Math.sin(angle - Math.PI / 6)
      );
      ctx.lineTo(
        p1.x - headLen * Math.cos(angle + Math.PI / 6),
        p1.y - headLen * Math.sin(angle + Math.PI / 6)
      );
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(act.points[0].x, act.points[0].y);
      for (let i = 1; i < act.points.length; i++) {
        ctx.lineTo(act.points[i].x, act.points[i].y);
      }
      if (act.points.length === 1) {
        ctx.lineTo(act.points[0].x + 0.1, act.points[0].y + 0.1);
      }
      ctx.stroke();
    }

    ctx.restore();
  };

  // Redraw all saved strokes + in-progress stroke onto canvas
  const redrawCanvas = useCallback(
    (extra?: DrawAction | null, listOverride?: DrawAction[]) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const base = listOverride ?? actions;
      const list = extra ? [...base, extra] : base;
      for (const act of list) {
        drawSingleAction(ctx, act);
      }

      if (drawTool === 'move' && selectedActionId) {
        const sel = list.find((a) => a.id === selectedActionId);
        if (sel && sel.tool !== 'eraser') {
          const b = getActionBounds(sel, ctx);
          ctx.save();
          ctx.setLineDash([6, 4]);
          ctx.strokeStyle = '#00C2CB';
          ctx.lineWidth = 2;
          ctx.strokeRect(b.x1, b.y1, b.x2 - b.x1, b.y2 - b.y1);
          ctx.restore();
        }
      }
    },
    [actions, drawTool, selectedActionId]
  );

  // Sync canvas pixel resolution to its displayed size (for sharp smartboard lines)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      canvas.width = Math.round(rect.width);
      canvas.height = Math.round(rect.height);
      redrawCanvas();
    };
    syncSize();
    const obs = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
    obs?.observe(canvas);
    window.addEventListener('resize', syncSize);
    return () => {
      obs?.disconnect();
      window.removeEventListener('resize', syncSize);
    };
  }, [redrawCanvas, activeVideoUrl]);

  useEffect(() => {
    redrawCanvas();
  }, [actions, redrawCanvas]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const commitPendingText = () => {
    if (!pendingText) return;
    const trimmed = pendingText.value.trim();
    if (trimmed) {
      const newAct: DrawAction = {
        id: makeActionId(),
        tool: 'text',
        color: drawColor,
        size: 22,
        points: [{ x: pendingText.canvasX, y: pendingText.canvasY }],
        text: trimmed,
      };
      setActions((prev) => [...prev, newAct]);
      setSelectedActionId(newAct.id);
    }
    setPendingText(null);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (drawTool === 'pointer') return;
    setShowShapesMenu(false);
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const pt = getCanvasPoint(e);

    if (drawTool === 'text') {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const pctX = ((e.clientX - rect.left) / rect.width) * 100;
      const pctY = ((e.clientY - rect.top) / rect.height) * 100;
      setPendingText({
        canvasX: pt.x,
        canvasY: pt.y,
        pctX: Math.min(82, Math.max(2, pctX)),
        pctY: Math.min(88, Math.max(4, pctY)),
        value: '',
      });
      return;
    }

    if (drawTool === 'move') {
      // Find topmost non-eraser action under cursor
      let hit: DrawAction | null = null;
      for (let i = actions.length - 1; i >= 0; i--) {
        const act = actions[i];
        if (act.tool === 'eraser') continue;
        const b = getActionBounds(act, ctx);
        if (pt.x >= b.x1 && pt.x <= b.x2 && pt.y >= b.y1 && pt.y <= b.y2) {
          hit = act;
          break;
        }
      }
      if (hit) {
        e.currentTarget.setPointerCapture(e.pointerId);
        setSelectedActionId(hit.id);
        dragMoveRef.current = {
          actionId: hit.id,
          startX: pt.x,
          startY: pt.y,
          origPoints: hit.points.map((p) => ({ ...p })),
        };
      } else {
        setSelectedActionId(null);
      }
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    const size =
      drawTool === 'eraser'
        ? 30
        : drawTool === 'highlighter'
        ? 22
        : drawTool === 'crayon'
        ? 9
        : isShapeTool(drawTool)
        ? 4
        : 3.5;
    const act: DrawAction = {
      id: makeActionId(),
      tool: drawTool,
      color: drawColor,
      size,
      points: [pt],
    };
    activeActionRef.current = act;
    isDrawingRef.current = true;
    redrawCanvas(act);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (drawTool === 'move' && dragMoveRef.current) {
      e.preventDefault();
      const pt = getCanvasPoint(e);
      const { actionId, startX, startY, origPoints } = dragMoveRef.current;
      const dx = pt.x - startX;
      const dy = pt.y - startY;
      const updated = actions.map((a) =>
        a.id === actionId
          ? { ...a, points: origPoints.map((p) => ({ x: p.x + dx, y: p.y + dy })) }
          : a
      );
      redrawCanvas(null, updated);
      return;
    }

    if (!isDrawingRef.current || !activeActionRef.current) return;
    e.preventDefault();
    const pt = getCanvasPoint(e);
    if (isShapeTool(activeActionRef.current.tool)) {
      activeActionRef.current = {
        ...activeActionRef.current,
        points: [activeActionRef.current.points[0], pt],
      };
    } else {
      activeActionRef.current = {
        ...activeActionRef.current,
        points: [...activeActionRef.current.points, pt],
      };
    }
    redrawCanvas(activeActionRef.current);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (drawTool === 'move' && dragMoveRef.current) {
      const pt = getCanvasPoint(e);
      const { actionId, startX, startY, origPoints } = dragMoveRef.current;
      const dx = pt.x - startX;
      const dy = pt.y - startY;
      dragMoveRef.current = null;
      if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        setActions((prev) =>
          prev.map((a) =>
            a.id === actionId
              ? { ...a, points: origPoints.map((p) => ({ x: p.x + dx, y: p.y + dy })) }
              : a
          )
        );
      }
      return;
    }

    if (!isDrawingRef.current || !activeActionRef.current) return;
    const finished = activeActionRef.current;
    activeActionRef.current = null;
    isDrawingRef.current = false;
    setActions((prev) => [...prev, finished]);
  };

  const handleUndo = () => {
    setActions((prev) => prev.slice(0, -1));
    setSelectedActionId(null);
  };
  const handleClear = () => {
    setActions([]);
    setSelectedActionId(null);
    setPendingText(null);
  };

  const handleSelectMp4 = (idx: number) => {
    setActiveIdx(idx);
    setProgress(0);
    setCurrentTime('00:00');
    setIsPlaying(true);
    setActions([]);
    setTimeout(() => {
      if (videoRef.current) {
        videoRef.current.playbackRate = playbackRate;
        videoRef.current.muted = isMuted;
        videoRef.current.play().catch(() => setIsPlaying(false));
      }
    }, 60);
  };

  const handleLaunchExe = async (targetPath?: string, label?: string) => {
    const exeToRun = targetPath || videoItems[0]?.exePath;
    if (!exeToRun) return;
    if (window.technoAPI?.launchAsset) {
      const res = await window.technoAPI.launchAsset(exeToRun);
      setLaunchStatus(
        res.ok
          ? `Playing: ${label || chapter.title}`
          : res.error || 'Failed to launch video.'
      );
    } else {
      setLaunchStatus('Native video .exe launch is available in Desktop App.');
    }
  };

  const handleStopExe = async () => {
    if (window.technoAPI?.stopActiveAsset) {
      await window.technoAPI.stopActiveAsset();
      setLaunchStatus('Tutorial closed.');
    }
  };

  const formatTime = (secs: number) => {
    if (!Number.isFinite(secs)) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      v.pause();
      setIsPlaying(false);
    }
  };

  const handleSpeedChange = (rate: number) => {
    setPlaybackRate(rate);
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleFullscreen = () => {
    if (!document.fullscreenElement && stageRef.current) {
      stageRef.current.requestFullscreen().catch(() => {});
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  };

  const isDrawMode = drawTool !== 'pointer';

  return (
    <div className="animate-fade-slide-up mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Top Header */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs transition hover:border-[#009688]/50 hover:text-[#00796B]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div>
            <div className="text-xs font-bold tracking-wide text-[#009688] uppercase">
              {selectedClass.name} • Chapter {chapter.number} • CBT (Computer Based Tutorial)
            </div>
            <h1 className="text-xl font-extrabold text-[#112236] sm:text-2xl">
              {chapter.title}
            </h1>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 rounded-xl bg-teal-50 px-3 py-1.5 text-xs font-bold text-[#00796B] ring-1 ring-teal-200">
          <Clock className="h-4 w-4 text-[#009688]" />
          <span>{hasInAppVideo ? `In-App Player • ${duration}` : `Duration: ${duration}`}</span>
        </div>
      </div>

      {/* Video Stage */}
      {hasInAppVideo && activeVideoUrl ? (
        <div
          ref={stageRef}
          className={`book-card overflow-hidden border border-slate-200 bg-white ${
            isFullscreen ? 'flex h-screen w-screen flex-col rounded-none border-0' : ''
          }`}
        >
          <div className={`flex ${isFullscreen ? 'min-h-0 flex-1' : ''}`}>
            {/* Navy Stitched Book Spine */}
            {!isFullscreen && (
              <div className="relative w-3.5 shrink-0 bg-gradient-to-b from-[#1A3350] to-[#112236]">
                <div className="book-spine-groove absolute inset-0" />
              </div>
            )}

            <div className={`min-w-0 flex-1 ${isFullscreen ? 'flex min-h-0 flex-col' : ''}`}>
              {/* Smartboard Annotation Toolbar */}
              <div className="relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/95 px-4 py-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDrawTool('pointer');
                      setShowShapesMenu(false);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                      drawTool === 'pointer'
                        ? 'bg-[#112236] text-white shadow-xs'
                        : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100'
                    }`}
                    title="Pointer (Click video to Play / Pause)"
                  >
                    <MousePointer2 className="h-3.5 w-3.5" />
                    <span>Pointer</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDrawTool('move');
                      setShowShapesMenu(false);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                      drawTool === 'move'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-indigo-50'
                    }`}
                    title="Move (Drag shapes, text boxes, or drawings)"
                  >
                    <Move className="h-3.5 w-3.5" />
                    <span>Move</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDrawTool('pen');
                      setShowShapesMenu(false);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                      drawTool === 'pen'
                        ? 'bg-[#009688] text-white shadow-xs'
                        : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-teal-50'
                    }`}
                    title="Pen (Crisp writing)"
                  >
                    <PenLine className="h-3.5 w-3.5" />
                    <span>Pen</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDrawTool('crayon');
                      setShowShapesMenu(false);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                      drawTool === 'crayon'
                        ? 'bg-pink-600 text-white shadow-xs'
                        : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-pink-50'
                    }`}
                    title="Crayon (Textured wax stroke)"
                  >
                    <Palette className="h-3.5 w-3.5" />
                    <span>Crayon</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDrawTool('highlighter');
                      setShowShapesMenu(false);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                      drawTool === 'highlighter'
                        ? 'bg-[#FF7A00] text-white shadow-xs'
                        : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-orange-50'
                    }`}
                    title="Highlighter (Wide translucent marker)"
                  >
                    <Highlighter className="h-3.5 w-3.5" />
                    <span>Highlighter</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDrawTool('eraser');
                      setShowShapesMenu(false);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                      drawTool === 'eraser'
                        ? 'bg-slate-700 text-white shadow-xs'
                        : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
                    }`}
                    title="Eraser"
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    <span>Eraser</span>
                  </button>

                  {/* Shapes Dropdown */}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => {
                        if (!isShapeTool(drawTool)) setDrawTool(lastShape);
                        setShowShapesMenu((v) => !v);
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                        isShapeTool(drawTool)
                          ? 'bg-[#2563EB] text-white shadow-xs'
                          : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-blue-50'
                      }`}
                      title="Shapes (Circle, Rectangle, Line, Arrow)"
                    >
                      <Shapes className="h-3.5 w-3.5" />
                      <span>
                        {isShapeTool(drawTool)
                          ? SHAPE_OPTIONS.find((s) => s.id === drawTool)?.label
                          : 'Shapes'}
                      </span>
                      <ChevronDown className="h-3 w-3" />
                    </button>

                    {showShapesMenu && (
                      <div className="absolute top-9 left-0 z-30 w-36 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                        {SHAPE_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setLastShape(opt.id);
                              setDrawTool(opt.id);
                              setShowShapesMenu(false);
                            }}
                            className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                              drawTool === opt.id
                                ? 'bg-blue-50 text-[#2563EB]'
                                : 'text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            {opt.id === 'circle' && <Circle className="h-3.5 w-3.5" />}
                            {opt.id === 'rect' && <Square className="h-3.5 w-3.5" />}
                            {opt.id === 'line' && <Minus className="h-3.5 w-3.5" />}
                            {opt.id === 'arrow' && <ArrowUpRight className="h-3.5 w-3.5" />}
                            <span>{opt.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setDrawTool('text');
                      setShowShapesMenu(false);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                      drawTool === 'text'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-emerald-50'
                    }`}
                    title="Text Box (Click anywhere on video to type)"
                  >
                    <Type className="h-3.5 w-3.5" />
                    <span>Text Box</span>
                  </button>

                  {/* Color Swatches */}
                  <div className="ml-1 flex items-center gap-1.5 border-l border-slate-200 pl-2.5">
                    {DRAW_COLORS.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => {
                          setDrawColor(c.value);
                          if (drawTool === 'pointer' || drawTool === 'eraser' || drawTool === 'move') {
                            setDrawTool('pen');
                          }
                        }}
                        title={c.name}
                        className={`h-5 w-5 rounded-full border-2 transition ${
                          drawColor === c.value && drawTool !== 'eraser'
                            ? 'scale-115 border-[#112236] ring-2 ring-slate-300'
                            : 'border-slate-300 hover:scale-110'
                        }`}
                        style={{ backgroundColor: c.value }}
                      />
                    ))}
                  </div>
                </div>

                {/* Undo / Clear */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={actions.length === 0}
                    onClick={handleUndo}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-600 ring-1 ring-slate-200 transition hover:bg-slate-100 disabled:opacity-40"
                    title="Undo last stroke"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    <span>Undo</span>
                  </button>
                  <button
                    type="button"
                    disabled={actions.length === 0}
                    onClick={handleClear}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-bold text-red-600 ring-1 ring-red-200 transition hover:bg-red-50 disabled:opacity-40"
                    title="Clear all drawings"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear</span>
                  </button>

                  {/* Prominent Always-Visible Fullscreen / Minimize Button */}
                  <button
                    type="button"
                    onClick={handleFullscreen}
                    title={isFullscreen ? 'Exit Fullscreen (Minimize)' : 'Open Fullscreen'}
                    className={`jelly-btn ml-1 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-extrabold shadow-sm transition ${
                      isFullscreen
                        ? 'bg-[#FF7A00] text-white hover:bg-[#D95F00]'
                        : 'bg-[#112236] text-white hover:bg-[#1a3350]'
                    }`}
                  >
                    {isFullscreen ? (
                      <>
                        <Minimize2 className="h-3.5 w-3.5" />
                        <span>Minimize</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-3.5 w-3.5" />
                        <span>Fullscreen</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Video + Transparent Drawing Canvas Overlay */}
              <div
                className={`relative w-full bg-[#0B1528] ${
                  isFullscreen ? 'min-h-0 flex-1' : 'aspect-video'
                }`}
              >
                <video
                  key={activeVideoUrl}
                  ref={videoRef}
                  src={activeVideoUrl}
                  className={`h-full w-full ${isFullscreen ? 'object-cover' : 'object-contain'}`}
                  onTimeUpdate={() => {
                    const v = videoRef.current;
                    if (!v || !v.duration) return;
                    setProgress((v.currentTime / v.duration) * 100);
                    setCurrentTime(formatTime(v.currentTime));
                  }}
                  onLoadedMetadata={() => {
                    const v = videoRef.current;
                    if (v) setDuration(formatTime(v.duration));
                  }}
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => setIsPlaying(false)}
                  onClick={togglePlay}
                />

                {/* Annotation Canvas Layer */}
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  className={`absolute inset-0 h-full w-full touch-none ${
                    !isDrawMode
                      ? 'pointer-events-none'
                      : drawTool === 'move'
                      ? 'pointer-events-auto cursor-grab active:cursor-grabbing'
                      : drawTool === 'text'
                      ? 'pointer-events-auto cursor-text'
                      : 'pointer-events-auto cursor-crosshair'
                  }`}
                />

                {/* Inline Floating Text Box Input */}
                {pendingText && (
                  <input
                    ref={textInputRef}
                    type="text"
                    value={pendingText.value}
                    onChange={(e) =>
                      setPendingText((p) => (p ? { ...p, value: e.target.value } : null))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitPendingText();
                      if (e.key === 'Escape') setPendingText(null);
                    }}
                    onBlur={commitPendingText}
                    placeholder="Type label & press Enter"
                    className="absolute z-30 min-w-[160px] rounded-lg border-2 bg-slate-900/90 px-2.5 py-1 text-sm font-bold shadow-lg outline-none"
                    style={{
                      left: `${pendingText.pctX}%`,
                      top: `${pendingText.pctY}%`,
                      color: drawColor,
                      borderColor: drawColor,
                    }}
                  />
                )}

                {isDrawMode && (
                  <div className="pointer-events-none absolute top-3 left-3 rounded-full bg-slate-900/75 px-3 py-1 text-[10px] font-bold text-white backdrop-blur-xs">
                    Tool: {drawTool.toUpperCase()}
                    {drawTool === 'move'
                      ? ' — drag any drawing, shape, or text box'
                      : drawTool === 'text'
                      ? ' — click video to place text box'
                      : ' — switch to Pointer to click video'}
                  </div>
                )}

                {/* Floating Bottom-Right Fullscreen / Minimize Toggle */}
                <button
                  type="button"
                  onClick={handleFullscreen}
                  title={isFullscreen ? 'Exit Fullscreen (Minimize)' : 'Fullscreen'}
                  className="absolute right-3 bottom-3 z-30 inline-flex items-center gap-1.5 rounded-xl bg-slate-900/80 px-3 py-2 text-[11px] font-extrabold text-white shadow-lg ring-1 ring-white/20 backdrop-blur-xs transition hover:bg-slate-900"
                >
                  {isFullscreen ? (
                    <>
                      <Minimize2 className="h-3.5 w-3.5" />
                      <span>Minimize</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-3.5 w-3.5" />
                      <span>Fullscreen</span>
                    </>
                  )}
                </button>
              </div>

              {/* Light-Theme Custom Controls Bar */}
              <div className="border-t border-slate-200 bg-white px-5 py-3.5">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={progress}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setProgress(val);
                    if (videoRef.current && videoRef.current.duration) {
                      videoRef.current.currentTime =
                        (val / 100) * videoRef.current.duration;
                    }
                  }}
                  className="mb-3 h-1.5 w-full cursor-pointer accent-[#009688]"
                />

                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={togglePlay}
                      className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#009688] to-[#00796B] text-white shadow-sm transition hover:brightness-110"
                      title={isPlaying ? 'Pause' : 'Play'}
                    >
                      {isPlaying ? (
                        <Pause className="h-5 w-5 fill-current" />
                      ) : (
                        <Play className="h-5 w-5 fill-current" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (videoRef.current) videoRef.current.currentTime = 0;
                        setProgress(0);
                      }}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition hover:bg-slate-100"
                      title="Restart Video"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsMuted((m) => !m);
                        if (videoRef.current) videoRef.current.muted = !isMuted;
                      }}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition hover:bg-slate-100"
                      title={isMuted ? 'Unmute' : 'Mute'}
                    >
                      {isMuted ? (
                        <VolumeX className="h-4 w-4" />
                      ) : (
                        <Volume2 className="h-4 w-4" />
                      )}
                    </button>

                    <span className="font-mono text-xs font-bold text-slate-500">
                      {currentTime} / {duration}
                    </span>

                    <span className="hidden max-w-[240px] truncate text-xs font-extrabold text-[#112236] md:inline">
                      • {activeTitle}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
                      {[0.75, 1, 1.25, 1.5, 2].map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => handleSpeedChange(rate)}
                          className={`rounded-lg px-2 py-1 text-xs font-bold transition ${
                            playbackRate === rate
                              ? 'bg-[#F36F00] text-white shadow-xs'
                              : 'text-slate-600 hover:text-[#112236]'
                          }`}
                        >
                          {rate}x
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={handleFullscreen}
                      className="rounded-xl bg-[#112236] p-2.5 text-white transition hover:bg-[#1a3350]"
                      title="Fullscreen Video + Drawing Tools"
                    >
                      <Maximize2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Multi-Video Playlist Switcher (hidden in fullscreen for edge-to-edge video) */}
                {mp4Items.length > 1 && !isFullscreen && (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-dashed border-slate-200 pt-3.5">
                    {mp4Items.map((vid, idx) => (
                      <button
                        key={vid.videoUrl || vid.title}
                        type="button"
                        onClick={() => handleSelectMp4(idx)}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                          idx === activeIdx
                            ? 'bg-[#112236] text-white shadow-sm'
                            : 'border border-slate-200 bg-slate-50 text-slate-700 hover:border-[#009688] hover:bg-teal-50/60'
                        }`}
                      >
                        <Play className="h-3 w-3 fill-current" />
                        <span>{vid.title}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Light-Theme Fallback Launcher for Legacy BB FlashBack .exe CBTs */
        <div className="book-card mx-auto flex max-w-4xl overflow-hidden border border-slate-200/90 bg-white">
          <div className="relative w-4 shrink-0 bg-gradient-to-b from-[#1A3350] to-[#112236]">
            <div className="book-spine-groove absolute inset-0" />
          </div>

          <div className="pattern-screen relative flex flex-1 flex-col items-center bg-gradient-to-br from-slate-50 via-white to-teal-50/40 px-8 py-12 text-center">
            <div className="bookmark-ribbon absolute top-0 right-7 bg-gradient-to-b from-[#1A3350] to-[#112236] px-3 pt-2 pb-3 text-[9px] font-extrabold tracking-wider text-white uppercase shadow-sm">
              CBT
            </div>

            <div className="pointer-events-none absolute right-6 bottom-5 text-[#112236]/[0.05]">
              {getChapterTopicIcon(chapter.title, 'h-28 w-28')}
            </div>

            <div className="mb-5 flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-[#112236] to-[#1E3A5F] text-white shadow-xl shadow-slate-900/20">
              <Film className="h-11 w-11 text-teal-300" />
            </div>

            <span className="rounded-full bg-slate-100 px-3.5 py-1 text-[11px] font-extrabold tracking-wider text-[#112236] uppercase ring-1 ring-slate-200">
              Interactive Video Tutorial
            </span>

            <h2 className="mt-3 text-2xl font-extrabold text-[#112236] sm:text-3xl">
              {chapter.title}
            </h2>

            {videoItems.length > 0 ? (
              <div className="relative mt-8 flex w-full max-w-xl flex-col items-center gap-3">
                <div
                  className={`grid w-full gap-3 ${
                    videoItems.length === 1 ? 'max-w-md grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                  }`}
                >
                  {videoItems.map((vid) => (
                    <button
                      key={vid.exePath || vid.title}
                      type="button"
                      onClick={() => handleLaunchExe(vid.exePath, vid.title)}
                      className="group flex items-center justify-between gap-3 rounded-2xl border-2 border-slate-200 bg-white px-5 py-3.5 text-left shadow-xs transition hover:-translate-y-0.5 hover:border-[#009688] hover:shadow-md"
                    >
                      <span className="truncate text-sm font-extrabold text-[#112236]">
                        {vid.title}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#009688] to-[#00796B] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition group-hover:brightness-110">
                        <Play className="h-3.5 w-3.5 fill-current" />
                        Play
                      </span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleStopExe}
                  className="mt-2 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-600 shadow-xs transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                >
                  <Square className="h-3.5 w-3.5" />
                  <span>Stop Playing Video</span>
                </button>
              </div>
            ) : (
              <p className="mt-6 text-sm font-semibold text-slate-500">
                No CBT video attached for this chapter.
              </p>
            )}

            {launchStatus && (
              <p className="mt-4 text-xs font-bold text-[#00796B]">{launchStatus}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
