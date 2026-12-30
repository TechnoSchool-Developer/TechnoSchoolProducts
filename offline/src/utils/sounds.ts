const MUTE_KEY = 'techno_sound_muted';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (isSoundMuted()) return null;
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

export function isSoundMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  duration: number,
  startOffset = 0,
  type: OscillatorType = 'sine',
  gainPeak = 0.08
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + startOffset);
  gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + startOffset + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + startOffset + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + startOffset);
  osc.stop(ctx.currentTime + startOffset + duration + 0.02);
}

export function playPop() {
  const ctx = getCtx();
  if (!ctx) return;
  playTone(ctx, 520, 0.08, 0, 'triangle', 0.06);
  playTone(ctx, 740, 0.07, 0.03, 'sine', 0.04);
}

export function playSuccess() {
  const ctx = getCtx();
  if (!ctx) return;
  playTone(ctx, 523.25, 0.14, 0, 'triangle', 0.07);
  playTone(ctx, 659.25, 0.16, 0.09, 'triangle', 0.07);
}

export function playFanfare() {
  const ctx = getCtx();
  if (!ctx) return;
  playTone(ctx, 523.25, 0.18, 0.0, 'triangle', 0.08);
  playTone(ctx, 659.25, 0.18, 0.12, 'triangle', 0.08);
  playTone(ctx, 783.99, 0.2, 0.24, 'triangle', 0.08);
  playTone(ctx, 1046.5, 0.38, 0.36, 'sine', 0.09);
}

export function playGentleTryAgain() {
  const ctx = getCtx();
  if (!ctx) return;
  playTone(ctx, 320, 0.14, 0, 'sine', 0.05);
  playTone(ctx, 270, 0.18, 0.1, 'sine', 0.05);
}
