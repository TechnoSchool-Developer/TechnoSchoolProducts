import React, { useEffect, useRef } from 'react';

interface ConfettiBurstProps {
  active: boolean;
  durationMs?: number;
}

const COLORS = ['#009688', '#FF7A00', '#FACC15', '#3B82F6', '#EC4899', '#22C55E', '#00C2CB'];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vRot: number;
  alpha: number;
  shape: 'rect' | 'circle';
}

export const ConfettiBurst: React.FC<ConfettiBurstProps> = ({
  active,
  durationMs = 3800,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!active) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = (canvas.width = window.innerWidth);
    const h = (canvas.height = window.innerHeight);

    const particles: Particle[] = [];
    for (let i = 0; i < 110; i++) {
      const fromLeft = i % 2 === 0;
      particles.push({
        x: fromLeft ? w * 0.15 : w * 0.85,
        y: h * 0.32,
        vx: (fromLeft ? 1 : -1) * (3 + Math.random() * 8) + (Math.random() - 0.5) * 4,
        vy: -8 - Math.random() * 9,
        size: 6 + Math.random() * 6,
        color: COLORS[i % COLORS.length],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
        alpha: 1,
        shape: i % 3 === 0 ? 'circle' : 'rect',
      });
    }

    const start = performance.now();
    let rafId = 0;

    const frame = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, w, h);
      const fade = elapsed > durationMs * 0.65 ? Math.max(0, 1 - (elapsed - durationMs * 0.65) / (durationMs * 0.35)) : 1;

      for (const p of particles) {
        p.vy += 0.26;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vRot;
        p.alpha = fade;

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        }
        ctx.restore();
      }

      if (elapsed < durationMs) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [active, durationMs]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-50 h-full w-full"
      aria-hidden="true"
    />
  );
};
