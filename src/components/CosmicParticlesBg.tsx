import { useEffect, useRef } from 'react';
import { useGraphics } from '../context/GraphicsContext';

export function CosmicParticlesBg() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { isUltra } = useGraphics();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const colors = [
      'rgba(232, 121, 249, 0.35)', // cosmic fuchsia
      'rgba(34, 211, 238, 0.32)', // cyan
      'rgba(251, 191, 36, 0.25)', // divine amber
      'rgba(129, 140, 248, 0.3)', // indigo
    ];

    const count = isUltra ? 36 : 12;
    const dots = Array.from({ length: count }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 1 + (i % 3) * 0.85,
      vx: (Math.random() - 0.5) * 0.00018,
      vy: -0.00012 - Math.random() * 0.00025,
      color: colors[i % colors.length],
      phase: Math.random() * Math.PI * 2,
    }));

    let rafId = 0;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const tick = (now: number) => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      for (const d of dots) {
        d.x += d.vx;
        d.y += d.vy;
        if (d.y < -0.02) {
          d.y = 1.02;
          d.x = Math.random();
        }
        if (d.x < -0.02) d.x = 1.02;
        if (d.x > 1.02) d.x = -0.02;

        const twinkle = 0.55 + 0.45 * Math.sin(now * 0.002 + d.phase);
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = d.color;
        ctx.beginPath();
        ctx.arc(d.x * w, d.y * h, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [isUltra]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0 opacity-75"
    />
  );
}
