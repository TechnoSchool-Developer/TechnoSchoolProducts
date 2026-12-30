import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Maximize2,
  Minimize2,
  Sparkles,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ChapterItem, ClassItem } from '../types/curriculum';
import { getChapterTopicIcon } from '../utils/chapterIcon';
import { ModeArtwork } from './ModeArtwork';
import { playPop } from '../utils/sounds';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PptViewerProps {
  selectedClass: ClassItem;
  chapter: ChapterItem;
  onBack: () => void;
}

export const PptViewer: React.FC<PptViewerProps> = ({
  selectedClass,
  chapter,
  onBack,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isStageFullscreen, setIsStageFullscreen] = useState(false);
  const [launchStatus, setLaunchStatus] = useState<string | null>(null);

  const handleOpenPpsx = async () => {
    if (!chapter.ppt.pptPath) return;
    if (window.technoAPI?.launchAsset) {
      const res = await window.technoAPI.launchAsset(chapter.ppt.pptPath);
      setLaunchStatus(
        res.ok
          ? 'Presentation opened in PowerPoint.'
          : res.error || 'Could not open PowerPoint file.'
      );
    } else {
      setLaunchStatus('Native .ppsx launch is available in the Desktop App.');
    }
  };

  useEffect(() => {
    let cancelled = false;
    setPdfDoc(null);
    setCurrentSlide(0);
    if (!chapter.ppt.pdfUrl) return;

    pdfjsLib
      .getDocument(chapter.ppt.pdfUrl)
      .promise.then((doc) => {
        if (!cancelled) setPdfDoc(doc);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [chapter.ppt.pdfUrl]);

  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return;
    pdfDoc.getPage(currentSlide + 1).then((page) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const viewport = page.getViewport({ scale: 1.5 });
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        page.render({ canvasContext: ctx, viewport, canvas }).promise.catch(() => {});
      }
    });
  }, [pdfDoc, currentSlide]);

  useEffect(() => {
    const onFsChange = () => setIsStageFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement && stageRef.current) {
      stageRef.current.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  // Clean Centered Tactile Smartboard Book Card (No dummy Slide Deck sidebar!)
  if (!pdfDoc) {
    return (
      <div className="animate-fade-slide-up mx-auto flex min-h-[calc(100vh-88px)] max-w-3xl flex-col justify-center px-4 py-8 sm:px-6">
        <div className="book-card flex overflow-hidden border border-slate-200/90 bg-white">
          {/* Teal Stitched Book Spine */}
          <div className="relative w-4 shrink-0 bg-gradient-to-b from-[#009688] to-[#00695C]">
            <div className="book-spine-groove absolute inset-0" />
          </div>

          <div className="relative flex-1">
            {/* Clipped Ribbon Bookmark */}
            <div className="bookmark-ribbon absolute top-0 right-7 bg-gradient-to-b from-[#009688] to-[#00796B] px-2.5 pt-2 pb-3 text-[9px] font-extrabold tracking-wider text-white uppercase shadow-sm">
              Teaching Aid
            </div>

            <div className="pattern-chalk relative bg-gradient-to-r from-[#E2F5F2] via-[#F7FCFB] to-[#FFF6E9] px-7 py-5 pr-28">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onBack}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 shadow-xs transition hover:border-[#009688]/50 hover:text-[#00796B]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>

                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-extrabold text-[#00796B] uppercase shadow-xs ring-1 ring-teal-200">
                  <Sparkles className="h-3.5 w-3.5 text-[#FF7A00]" />
                  {selectedClass.name} • Chapter {chapter.number}
                </span>
              </div>
            </div>

            <div className="relative flex flex-col items-center px-8 py-12 text-center">
              <div className="pointer-events-none absolute right-6 bottom-6 text-[#009688]/[0.05]">
                {getChapterTopicIcon(chapter.title, 'h-28 w-28')}
              </div>

              <div className="relative mb-6 w-64 overflow-hidden rounded-3xl shadow-lg ring-4 ring-teal-100 transition-transform duration-300 hover:scale-105">
                <ModeArtwork mode="ppt" className="h-40 w-full" />
              </div>

              <span className="rounded-full bg-teal-50 px-3.5 py-1 text-[11px] font-extrabold tracking-wider text-[#00796B] uppercase ring-1 ring-teal-200">
                Smartboard Teaching Aid
              </span>

              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#0A111F]">
                {chapter.title}
              </h1>

              {chapter.ppt.pptPath ? (
                <div className="mt-8 flex flex-col items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      playPop();
                      handleOpenPpsx();
                    }}
                    className="shimmer-btn jelly-btn inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#009688] to-[#00796B] px-9 py-4 text-base font-extrabold text-white shadow-lg shadow-teal-600/25 transition hover:-translate-y-0.5 hover:brightness-110"
                  >
                    <ExternalLink className="h-5 w-5" />
                    <span>Open Teaching Aid</span>
                  </button>
                  {launchStatus && (
                    <p className="text-xs font-bold text-[#00796B]">{launchStatus}</p>
                  )}
                </div>
              ) : (
                <p className="mt-6 text-sm font-semibold text-slate-500">
                  No teaching aid file attached for this chapter.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Real PDF slide viewer (only shown if slides.pdf exists)
  return (
    <div ref={stageRef} className="flex h-[calc(100vh-64px)] flex-col bg-[#0E1E32] text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-5 py-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-1.5 text-xs font-bold hover:bg-white/20"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={currentSlide === 0}
            onClick={() => setCurrentSlide((s) => Math.max(0, s - 1))}
            className="rounded-lg bg-white/10 p-1.5 disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-xs font-bold">
            Slide {currentSlide + 1} / {pdfDoc.numPages}
          </span>
          <button
            type="button"
            disabled={currentSlide >= pdfDoc.numPages - 1}
            onClick={() => setCurrentSlide((s) => Math.min(pdfDoc.numPages - 1, s + 1))}
            className="rounded-lg bg-white/10 p-1.5 disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={toggleFullscreen}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7A00] px-3.5 py-1.5 text-xs font-extrabold"
        >
          {isStageFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          {isStageFullscreen ? 'Exit' : 'Present'}
        </button>
      </div>

      <div className="flex flex-1 items-center justify-center overflow-auto p-6">
        <canvas ref={canvasRef} className="max-h-full max-w-full rounded-xl shadow-2xl" />
      </div>
    </div>
  );
};
