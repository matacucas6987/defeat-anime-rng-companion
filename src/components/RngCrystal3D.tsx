import { useEffect, useRef, useState } from 'react';
import { Sparkles, Dices } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { useI18n } from '../i18n/I18nContext';

export type CrystalPresetId =
  | 'cosmic'
  | 'divine'
  | 'secret'
  | 'rainbow'
  | 'seraphim'
  | 'genius'
  | 'honored';

interface CrystalPreset {
  id: CrystalPresetId;
  labelEs: string;
  labelEn: string;
  subEs: string;
  subEn: string;
  primary: string;
  secondary: string;
  glow: string;
  core: string;
  rainbow?: boolean;
  speed: number;
  soundTier: 'normal' | 'high' | 'cosmic';
}

const PRESETS: CrystalPreset[] = [
  {
    id: 'cosmic',
    labelEs: 'Cósmico',
    labelEn: 'Cosmic',
    subEs: 'Rareza Suprema · Aura Galáctica',
    subEn: 'Supreme Rarity · Galactic Aura',
    primary: '#e879f9',
    secondary: '#22d3ee',
    glow: 'rgba(217, 70, 239, 0.45)',
    core: '#fdf4ff',
    speed: 1.0,
    soundTier: 'cosmic',
  },
  {
    id: 'rainbow',
    labelEs: '5★ Rainbow',
    labelEn: '5★ Rainbow',
    subEs: 'Multiplicador 4.00x · Prisma Arcoíris',
    subEn: '4.00x Multiplier · Rainbow Prism',
    primary: '#f472b6',
    secondary: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.5)',
    core: '#ffffff',
    rainbow: true,
    speed: 1.35,
    soundTier: 'cosmic',
  },
  {
    id: 'seraphim',
    labelEs: 'Serafín',
    labelEn: 'Seraphim',
    subEs: '+200% DMG · x1.15 Vel. Ataque',
    subEn: '+200% DMG · x1.15 ATK Speed',
    primary: '#fde047',
    secondary: '#fb923c',
    glow: 'rgba(250, 204, 21, 0.48)',
    core: '#fefce8',
    speed: 1.45,
    soundTier: 'high',
  },
  {
    id: 'genius',
    labelEs: 'Genio',
    labelEn: 'Genius',
    subEs: '+200% DMG · +15% Crit · x1.25 Crit',
    subEn: '+200% DMG · +15% Crit · x1.25 Crit',
    primary: '#22d3ee',
    secondary: '#818cf8',
    glow: 'rgba(34, 211, 238, 0.48)',
    core: '#ecfeff',
    speed: 1.15,
    soundTier: 'high',
  },
  {
    id: 'honored',
    labelEs: 'Reconocido',
    labelEn: 'Honored',
    subEs: '+200% DMG · -15% AbCD (Rompe Cap 65%)',
    subEn: '+200% DMG · -15% AbCD (65% Cap Break)',
    primary: '#c084fc',
    secondary: '#f43f5e',
    glow: 'rgba(192, 132, 252, 0.5)',
    core: '#faf5ff',
    speed: 1.2,
    soundTier: 'high',
  },
  {
    id: 'divine',
    labelEs: 'Divino',
    labelEn: 'Divine',
    subEs: 'Resplandor Dorado · Alta Rareza',
    subEn: 'Golden Radiance · High Rarity',
    primary: '#fbbf24',
    secondary: '#f59e0b',
    glow: 'rgba(251, 191, 36, 0.45)',
    core: '#fffbeb',
    speed: 0.95,
    soundTier: 'high',
  },
  {
    id: 'secret',
    labelEs: 'Secreto',
    labelEn: 'Secret',
    subEs: 'Energía Carmesí · Drop Raro',
    subEn: 'Crimson Energy · Rare Drop',
    primary: '#fb7185',
    secondary: '#dc2626',
    glow: 'rgba(244, 63, 94, 0.48)',
    core: '#fff1f2',
    speed: 1.1,
    soundTier: 'normal',
  },
];

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

// Faceted elongated bipyramid / crystal geometry (10 vertices, 16 triangular faces)
const CRYSTAL_VERTS: Vec3[] = [
  { x: 0, y: -1.45, z: 0 }, // 0: top apex
  { x: 0, y: 1.45, z: 0 }, // 1: bottom apex
  // Upper crown ring (4 verts)
  { x: 0.72, y: -0.45, z: 0 },
  { x: 0, y: -0.45, z: 0.72 },
  { x: -0.72, y: -0.45, z: 0 },
  { x: 0, y: -0.45, z: -0.72 },
  // Lower waist ring rotated 45 deg (4 verts)
  { x: 0.52, y: 0.48, z: 0.52 },
  { x: -0.52, y: 0.48, z: 0.52 },
  { x: -0.52, y: 0.48, z: -0.52 },
  { x: 0.52, y: 0.48, z: -0.52 },
];

