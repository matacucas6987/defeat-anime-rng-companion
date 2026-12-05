import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Backpack,
  Calculator,
  ChevronLeft,
  ChevronRight,
  Compass,
  Dices,
  Map as MapIcon,
  Sparkles,
  Star,
  Swords,
  Wrench,
} from 'lucide-react';
import type { NavTab } from './Layout';
import { useI18n } from '../i18n/I18nContext';
import { useGraphics } from '../context/GraphicsContext';
import { soundEngine } from '../audio/soundEngine';

export interface SpatialModuleItem {
  id: string;
  tab: NavTab;
  subTab?: string;
  titleEs: string;
  titleEn: string;
  subtitleEs: string;
  subtitleEn: string;
  badgeEs: string;
  badgeEn: string;
  accentFrom: string;
  accentTo: string;
  glowColor: string;
  icon: typeof Swords;
}

interface SpatialCarousel3DProps {
  onNavigate: (tab: NavTab, subTab?: string) => void;
  unitCount: number;
  zoneCount: number;
}

export function SpatialCarousel3D({ onNavigate, unitCount, zoneCount }: SpatialCarousel3DProps) {
  const { lang, t } = useI18n();
  const { isUltra } = useGraphics();
  const [activeIdx, setActiveIdx] = useState(0);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const stageRef = useRef<HTMLDivElement>(null);

  const modules = useMemo<SpatialModuleItem[]>(
    () => [
      {
        id: 'units',
        tab: 'units',
        titleEs: 'Unidades & Escenario 3D',
        titleEn: 'Units & 3D Stage',
        subtitleEs: `${unitCount} personajes con avatar 3D interactivo, laboratorio BiS y pruebas de habilidad.`,
        subtitleEn: `${unitCount} characters with interactive 3D avatar, BiS lab & skill previews.`,
        badgeEs: '3D + BiS',
        badgeEn: '3D + BiS',
        accentFrom: '#c026d3',
        accentTo: '#6366f1',
        glowColor: 'rgba(192, 38, 211, 0.55)',
        icon: Swords,
      },
      {
        id: 'inventory',
        tab: 'inventory',
        subTab: 'units',
        titleEs: 'Mi Inventario & Auto-Equipo',
        titleEn: 'My Inventory & Auto-Team',
        subtitleEs: 'Inspecciona tus unidades reales en 3D y arma el mejor equipo de 6 slots automáticamente.',
        subtitleEn: 'Inspect your owned units in 3D and auto-build optimal 6-slot teams.',
        badgeEs: 'Auto-IA',
        badgeEn: 'Auto-AI',
        accentFrom: '#8b5cf6',
        accentTo: '#ec4899',
        glowColor: 'rgba(139, 92, 246, 0.52)',
        icon: Backpack,
      },
      {
        id: 'stars',
        tab: 'inventory',
        subTab: 'stars',
        titleEs: 'Escalera de Estrellas & Trofeos',
        titleEn: '3D Star Ladder & Trophies',
        subtitleEs: 'Planifica de 0★ a 5★ Rainbow (4.00x) y calcula rotaciones para Champions.',
        subtitleEn: 'Plan 0★ to 5★ Rainbow (4.00x) and Infinite Tower Champion rotations.',
        badgeEs: '5★ RB',
        badgeEn: '5★ RB',
        accentFrom: '#f59e0b',
        accentTo: '#f43f5e',
        glowColor: 'rgba(245, 158, 11, 0.52)',
        icon: Star,
      },
      {
        id: 'calculator',
        tab: 'calculator',
        titleEs: 'Calculadora DPS (6 Slots)',
        titleEn: 'DPS Calculator (6 Slots)',
        subtitleEs: 'Compara Equipo A vs B con sinergias, bonds, ventajas elementales y topes oficiales.',
        subtitleEn: 'Compare Team A vs B with synergies, bonds, elemental matchups & hard caps.',
        badgeEs: 'A vs B',
        badgeEn: 'A vs B',
        accentFrom: '#06b6d4',
        accentTo: '#3b82f6',
        glowColor: 'rgba(6, 182, 212, 0.52)',
        icon: Calculator,
      },
      {
        id: 'sim3d',
        tab: 'farming',
        subTab: 'sim3d',
        titleEs: 'Simulador Gacha 3D & Traits',
        titleEn: '3D Gacha & Trait Shards',
        subtitleEs: 'Invoca unidades raras directo al pedestal 3D, prueba Climas y Auto-Roll de Traits.',
        subtitleEn: 'Summon rare pulls straight to the 3D pedestal, test Weathers & Auto-Roll Traits.',
        badgeEs: 'Gacha 3D',
        badgeEn: '3D Gacha',
        accentFrom: '#10b981',
        accentTo: '#06b6d4',
        glowColor: 'rgba(16, 185, 129, 0.52)',
        icon: Dices,
      },
      {
        id: 'farming',
        tab: 'farming',
        subTab: 'zones',
        titleEs: `Guía de Farmeo (${zoneCount} Zonas)`,
        titleEn: `Farming Guide (${zoneCount} Zones)`,
        subtitleEs: 'Drops exactos de Zonas 1–26, World Raid Crusher, Reliquias 3D y Rastreador RNG.',
        subtitleEn: 'Exact Zones 1–26 drops, World Raid Crusher, 3D Relics & RNG Tracker.',
        badgeEs: 'Drops',
        badgeEn: 'Drops',
        accentFrom: '#059669',
        accentTo: '#84cc16',
        glowColor: 'rgba(5, 150, 105, 0.5)',
        icon: MapIcon,
      },
      {
        id: 'tools',
        tab: 'tools',
        titleEs: 'Tradeos, Rasgos & JSON',
        titleEn: 'Trades, Traits & JSON',
        subtitleEs: 'Valida intercambios, consulta tablas de mutaciones/rasgos y sincroniza offline.',
        subtitleEn: 'Validate trades, browse mutations/traits tables and sync Trello JSON offline.',
        badgeEs: 'Tools',
        badgeEn: 'Tools',
        accentFrom: '#f43f5e',
        accentTo: '#a855f7',
        glowColor: 'rgba(244, 63, 94, 0.5)',
        icon: Wrench,
      },
    ],
    [unitCount, zoneCount],
  );

  // Optional gentle mobile gyroscope tilt in Ultra 3D mode (fails silently when unavailable)
  useEffect(() => {
    if (!isUltra || typeof window === 'undefined') return;
    const onOrient = (e: DeviceOrientationEvent) => {
      if (e.gamma == null || e.beta == null) return;
      const nx = Math.max(-1, Math.min(1, e.gamma / 30));
      const ny = Math.max(-1, Math.min(1, (e.beta - 45) / 35));
      setTilt({ x: nx, y: ny });
    };
    window.addEventListener('deviceorientation', onOrient, { passive: true });
    return () => window.removeEventListener('deviceorientation', onOrient);
  }, [isUltra]);

  const count = modules.length;
  const step = (dir: -1 | 1) => {
    soundEngine.playClick();
    setActiveIdx((prev) => (prev + dir + count) % count);
  };

  const getOffset = (idx: number): number => {
    let diff = idx - activeIdx;
    if (diff > count / 2) diff -= count;
    if (diff < -count / 2) diff += count;
    return diff;
  };

  return (
    <section
      ref={stageRef}
      onMouseMove={(e) => {
        if (!isUltra || !stageRef.current) return;
        const r = stageRef.current.getBoundingClientRect();
        setTilt({
          x: ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2,
          y: ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2,
        });
      }}
      onMouseLeave={() => setTilt({ x: 0, y: 0 })}
      className="glass-panel rounded-3xl p-4 sm:p-5 border-fuchsia-500/25 overflow-hidden relative"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="text-sm font-black uppercase tracking-wider text-fuchsia-200 flex items-center gap-2">
            <Compass className="w-4 h-4 text-cyan-300" />
            {t('Navegador Espacial 3D · Carrusel de Módulos', 'Spatial 3D Hub · Orbiting Module Carousel')}
          </h2>
          <p className="text-[11px] text-slate-400">
            {t(
              'Gira los módulos en 3D con las flechas o haz clic en cualquier tarjeta para entrar al instante.',
              'Orbit modules in 3D with the arrows or click any card to jump right in.',
            )}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => step(-1)}
            className="btn-spatial-3d p-2 rounded-xl bg-slate-900/90 hover:bg-fuchsia-500/20 border border-white/15 text-white cursor-pointer"
            aria-label={t('Módulo anterior', 'Previous module')}
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-[11px] font-mono font-bold text-slate-300 px-2">
            {activeIdx + 1} / {count}
          </span>
          <button
            type="button"
            onClick={() => step(1)}
            className="btn-spatial-3d p-2 rounded-xl bg-slate-900/90 hover:bg-fuchsia-500/20 border border-white/15 text-white cursor-pointer"
            aria-label={t('Siguiente módulo', 'Next module')}
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 3D Perspective Orbiting Stage */}
      <div className="spatial-carousel-perspective relative h-[228px] sm:h-[238px] w-full flex items-center justify-center select-none overflow-hidden">
        {modules.map((mod, idx) => {
          const offset = getOffset(idx);
          const abs = Math.abs(offset);
          const visible = abs <= 2;
          if (!visible) return null;

          const isCenter = offset === 0;
          const Icon = mod.icon;
          const translateX = offset * 175;
          const translateZ = isCenter ? 72 : abs === 1 ? -48 : -145;
          const rotateY = offset * -26 + (isCenter && isUltra ? tilt.x * 7 : 0);
          const rotateX = isCenter && isUltra ? -tilt.y * 5 : 0;
          const scale = isCenter ? 1 : abs === 1 ? 0.84 : 0.68;
          const opacity = isCenter ? 1 : abs === 1 ? 0.72 : 0.32;

          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => {
                if (isCenter) {
                  soundEngine.playChime();
                  onNavigate(mod.tab, mod.subTab);
                } else {
                  soundEngine.playClick();
                  setActiveIdx(idx);
                }
              }}
              onMouseEnter={() => soundEngine.playHover()}
              style={{
                transform: `translate3d(${translateX}px, 0px, ${translateZ}px) rotateY(${rotateY}deg) rotateX(${rotateX}deg) scale(${scale})`,
                opacity,
                zIndex: 30 - abs * 10,
                transition: 'transform 340ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease',
                boxShadow: isCenter
                  ? `0 22px 44px -16px ${mod.glowColor}, 0 0 0 1px rgba(255,255,255,0.22) inset`
                  : '0 10px 26px -12px rgba(0,0,0,0.85)',
                background: isCenter
                  ? `linear-gradient(155deg, rgba(25,22,52,0.96), rgba(11,11,26,0.97))`
                  : 'rgba(13, 13, 28, 0.88)',
                borderColor: isCenter ? mod.accentFrom : 'rgba(255,255,255,0.12)',
              }}
              className="absolute w-[256px] sm:w-[292px] rounded-2xl border p-4 text-left cursor-pointer overflow-hidden"
            >
              {/* Holographic Top Bevel Bar */}
              <div
                className="h-1 w-full rounded-full mb-3"
                style={{
                  background: `linear-gradient(90deg, ${mod.accentFrom}, ${mod.accentTo})`,
                }}
              />

              {/* Dynamic Specular Sheen */}
              {isCenter && isUltra && (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: `radial-gradient(circle 180px at ${(tilt.x * 0.5 + 0.5) * 100}% ${(tilt.y * 0.5 + 0.5) * 100}%, rgba(255,255,255,0.16), transparent 68%)`,
                  }}
                />
              )}

              <div className="flex items-start justify-between gap-2 relative z-10">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-lg shrink-0"
                  style={{
                    background: `linear-gradient(135deg, ${mod.accentFrom}, ${mod.accentTo})`,
                  }}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-slate-950/85 border border-white/15 text-cyan-200">
                  {lang === 'es' ? mod.badgeEs : mod.badgeEn}
                </span>
              </div>

              <div className="mt-3 relative z-10">
                <div className="text-sm sm:text-base font-black text-white leading-snug">
                  {lang === 'es' ? mod.titleEs : mod.titleEn}
                </div>
                <p className="text-[11px] text-slate-300 mt-1 line-clamp-2 leading-relaxed">
                  {lang === 'es' ? mod.subtitleEs : mod.subtitleEn}
                </p>
              </div>

              <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-[11px] font-black relative z-10">
                <span className="text-fuchsia-300 inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  {isCenter ? t('Clic para abrir', 'Click to open') : t('Centrar en 3D', 'Focus in 3D')}
                </span>
                <span className="text-cyan-300">→</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Quick Direct Dots */}
      <div className="flex items-center justify-center gap-1.5 mt-1">
        {modules.map((mod, idx) => (
          <button
            key={mod.id}
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setActiveIdx(idx);
            }}
            aria-label={lang === 'es' ? mod.titleEs : mod.titleEn}
            className={`h-2 rounded-full transition-all cursor-pointer ${
              idx === activeIdx ? 'w-7 bg-gradient-to-r from-fuchsia-400 to-cyan-400' : 'w-2 bg-slate-700 hover:bg-slate-500'
            }`}
          />
        ))}
      </div>
    </section>
  );
}