const CRYSTAL_FACES: [number, number, number][] = [
  // Top pyramid
  [0, 2, 3],
  [0, 3, 4],
  [0, 4, 5],
  [0, 5, 2],
  // Mid belt (alternating facets)
  [2, 6, 3],
  [3, 6, 7],
  [3, 7, 4],
  [4, 7, 8],
  [4, 8, 5],
  [5, 8, 9],
  [5, 9, 2],
  [2, 9, 6],
  // Bottom pyramid
  [1, 6, 9],
  [1, 9, 8],
  [1, 8, 7],
  [1, 7, 6],
];

function rotatePoint(p: Vec3, ax: number, ay: number, az: number): Vec3 {
  // Rotate Y
  const cy = Math.cos(ay);
  const sy = Math.sin(ay);
  const x1 = p.x * cy - p.z * sy;
  const z1 = p.x * sy + p.z * cy;
  const y1 = p.y;
  // Rotate X
  const cx = Math.cos(ax);
  const sx = Math.sin(ax);
  const y2 = y1 * cx - z1 * sx;
  const z2 = y1 * sx + z1 * cx;
  const x2 = x1;
  // Rotate Z
  const cz = Math.cos(az);
  const sz = Math.sin(az);
  return {
    x: x2 * cz - y2 * sz,
    y: x2 * sz + y2 * cz,
    z: z2,
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function hslToHex(h: number, s = 88, l = 64): string {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const color = l / 100 - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

interface RngCrystal3DProps {
  compact?: boolean;
}

export function RngCrystal3D({ compact = false }: RngCrystal3DProps) {
  const { lang, t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [presetId, setPresetId] = useState<CrystalPresetId>('cosmic');
  const [rollCount, setRollCount] = useState(0);
  const presetRef = useRef<CrystalPreset>(PRESETS[0]);
  const mouseRef = useRef({ x: 0, y: 0, hovered: false });
  const burstRef = useRef(0);

  const activePreset = PRESETS.find((p) => p.id === presetId) || PRESETS[0];
  presetRef.current = activePreset;

  const triggerRoll = () => {
    const others = PRESETS.filter((p) => p.id !== presetId);
    const next = others[Math.floor(Math.random() * others.length)] || PRESETS[0];
    setPresetId(next.id);
    setRollCount((c) => c + 1);
    burstRef.current = 1.0;
    soundEngine.playRngBurst(next.soundTier);
  };

  const selectPreset = (p: CrystalPreset) => {
    setPresetId(p.id);
    burstRef.current = 0.75;
    soundEngine.playRngBurst(p.soundTier);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles = Array.from({ length: 42 }, (_, i) => ({
      angle: (i / 42) * Math.PI * 2,
      radius: 1.35 + (i % 7) * 0.19,
      yOffset: ((i % 9) - 4) * 0.24,
      speed: 0.45 + (i % 5) * 0.18,
      size: 1.4 + (i % 3) * 0.9,
      tilt: (i % 2 === 0 ? 1 : -1) * (0.35 + (i % 4) * 0.14),
    }));

    let rafId = 0;
    let rotY = 0;
    let rotX = 0.28;
    let smoothMx = 0;
    let smoothMy = 0;
    let lastTime = performance.now();

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth || 240;
      const h = canvas.clientHeight || 220;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const preset = presetRef.current;
      burstRef.current = Math.max(0, burstRef.current - dt * 1.6);
      const burst = burstRef.current;

      smoothMx += (mouseRef.current.x - smoothMx) * 0.08;
      smoothMy += (mouseRef.current.y - smoothMy) * 0.08;

      const hoverBoost = mouseRef.current.hovered ? 1.55 : 1.0;
      rotY += dt * (0.95 * preset.speed * hoverBoost + burst * 4.5);
      rotX = 0.24 + Math.sin(now * 0.0014) * 0.12 + smoothMy * 0.45;
      const rotZ = smoothMx * 0.35;

      const cx = w / 2;
      const cy = h / 2 + Math.sin(now * 0.0024) * 4;
      const scale = Math.min(w, h) * 0.255 * (1 + burst * 0.14);
      const fov = 5.2;

      const hueShift = (now * 0.09) % 360;
      const pColor = preset.rainbow ? hslToHex(hueShift, 92, 66) : preset.primary;
      const sColor = preset.rainbow ? hslToHex((hueShift + 135) % 360, 92, 62) : preset.secondary;
      const [pr, pg, pb] = hexToRgb(pColor);
      const [sr, sg, sb] = hexToRgb(sColor);

      // Ambient cosmic halo
      const haloR = scale * (2.25 + burst * 0.7);
      const halo = ctx.createRadialGradient(cx, cy, scale * 0.1, cx, cy, haloR);
      halo.addColorStop(0, `rgba(${pr},${pg},${pb},${0.4 + burst * 0.25})`);
      halo.addColorStop(0.45, `rgba(${sr},${sg},${sb},${0.16 + burst * 0.15})`);
      halo.addColorStop(1, 'rgba(9,9,15,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Burst shockwave ring
      if (burst > 0.02) {
        const ringR = scale * (1.1 + (1 - burst) * 2.2);
        ctx.strokeStyle = `rgba(${pr},${pg},${pb},${burst * 0.8})`;
        ctx.lineWidth = 2.5 * burst;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      const project = (pt: Vec3) => {
        const depth = fov / (fov + pt.z);
        return {
          x: cx + pt.x * scale * depth,
          y: cy + pt.y * scale * depth,
          z: pt.z,
          depth,
        };
      };

      // Draw back orbital particles & back half of 3D rings
      const drawRing = (radius: number, tiltX: number, tiltZ: number, color: string, backHalf: boolean) => {
        const segs = 48;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        let started = false;
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * Math.PI * 2;
          const raw: Vec3 = { x: Math.cos(a) * radius, y: 0, z: Math.sin(a) * radius };
          const r = rotatePoint(raw, tiltX + smoothMy * 0.35, rotY * 0.7, tiltZ + smoothMx * 0.3);
          const isBack = r.z > 0;
          if (isBack === backHalf) {
            const p2 = project(r);
            if (!started) {
              ctx.moveTo(p2.x, p2.y);
              started = true;
            } else {
              ctx.lineTo(p2.x, p2.y);
            }
          } else {
            started = false;
          }
        }
        ctx.stroke();
      };

      drawRing(1.62, 1.12, 0.32, `rgba(${sr},${sg},${sb},0.42)`, true);
      drawRing(1.88, -0.82, -0.48, `rgba(${pr},${pg},${pb},0.35)`, true);

      // Compute particles
      const projParticles = particles.map((pt, idx) => {
        const a = pt.angle + now * 0.0008 * pt.speed * preset.speed;
        const rRad = pt.radius + burst * 0.35;
        const v = rotatePoint(
          { x: Math.cos(a) * rRad, y: pt.yOffset, z: Math.sin(a) * rRad },
          pt.tilt + smoothMy * 0.2,
          rotY * 0.35,
          smoothMx * 0.2,
        );
        return { ...project(v), size: pt.size, idx };
      });

      const drawParticleList = (back: boolean) => {
        for (const p of projParticles) {
          if ((p.z > 0) !== back) continue;
          const alpha = Math.max(0.15, Math.min(0.95, 0.65 - p.z * 0.22));
          ctx.fillStyle =
            p.idx % 2 === 0
              ? `rgba(${pr},${pg},${pb},${alpha})`
              : `rgba(${sr},${sg},${sb},${alpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * p.depth, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      drawParticleList(true);

      // Transform crystal vertices
      const transformed = CRYSTAL_VERTS.map((v) => rotatePoint(v, rotX, rotY, rotZ));
      const projected = transformed.map(project);

      // Light direction (top-left-front)
      const light = { x: -0.45, y: -0.65, z: -0.62 };

      // Sort faces painter's algorithm (back to front)
      const faceList = CRYSTAL_FACES.map(([a, b, c]) => {
        const va = transformed[a];
        const vb = transformed[b];
        const vc = transformed[c];
        const avgZ = (va.z + vb.z + vc.z) / 3;

        // Face normal for lighting
        const ux = vb.x - va.x;
        const uy = vb.y - va.y;
        const uz = vb.z - va.z;
        const vx = vc.x - va.x;
        const vy = vc.y - va.y;
        const vz = vc.z - va.z;
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len;
        ny /= len;
        nz /= len;

        const diff = Math.abs(nx * light.x + ny * light.y + nz * light.z);
        return { a, b, c, avgZ, diff };
      }).sort((f1, f2) => f2.avgZ - f1.avgZ);

      // Inner glowing energy core
      const coreGrad = ctx.createRadialGradient(cx, cy, 1, cx, cy, scale * 0.55);
      coreGrad.addColorStop(0, preset.core);
      coreGrad.addColorStop(0.45, `rgba(${pr},${pg},${pb},0.75)`);
      coreGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, scale * 0.55, 0, Math.PI * 2);
      ctx.fill();

      // Render crystal facets
      for (const f of faceList) {
        const pa = projected[f.a];
        const pb2 = projected[f.b];
        const pc = projected[f.c];
        const mix = f.diff;
        const r = Math.round(sr * (1 - mix) + pr * mix + mix * 45);
        const g = Math.round(sg * (1 - mix) + pg * mix + mix * 45);
        const b = Math.round(sb * (1 - mix) + pb * mix + mix * 45);
        const alpha = 0.28 + mix * 0.44;

        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb2.x, pb2.y);
        ctx.lineTo(pc.x, pc.y);
        ctx.closePath();

        ctx.fillStyle = `rgba(${Math.min(255, r)},${Math.min(255, g)},${Math.min(255, b)},${alpha.toFixed(2)})`;
        ctx.fill();

        ctx.strokeStyle = `rgba(255,255,255,${(0.22 + mix * 0.48).toFixed(2)})`;
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }

      // Draw front orbital rings and front particles
      drawRing(1.62, 1.12, 0.32, `rgba(${sr},${sg},${sb},0.85)`, false);
      drawRing(1.88, -0.82, -0.48, `rgba(${pr},${pg},${pb},0.78)`, false);
      drawParticleList(false);

      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="relative flex flex-col items-center">
      <div
        className={`relative ${compact ? 'w-44 h-44' : 'w-56 h-52 sm:w-64 sm:h-56'} cursor-pointer select-none group`}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          mouseRef.current = {
            x: ((e.clientX - rect.left) / rect.width - 0.5) * 2,
            y: ((e.clientY - rect.top) / rect.height - 0.5) * 2,
            hovered: true,
          };
        }}
        onMouseEnter={() => {
          mouseRef.current.hovered = true;
          soundEngine.playHover();
        }}
        onMouseLeave={() => {
          mouseRef.current = { x: 0, y: 0, hovered: false };
        }}
        onClick={triggerRoll}
        title={t('Haz clic para girar el Cristal RNG 3D', 'Click to spin the 3D RNG Crystal')}
      >
        <canvas ref={canvasRef} className="w-full h-full block" />
        <div className="absolute bottom-1 inset-x-0 flex justify-center pointer-events-none">
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border backdrop-blur-md transition group-hover:scale-105"
            style={{
              backgroundColor: 'rgba(9, 9, 18, 0.78)',
              borderColor: activePreset.primary,
              color: activePreset.primary,
              boxShadow: `0 0 18px ${activePreset.glow}`,
            }}
          >
            <Sparkles className="w-3 h-3" />
            {lang === 'es' ? activePreset.labelEs : activePreset.labelEn}
            {rollCount > 0 && <span className="text-slate-400 ml-0.5">#{rollCount}</span>}
          </span>
        </div>
      </div>

      <p className="text-[11px] text-slate-300 text-center mt-1 font-medium">
        {lang === 'es' ? activePreset.subEs : activePreset.subEn}
      </p>

      {/* Interactive Rarity / Mutation 3D Selector */}
      <div className="flex flex-wrap items-center justify-center gap-1 mt-2 max-w-xs">
        {PRESETS.map((p) => {
          const active = p.id === presetId;
          return (
            <button
              key={p.id}
              onClick={() => selectPreset(p)}
              onMouseEnter={() => soundEngine.playHover()}
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition cursor-pointer ${
                active
                  ? 'text-white scale-105'
                  : 'bg-slate-950/70 border-white/10 text-slate-400 hover:text-white'
              }`}
              style={
                active
                  ? {
                      borderColor: p.primary,
                      backgroundColor: `${p.primary}25`,
                      boxShadow: `0 0 12px ${p.glow}`,
                    }
                  : undefined
              }
            >
              {lang === 'es' ? p.labelEs : p.labelEn}
            </button>
          );
        })}
        <button
          onClick={triggerRoll}
          className="btn-anime-primary inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-black text-white cursor-pointer"
          title={t('Simular aura RNG aleatoria', 'Simulate random RNG aura')}
        >
          <Dices className="w-3 h-3" />
          {t('Roll 3D', 'Roll 3D')}
        </button>
      </div>
    </div>
  );
}
