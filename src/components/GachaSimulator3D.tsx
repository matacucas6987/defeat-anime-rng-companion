import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dices,
  Sparkles,
  Zap,
  RotateCcw,
  Target,
  CloudLightning,
  Package,
  Save,
  Eye,
  Flame,
} from 'lucide-react';
import type {
  CalibrationConfig,
  InventoryUnitEntry,
  NormalizedDatabase,
  UnitRarity,
  UnitRecord,
} from '../types/database';
import { UnitAvatar } from './UnitAvatar';
import { RarityBadge, ElementBadge } from './Badges';
import { TiltCard3D } from './TiltCard3D';
import { CharacterStage3D } from './CharacterStage3D';
import { computeBisForUnit } from '../utils/bisEngine';
import { getMutationName, getTraitName, useI18n } from '../i18n/I18nContext';
import { soundEngine } from '../audio/soundEngine';

interface GachaSimulator3DProps {
  db: NormalizedDatabase;
  calibration: CalibrationConfig;
  showRemoteImages: boolean;
  onSaveToInventory: (entry: InventoryUnitEntry) => void;
  onOpenUnit: (unitId: string) => void;
  onNotify?: (msg: string) => void;
}

type SimMode = 'gacha' | 'traits';
type GachaBanner = 'standard' | 'weather' | 'tower' | 'crate';
type LuckMult = 1 | 2 | 4 | 8;
type MutBoostMode = 'normal' | 'x2' | 'tower40' | 'tower50' | 'tower60';

interface PulledEntry {
  id: string;
  unit: UnitRecord;
  mutationId: string;
  mutationName: string;
  mutationColor: string;
  rarityRank: number;
}

const RARITY_ORDER: UnitRarity[] = [
  'Cosmic',
  'Divine',
  'Secret',
  'Mythic',
  'Champion',
  'Tower',
  'Raid',
  'Exclusive',
  'Event',
  'Legendary',
  'Epic',
  'Rare',
  'Uncommon',
  'Common',
];

const RARITY_COLORS: Record<string, { primary: string; secondary: string; glow: string }> = {
  Cosmic: { primary: '#e879f9', secondary: '#22d3ee', glow: 'rgba(232, 121, 249, 0.55)' },
  Divine: { primary: '#fbbf24', secondary: '#f97316', glow: 'rgba(251, 191, 36, 0.52)' },
  Secret: { primary: '#fb7185', secondary: '#e11d48', glow: 'rgba(244, 63, 94, 0.52)' },
  Mythic: { primary: '#a78bfa', secondary: '#6366f1', glow: 'rgba(139, 92, 246, 0.5)' },
  Champion: { primary: '#fde047', secondary: '#fb7185', glow: 'rgba(250, 204, 21, 0.55)' },
  Tower: { primary: '#38bdf8', secondary: '#818cf8', glow: 'rgba(56, 189, 248, 0.48)' },
  Legendary: { primary: '#fb923c', secondary: '#facc15', glow: 'rgba(251, 146, 60, 0.45)' },
  Epic: { primary: '#c084fc', secondary: '#a855f7', glow: 'rgba(192, 132, 252, 0.42)' },
  Rare: { primary: '#60a5fa', secondary: '#38bdf8', glow: 'rgba(96, 165, 250, 0.38)' },
  Mythical: { primary: '#e879f9', secondary: '#22d3ee', glow: 'rgba(232, 121, 249, 0.58)' },
  Uncommon: { primary: '#34d399', secondary: '#10b981', glow: 'rgba(52, 211, 153, 0.38)' },
  Common: { primary: '#94a3b8', secondary: '#64748b', glow: 'rgba(148, 163, 184, 0.32)' },
};

// Realistic rarity weights for Standard Banner (scaled by Luck multiplier for Epic+)
const STANDARD_RARITY_WEIGHTS: { rarity: UnitRarity; weight: number; affectedByLuck: boolean }[] = [
  { rarity: 'Cosmic', weight: 0.015, affectedByLuck: true },
  { rarity: 'Divine', weight: 0.08, affectedByLuck: true },
  { rarity: 'Secret', weight: 0.35, affectedByLuck: true },
  { rarity: 'Mythic', weight: 1.5, affectedByLuck: true },
  { rarity: 'Legendary', weight: 5.5, affectedByLuck: true },
  { rarity: 'Epic', weight: 12.5, affectedByLuck: true },
  { rarity: 'Rare', weight: 22.0, affectedByLuck: false },
  { rarity: 'Uncommon', weight: 26.0, affectedByLuck: false },
  { rarity: 'Common', weight: 32.055, affectedByLuck: false },
];

// Official-style Trait Shard roll odds (sums to 100%)
const TRAIT_ROLL_WEIGHTS: { id: string; pct: number }[] = [
  { id: 'psychic', pct: 0.15 }, // Mythical
  { id: 'instinct', pct: 0.15 }, // Mythical
  { id: 'awakened', pct: 0.6 }, // Divine
  { id: 'lightning', pct: 0.6 }, // Divine
  { id: 'marksman', pct: 1.75 }, // Secret
  { id: 'berserker', pct: 1.75 }, // Secret
  { id: 'limitless', pct: 10.0 }, // Legendary
  { id: 'precise', pct: 25.0 }, // Epic
  { id: 'swift', pct: 60.0 }, // Rare
];

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

// 3D Icosahedron-inspired crystalline die (12 vertices, 20 triangular faces)
const PHI = (1 + Math.sqrt(5)) / 2;
const RAW_ICO_VERTS: Vec3[] = [
  { x: -1, y: PHI, z: 0 },
  { x: 1, y: PHI, z: 0 },
  { x: -1, y: -PHI, z: 0 },
  { x: 1, y: -PHI, z: 0 },
  { x: 0, y: -1, z: PHI },
  { x: 0, y: 1, z: PHI },
  { x: 0, y: -1, z: -PHI },
  { x: 0, y: 1, z: -PHI },
  { x: PHI, y: 0, z: -1 },
  { x: PHI, y: 0, z: 1 },
  { x: -PHI, y: 0, z: -1 },
  { x: -PHI, y: 0, z: 1 },
].map((v) => {
  const len = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
});

const ICO_FACES: [number, number, number][] = [
  [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
  [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
  [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
  [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
];

function rot3(p: Vec3, ax: number, ay: number, az: number): Vec3 {
  const cy = Math.cos(ay), sy = Math.sin(ay);
  const x1 = p.x * cy - p.z * sy;
  const z1 = p.x * sy + p.z * cy;
  const cx = Math.cos(ax), sx = Math.sin(ax);
  const y2 = p.y * cx - z1 * sx;
  const z2 = p.y * sx + z1 * cx;
  const cz = Math.cos(az), sz = Math.sin(az);
  return { x: x1 * cz - y2 * sz, y: x1 * sz + y2 * cz, z: z2 };
}

function hexRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function GachaStage3D({
  paletteKey,
  burstSignal,
  label,
}: {
  paletteKey: string;
  burstSignal: number;
  label: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const palRef = useRef(RARITY_COLORS.Cosmic);
  const burstRef = useRef(0);
  const hoverRef = useRef({ x: 0, y: 0, on: false });

  palRef.current = RARITY_COLORS[paletteKey] || RARITY_COLORS.Cosmic;

  useEffect(() => {
    if (burstSignal > 0) {
      burstRef.current = 1.0;
    }
  }, [burstSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const sparks = Array.from({ length: 48 }, (_, i) => ({
      a: (i / 48) * Math.PI * 2,
      rad: 1.3 + (i % 6) * 0.2,
      y: ((i % 7) - 3) * 0.28,
      spd: 0.55 + (i % 5) * 0.2,
      sz: 1.4 + (i % 3) * 0.85,
    }));

    let raf = 0;
    let ry = 0;
    let rx = 0.4;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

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

      burstRef.current = Math.max(0, burstRef.current - dt * 1.45);
      const b = burstRef.current;
      const pal = palRef.current;
      const [pr, pg, pb] = hexRgb(pal.primary);
      const [sr, sg, sb] = hexRgb(pal.secondary);

      ry += dt * (1.05 + (hoverRef.current.on ? 0.8 : 0) + b * 9.5);
      rx += dt * (0.45 + b * 5.0);

      const cx = w / 2;
      const cy = h / 2 + Math.sin(now * 0.0028) * 3.5;
      const scale = Math.min(w, h) * 0.3 * (1 + b * 0.18);
      const fov = 4.6;

      // Energy Pillar / Halo
      const haloR = scale * (2.2 + b * 1.0);
      const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, haloR);
      halo.addColorStop(0, `rgba(${pr},${pg},${pb},${0.45 + b * 0.35})`);
      halo.addColorStop(0.5, `rgba(${sr},${sg},${sb},${0.16 + b * 0.18})`);
      halo.addColorStop(1, 'rgba(9,9,18,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
      ctx.fill();

      // Shockwaves on burst
      if (b > 0.02) {
        ctx.strokeStyle = `rgba(${pr},${pg},${pb},${b * 0.9})`;
        ctx.lineWidth = 3 * b;
        ctx.beginPath();
        ctx.arc(cx, cy, scale * (1.1 + (1 - b) * 2.4), 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(${sr},${sg},${sb},${b * 0.65})`;
        ctx.lineWidth = 1.8 * b;
        ctx.beginPath();
        ctx.arc(cx, cy, scale * (0.8 + (1 - b) * 3.1), 0, Math.PI * 2);
        ctx.stroke();
      }

      const proj = (pt: Vec3) => {
        const d = fov / (fov + pt.z);
        return { x: cx + pt.x * scale * d, y: cy + pt.y * scale * d, z: pt.z, d };
      };

      // Orbital sparks
      for (let i = 0; i < sparks.length; i++) {
        const sp = sparks[i];
        const a = sp.a + now * 0.001 * sp.spd;
        const rRad = sp.rad + b * 0.95;
        const v = rot3(
          { x: Math.cos(a) * rRad, y: sp.y, z: Math.sin(a) * rRad },
          0.45 + hoverRef.current.y * 0.3,
          ry * 0.25,
          hoverRef.current.x * 0.3,
        );
        const p2 = proj(v);
        const alpha = Math.max(0.18, Math.min(0.95, 0.7 - p2.z * 0.2));
        ctx.fillStyle = i % 2 === 0 ? `rgba(${pr},${pg},${pb},${alpha})` : `rgba(${sr},${sg},${sb},${alpha})`;
        ctx.beginPath();
        ctx.arc(p2.x, p2.y, sp.sz * p2.d * (1 + b * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }

      // 3D Icosahedron Die
      const tVerts = RAW_ICO_VERTS.map((v) =>
        rot3(v, rx + hoverRef.current.y * 0.4, ry, hoverRef.current.x * 0.4),
      );
      const pVerts = tVerts.map(proj);
      const light = { x: -0.4, y: -0.7, z: -0.6 };

      const faces = ICO_FACES.map(([a, bIdx, c]) => {
        const va = tVerts[a], vb = tVerts[bIdx], vc = tVerts[c];
        const avgZ = (va.z + vb.z + vc.z) / 3;
        const ux = vb.x - va.x, uy = vb.y - va.y, uz = vb.z - va.z;
        const vx = vc.x - va.x, vy = vc.y - va.y, vz = vc.z - va.z;
        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len; ny /= len; nz /= len;
        const diff = Math.abs(nx * light.x + ny * light.y + nz * light.z);
        return { a, bIdx, c, avgZ, diff };
      }).sort((f1, f2) => f2.avgZ - f1.avgZ);

      for (const f of faces) {
        const pa = pVerts[f.a], pb2 = pVerts[f.bIdx], pc = pVerts[f.c];
        const m = f.diff;
        const r = Math.min(255, Math.round(sr * (1 - m) + pr * m + m * 55));
        const g = Math.min(255, Math.round(sg * (1 - m) + pg * m + m * 55));
        const bl = Math.min(255, Math.round(sb * (1 - m) + pb * m + m * 55));
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb2.x, pb2.y);
        ctx.lineTo(pc.x, pc.y);
        ctx.closePath();
        ctx.fillStyle = `rgba(${r},${g},${bl},${(0.32 + m * 0.46).toFixed(2)})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(255,255,255,${(0.25 + m * 0.55).toFixed(2)})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      ctx.restore();
      raf = window.requestAnimationFrame(frame);
    };

    raf = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return (
    <div
      className="relative w-full h-56 flex items-center justify-center select-none"
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        hoverRef.current = {
          x: ((e.clientX - r.left) / r.width - 0.5) * 2,
          y: ((e.clientY - r.top) / r.height - 0.5) * 2,
          on: true,
        };
      }}
      onMouseLeave={() => {
        hoverRef.current = { x: 0, y: 0, on: false };
      }}
    >
      <canvas ref={canvasRef} className="w-full h-full block" />
      <div className="absolute bottom-2 inset-x-0 flex justify-center pointer-events-none">
        <span
          className="px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-slate-950/85 border backdrop-blur-md"
          style={{
            borderColor: (RARITY_COLORS[paletteKey] || RARITY_COLORS.Cosmic).primary,
            color: (RARITY_COLORS[paletteKey] || RARITY_COLORS.Cosmic).primary,
            boxShadow: `0 0 18px ${(RARITY_COLORS[paletteKey] || RARITY_COLORS.Cosmic).glow}`,
          }}
        >
          {label}
        </span>
      </div>
    </div>
  );
}

export function GachaSimulator3D({
  db,
  calibration,
  showRemoteImages,
  onSaveToInventory,
  onOpenUnit,
  onNotify,
}: GachaSimulator3DProps) {
  const { lang, t } = useI18n();
  const [mode, setMode] = useState<SimMode>('gacha');

  // --- GACHA SIMULATOR STATE ---
  const [banner, setBanner] = useState<GachaBanner>('standard');
  const [luck, setLuck] = useState<LuckMult>(2);
  const [mutBoost, setMutBoost] = useState<MutBoostMode>('normal');
  const [selectedWeatherMutId, setSelectedWeatherMutId] = useState<string>('genius');
  const [selectedCrateId, setSelectedCrateId] = useState<string>('');
  const [gachaRolls, setGachaRolls] = useState(0);
  const [rarityCounts, setRarityCounts] = useState<Record<string, number>>({});
  const [mutCounts, setMutCounts] = useState<Record<string, number>>({});
  const [featuredPull, setFeaturedPull] = useState<PulledEntry | null>(null);
  const [recentBest, setRecentBest] = useState<PulledEntry[]>([]);
  const [burstSignal, setBurstSignal] = useState(0);
  const [stageView, setStageView] = useState<'crystal' | 'pedestal'>('crystal');
  const [pedestalBurstKey, setPedestalBurstKey] = useState(0);

  // --- TRAIT SHARDS SIMULATOR STATE ---
  const playableUnits = useMemo(
    () =>
      db.units
        .filter((u) => !u.archived && u.dmg > 0)
        .sort((a, b) => b.effectiveCritDps - a.effectiveCritDps),
    [db.units],
  );
  const [traitUnitId, setTraitUnitId] = useState<string>(() => playableUnits[0]?.id || '');
  const [targetTraitIds, setTargetTraitIds] = useState<string[]>(['psychic', 'instinct']);
  const [shardsPerRoll, setShardsPerRoll] = useState<number>(5);
  const [traitTotalRolls, setTraitTotalRolls] = useState(0);
  const [traitDistribution, setTraitDistribution] = useState<Record<string, number>>({});
  const [lastRolledTraitId, setLastRolledTraitId] = useState<string>('none');
  const [traitHitStatus, setTraitHitStatus] = useState<string | null>(null);
  const [traitBurst, setTraitBurst] = useState(0);

  const crates = useMemo(
    () => db.gamepasses.filter((g) => g.kind === 'Crate' && g.unitIds.length > 0),
    [db.gamepasses],
  );
  const activeCrate = crates.find((c) => c.id === selectedCrateId) || crates[0];
  const weatherMutations = useMemo(
    () => calibration.mutations.filter((m) => m.sourceGroup === 'Weather'),
    [calibration.mutations],
  );

  const rollableByRarity = useMemo(() => {
    const map = new Map<UnitRarity, UnitRecord[]>();
    for (const u of db.units) {
      if (u.archived || !u.obtainable) continue;
      if (!u.obtainMethods.includes('Rollable')) continue;
      if (!map.has(u.rarity)) map.set(u.rarity, []);
      map.get(u.rarity)!.push(u);
    }
    return map;
  }, [db.units]);

  const towerUnits = useMemo(
    () =>
      db.units.filter(
        (u) => !u.archived && (u.rarity === 'Tower' || u.rarity === 'Champion' || u.obtainMethods.includes('Infinite Tower')),
      ),
    [db.units],
  );

  const rollSingleMutation = (): { id: string; name: string; color: string } => {
    const mutMap = new Map(calibration.mutations.map((m) => [m.id, m]));
    const rollChance = Math.random();

    // Infinite Tower 40%-60% mutation modes
    if (mutBoost === 'tower40' || mutBoost === 'tower50' || mutBoost === 'tower60' || banner === 'tower') {
      const p =
        mutBoost === 'tower60' ? 0.6 : mutBoost === 'tower50' ? 0.5 : mutBoost === 'tower40' ? 0.4 : 0.5;
      if (rollChance < p) {
        const pick = weatherMutations[Math.floor(Math.random() * weatherMutations.length)] || calibration.mutations[1];
        return { id: pick.id, name: getMutationName(pick, lang), color: pick.color };
      }
      return { id: 'none', name: t('Normal', 'Normal'), color: '#94a3b8' };
    }

    const mult = mutBoost === 'x2' ? 2 : 1;
    if (banner === 'weather') {
      const weatherChance = Math.min(0.65, 0.14 * mult);
      if (rollChance < weatherChance) {
        const chosen =
          selectedWeatherMutId === 'any'
            ? weatherMutations[Math.floor(Math.random() * weatherMutations.length)]
            : mutMap.get(selectedWeatherMutId) || weatherMutations[0];
        if (chosen) return { id: chosen.id, name: getMutationName(chosen, lang), color: chosen.color };
      }
    }

    // Standard rolling mutations (Diamond 2.5% * mult, Gold 7.5% * mult)
    if (rollChance < 0.025 * mult) {
      const d = mutMap.get('diamond')!;
      return { id: d.id, name: getMutationName(d, lang), color: d.color };
    }
    if (rollChance < 0.1 * mult) {
      const g = mutMap.get('gold')!;
      return { id: g.id, name: getMutationName(g, lang), color: g.color };
    }
    return { id: 'none', name: t('Normal', 'Normal'), color: '#94a3b8' };
  };

  const rollOneUnit = (): PulledEntry | null => {
    let pickedUnit: UnitRecord | undefined;

    if (banner === 'crate' && activeCrate) {
      const cratePool = activeCrate.unitIds
        .map((id) => db.units.find((u) => u.id === id))
        .filter((u): u is UnitRecord => Boolean(u));
      if (cratePool.length > 0) {
        pickedUnit = cratePool[Math.floor(Math.random() * cratePool.length)];
      }
    } else if (banner === 'tower' && towerUnits.length > 0) {
      pickedUnit = towerUnits[Math.floor(Math.random() * towerUnits.length)];
    }

    if (!pickedUnit) {
      // Weighted rarity roll with Luck multiplier
      const weighted = STANDARD_RARITY_WEIGHTS.filter((rw) => (rollableByRarity.get(rw.rarity)?.length || 0) > 0).map(
        (rw) => ({
          rarity: rw.rarity,
          w: rw.affectedByLuck ? rw.weight * luck : rw.weight,
        }),
      );
      const totalW = weighted.reduce((a, b) => a + b.w, 0);
      let r = Math.random() * totalW;
      let chosenRarity: UnitRarity = 'Common';
      for (const item of weighted) {
        r -= item.w;
        if (r <= 0) {
          chosenRarity = item.rarity;
          break;
        }
      }
      const pool = rollableByRarity.get(chosenRarity) || playableUnits;
      pickedUnit = pool[Math.floor(Math.random() * pool.length)];
    }

    if (!pickedUnit) return null;
    const mut = rollSingleMutation();
    const rRank = RARITY_ORDER.indexOf(pickedUnit.rarity);
    return {
      id: `pull-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      unit: pickedUnit,
      mutationId: mut.id,
      mutationName: mut.name,
      mutationColor: mut.color,
      rarityRank: rRank === -1 ? 99 : rRank,
    };
  };

  const runGachaRolls = (count: number) => {
    const pulled: PulledEntry[] = [];
    const nextRarities = { ...rarityCounts };
    const nextMuts = { ...mutCounts };

    for (let i = 0; i < count; i++) {
      const p = rollOneUnit();
      if (!p) continue;
      pulled.push(p);
      nextRarities[p.unit.rarity] = (nextRarities[p.unit.rarity] || 0) + 1;
      if (p.mutationId !== 'none') {
        nextMuts[p.mutationName] = (nextMuts[p.mutationName] || 0) + 1;
      }
    }
    if (pulled.length === 0) return;

    // Highlight best rarity pull (tie-break by having a mutation)
    pulled.sort(
      (a, b) =>
        a.rarityRank - b.rarityRank ||
        Number(b.mutationId !== 'none') - Number(a.mutationId !== 'none'),
    );
    const best = pulled[0];

    setGachaRolls((prev) => prev + count);
    setRarityCounts(nextRarities);
    setMutCounts(nextMuts);
    setFeaturedPull(best);
    setRecentBest((prev) => [...pulled.slice(0, 6), ...prev].slice(0, 12));
    setBurstSignal((s) => s + 1);

    const isHighTierPedestal = [
      'Cosmic',
      'Divine',
      'Secret',
      'Champion',
      'Mythic',
      'Tower',
      'Raid',
      'Exclusive',
      'Event',
    ].includes(best.unit.rarity);

    if (isHighTierPedestal) {
      setStageView('pedestal');
      setPedestalBurstKey((k) => k + 1);
    }

    if (['Cosmic', 'Divine', 'Secret', 'Champion'].includes(best.unit.rarity)) {
      soundEngine.playRngBurst('cosmic');
    } else if (['Mythic', 'Legendary', 'Tower'].includes(best.unit.rarity) || best.mutationId !== 'none') {
      soundEngine.playRngBurst('high');
    } else {
      soundEngine.playRngBurst('normal');
    }
  };

  const handleSavePulledUnit = (pull: PulledEntry) => {
    const bis = computeBisForUnit(pull.unit, db, calibration);
    const now = new Date().toISOString();
    const isCapped =
      pull.unit.displayName === 'Saitama (Serious)' || pull.unit.displayName === 'Guts (Berserk)';
    onSaveToInventory({
      id: `inv-gacha-${Date.now()}`,
      unitId: pull.unit.id,
      nickname: t('Invocado en Sim 3D', 'Rolled in 3D Sim'),
      starLevel: 0,
      mutationId: pull.mutationId,
      trait1Id: 'none',
      trait2Id: 'none',
      unitUpgradeDmgPct: 0.05,
      unitUpgradeCritPct: isCapped ? 0 : 0.15,
      accessoryTopId: bis.recommendedTop?.id || '',
      accessoryBottomId: bis.recommendedBottom?.id || '',
      accessoryStars: 3,
      topMainStat: bis.topMainStat,
      bottomMainStat: bis.bottomMainStat,
      topSubStat: bis.topSubStat,
      bottomSubStat: bis.bottomSubStat,
      useExclusiveAccessory: false,
      useTransformation: false,
      createdAt: now,
      updatedAt: now,
    });
  };

  // --- TRAIT SHARD ROLLER LOGIC ---
  const rollOneTraitId = (): string => {
    let r = Math.random() * 100;
    for (const tw of TRAIT_ROLL_WEIGHTS) {
      r -= tw.pct;
      if (r <= 0) return tw.id;
    }
    return 'swift';
  };

  const runTraitRolls = (count: number) => {
    const nextDist = { ...traitDistribution };
    let lastId = lastRolledTraitId;
    let hitTarget: string | null = null;

    for (let i = 0; i < count; i++) {
      const tid = rollOneTraitId();
      nextDist[tid] = (nextDist[tid] || 0) + 1;
      lastId = tid;
      if (targetTraitIds.includes(tid)) {
        hitTarget = tid;
      }
    }

    setTraitTotalRolls((r) => r + count);
    setTraitDistribution(nextDist);
    setLastRolledTraitId(lastId);
    setTraitBurst((b) => b + 1);

    if (hitTarget) {
      const tr = calibration.traits.find((x) => x.id === hitTarget);
      soundEngine.playRngBurst('cosmic');
      setTraitHitStatus(
        t(
          `¡OBJETIVO CONSEGUIDO! Salió ${tr ? getTraitName(tr, lang) : hitTarget}!`,
          `TARGET HIT! Rolled ${tr ? getTraitName(tr, lang) : hitTarget}!`,
        ),
      );
    } else {
      soundEngine.playClick();
      setTraitHitStatus(null);
    }
  };

  const runAutoRollUntilTarget = () => {
    if (targetTraitIds.length === 0) {
      soundEngine.playWarning();
      onNotify?.(t('Selecciona al menos 1 rasgo objetivo.', 'Select at least 1 target trait.'));
      return;
    }
    const nextDist = { ...traitDistribution };
    let rollsInRun = 0;
    let lastId = 'swift';
    let found = false;
    const MAX_ROLLS = 25000;

    while (rollsInRun < MAX_ROLLS) {
      rollsInRun++;
      const tid = rollOneTraitId();
      nextDist[tid] = (nextDist[tid] || 0) + 1;
      lastId = tid;
      if (targetTraitIds.includes(tid)) {
        found = true;
        break;
      }
    }

    setTraitTotalRolls((r) => r + rollsInRun);
    setTraitDistribution(nextDist);
    setLastRolledTraitId(lastId);
    setTraitBurst((b) => b + 1);

    if (found) {
      const tr = calibration.traits.find((x) => x.id === lastId);
      const spentNow = rollsInRun * shardsPerRoll;
      soundEngine.playRngBurst('cosmic');
      setTraitHitStatus(
        t(
          `🎯 ¡${tr ? getTraitName(tr, lang) : lastId} obtenido en ${rollsInRun.toLocaleString()} tiradas (${spentNow.toLocaleString()} Trait Shards)!`,
          `🎯 Rolled ${tr ? getTraitName(tr, lang) : lastId} in ${rollsInRun.toLocaleString()} rolls (${spentNow.toLocaleString()} Trait Shards)!`,
        ),
      );
    } else {
      soundEngine.playWarning();
      setTraitHitStatus(
        t(
          `Sin éxito tras ${MAX_ROLLS.toLocaleString()} tiradas límite.`,
          `Not hit within ${MAX_ROLLS.toLocaleString()} safety cap rolls.`,
        ),
      );
    }
  };

  const toggleTargetTrait = (id: string) => {
    soundEngine.playClick();
    setTargetTraitIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const combinedTargetOddsPct = TRAIT_ROLL_WEIGHTS.filter((w) => targetTraitIds.includes(w.id)).reduce(
    (a, b) => a + b.pct,
    0,
  );
  const expectedRollsForTarget =
    combinedTargetOddsPct > 0 ? Math.round(100 / combinedTargetOddsPct) : Infinity;
  const lastTraitObj = calibration.traits.find((tr) => tr.id === lastRolledTraitId);
  const traitUnitObj = playableUnits.find((u) => u.id === traitUnitId) || playableUnits[0];

  return (
    <div className="space-y-5">
      {/* Mode Switcher */}
      <div className="glass-panel rounded-2xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              soundEngine.playClick();
              setMode('gacha');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black border cursor-pointer ${
              mode === 'gacha'
                ? 'btn-anime-primary text-white'
                : 'bg-slate-950/75 border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            <Dices className="w-4 h-4" />
            {t('Gacha 3D (Unidades, Climas & Crates)', '3D Gacha (Units, Weathers & Crates)')}
          </button>

          <button
            onClick={() => {
              soundEngine.playClick();
              setMode('traits');
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black border cursor-pointer ${
              mode === 'traits'
                ? 'btn-anime-amber text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]'
                : 'bg-slate-950/75 border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            <Flame className="w-4 h-4" />
            {t('Simulador de Trait Shards (Auto-Roll)', 'Trait Shards Simulator (Auto-Roll)')}
          </button>
        </div>

        <span className="text-[11px] text-slate-400">
          {t('Simulación 100% offline · Sin gastar recursos en Roblox', '100% offline simulation · Risk-free before rolling in Roblox')}
        </span>
      </div>

      {/* ==================== MODE 1: 3D GACHA / WEATHER / CRATES ==================== */}
      {mode === 'gacha' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 3D Stage & Roll Controls */}
          <div className="lg:col-span-5 glass-panel rarity-card-cosmic rounded-3xl p-5 space-y-4">
            {/* Switch between 3D Icosahedron Crystal and Full 3D Character Pedestal */}
            {featuredPull && (
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-black uppercase tracking-wider text-fuchsia-300">
                  {stageView === 'pedestal'
                    ? t('🌟 Invocación en Pedestal 3D', '🌟 3D Pedestal Summon')
                    : t('💎 Cristal Gacha 3D', '💎 3D Gacha Crystal')}
                </span>
                <div className="inline-flex rounded-xl bg-slate-950/90 border border-white/15 p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setStageView('pedestal');
                    }}
                    className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${
                      stageView === 'pedestal'
                        ? 'bg-fuchsia-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {t('Pedestal 3D', '3D Pedestal')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setStageView('crystal');
                    }}
                    className={`px-2 py-1 rounded-lg font-bold cursor-pointer ${
                      stageView === 'crystal'
                        ? 'bg-cyan-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {t('Cristal', 'Crystal')}
                  </button>
                </div>
              </div>
            )}

            {stageView === 'pedestal' && featuredPull ? (
              <CharacterStage3D
                unit={featuredPull.unit}
                starLevel={0}
                mutationId={featuredPull.mutationId}
                mutationLabel={featuredPull.mutationName}
                showRemoteImages={showRemoteImages}
                compact
                summonBurstKey={pedestalBurstKey}
              />
            ) : (
              <GachaStage3D
                paletteKey={featuredPull?.unit.rarity || 'Cosmic'}
                burstSignal={burstSignal}
                label={
                  featuredPull
                    ? `${featuredPull.unit.rarity} · ${featuredPull.unit.displayName}`
                    : t('Cristal Gacha 3D Listo', '3D Gacha Crystal Ready')
                }
              />
            )}

            {/* Banner Selector */}
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {(
                [
                  { id: 'standard', label: t('Banner Estándar', 'Standard Banner'), icon: Sparkles },
                  { id: 'weather', label: t('Evento Weather', 'Weather Event'), icon: CloudLightning },
                  { id: 'tower', label: t('Infinite Tower', 'Infinite Tower'), icon: Zap },
                  { id: 'crate', label: t('Crates', 'Crates'), icon: Package },
                ] as const
              ).map((b) => {
                const Icon = b.icon;
                return (
                  <button
                    key={b.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setBanner(b.id);
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl font-bold border transition cursor-pointer ${
                      banner === b.id
                        ? 'bg-fuchsia-500/25 border-fuchsia-400 text-white'
                        : 'bg-slate-950/75 border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {b.label}
                  </button>
                );
              })}
            </div>

            {banner === 'weather' && (
              <label className="block text-xs space-y-1">
                <span className="text-cyan-300 font-bold">{t('Clima Activo:', 'Active Weather:')}</span>
                <select
                  value={selectedWeatherMutId}
                  onChange={(e) => setSelectedWeatherMutId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-cyan-400/35 text-white"
                >
                  <option value="any">{t('Cualquier Weather aleatorio', 'Any random Weather')}</option>
                  {weatherMutations.map((m) => (
                    <option key={m.id} value={m.id}>
                      {getMutationName(m, lang)} (x{m.dmgMult.toFixed(1)})
                    </option>
                  ))}
                </select>
              </label>
            )}

            {banner === 'crate' && crates.length > 0 && (
              <label className="block text-xs space-y-1">
                <span className="text-amber-300 font-bold">{t('Elegir Crate:', 'Choose Crate:')}</span>
                <select
                  value={activeCrate?.id || ''}
                  onChange={(e) => setSelectedCrateId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-amber-400/35 text-white"
                >
                  {crates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.unitIds.length} {t('unidades', 'units')})
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* Luck & Mutation Boost Selectors */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="space-y-1">
                <span className="text-slate-400 text-[11px] font-bold">{t('Suerte (Luck)', 'Luck Boost')}</span>
                <div className="grid grid-cols-4 gap-1">
                  {([1, 2, 4, 8] as LuckMult[]).map((lv) => (
                    <button
                      key={lv}
                      onClick={() => {
                        soundEngine.playClick();
                        setLuck(lv);
                      }}
                      className={`py-1.5 rounded-lg font-black border cursor-pointer ${
                        luck === lv
                          ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                          : 'bg-slate-950 border-white/10 text-slate-400'
                      }`}
                    >
                      x{lv}
                    </button>
                  ))}
                </div>
              </div>

              <label className="space-y-1">
                <span className="text-slate-400 text-[11px] font-bold">{t('Mutaciones', 'Mutations')}</span>
                <select
                  value={mutBoost}
                  onChange={(e) => setMutBoost(e.target.value as MutBoostMode)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-white text-xs"
                >
                  <option value="normal">{t('Normal', 'Normal')}</option>
                  <option value="x2">x2 Mutations</option>
                  <option value="tower40">Tower 40% Mut</option>
                  <option value="tower50">Tower 50% Mut</option>
                  <option value="tower60">Tower 60% Mut</option>
                </select>
              </label>
            </div>

            {/* Primary Roll Action Buttons */}
            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                onClick={() => runGachaRolls(1)}
                className="btn-anime-cyan btn-spatial-3d py-2.5 rounded-xl text-white text-xs font-black cursor-pointer"
              >
                🎲 {t('Tirar x1', 'Roll x1')}
              </button>
              <button
                onClick={() => runGachaRolls(10)}
                className="btn-anime-primary btn-spatial-3d py-2.5 rounded-xl text-white text-xs font-black cursor-pointer"
              >
                ⚡ {t('Tirar x10', 'Roll x10')}
              </button>
              <button
                onClick={() => runGachaRolls(100)}
                className="btn-anime-amber btn-spatial-3d py-2.5 rounded-xl text-white text-xs font-black cursor-pointer"
              >
                🌌 x100
              </button>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
              <span>
                {t('Total tiradas:', 'Total rolls:')}{' '}
                <strong className="text-white font-mono">{gachaRolls.toLocaleString()}</strong>
              </span>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setGachaRolls(0);
                  setRarityCounts({});
                  setMutCounts({});
                  setFeaturedPull(null);
                  setRecentBest([]);
                  setStageView('crystal');
                }}
                className="inline-flex items-center gap-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t('Limpiar', 'Reset')}
              </button>
            </div>
          </div>

          {/* Right: Featured Result + Session Stats */}
          <div className="lg:col-span-7 space-y-4">
            {featuredPull ? (
              <TiltCard3D
                rarity={featuredPull.unit.rarity}
                maxTilt={6}
                className="glass-panel rounded-3xl p-5 space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-0">
                  <div className="flex items-center gap-4">
                    <UnitAvatar
                      name={featuredPull.unit.displayName}
                      imageUrl={featuredPull.unit.imageUrl}
                      element={featuredPull.unit.element}
                      showRemoteImages={showRemoteImages}
                      size="xl"
                    />
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-black uppercase text-fuchsia-300">
                        ✨ {t('Mejor Resultado de la Tirada', 'Best Pull from Roll')}
                      </div>
                      <div className="text-2xl font-black text-white">
                        {featuredPull.unit.displayName}{' '}
                        <span className="text-sm font-normal text-slate-400">"{featuredPull.unit.alias}"</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <RarityBadge rarity={featuredPull.unit.rarity} />
                        <ElementBadge element={featuredPull.unit.element} />
                        <span
                          className="px-2 py-0.5 rounded-md border text-[11px] font-black bg-slate-950/85"
                          style={{
                            borderColor: featuredPull.mutationColor,
                            color: featuredPull.mutationColor,
                          }}
                        >
                          {featuredPull.mutationName}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex sm:flex-col gap-2 shrink-0">
                    <button
                      onClick={() => handleSavePulledUnit(featuredPull)}
                      className="btn-anime-emerald inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-slate-950 text-xs font-black cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {t('Guardar en Inventario', 'Save to Inventory')}
                    </button>
                    <button
                      onClick={() => onOpenUnit(featuredPull.unit.id)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {t('Ver Menú BiS', 'Open BiS Menu')}
                    </button>
                  </div>
                </div>
              </TiltCard3D>
            ) : (
              <div className="glass-panel rounded-3xl p-8 text-center space-y-2">
                <Sparkles className="w-8 h-8 text-fuchsia-400 mx-auto" />
                <h3 className="text-base font-black text-white">
                  {t('Listo para Invocar en 3D', 'Ready to Summon in 3D')}
                </h3>
                <p className="text-xs text-slate-400">
                  {t(
                    'Elige tu banner, multiplicador de Suerte (x1–x8) y Mutaciones (x2 o Infinite Tower 40%–60%) y pulsa Tirar x1 / x10 / x100.',
                    'Choose your banner, Luck multiplier (x1–x8), and Mutation boost (x2 or Infinite Tower 40%–60%), then click Roll x1 / x10 / x100.',
                  )}
                </p>
              </div>
            )}

            {/* Rarity & Mutation Breakdown */}
            <div className="glass-panel rounded-2xl p-4 space-y-3">
              <h3 className="text-xs font-black uppercase text-cyan-300">
                {t('Resumen de Sesión por Rareza y Mutación', 'Session Rarity & Mutation Breakdown')}
              </h3>
              {gachaRolls === 0 ? (
                <p className="text-xs text-slate-500">
                  {t('Realiza una tirada para ver tus estadísticas.', 'Roll at least once to see session stats.')}
                </p>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {Object.entries(rarityCounts)
                      .sort((a, b) => RARITY_ORDER.indexOf(a[0] as UnitRarity) - RARITY_ORDER.indexOf(b[0] as UnitRarity))
                      .map(([rar, cnt]) => (
                        <span
                          key={rar}
                          className="px-2.5 py-1 rounded-lg bg-slate-950/80 border border-white/10 text-xs font-mono"
                        >
                          <strong className="text-white">{rar}:</strong>{' '}
                          <span className="text-cyan-300 font-black">{cnt}</span>
                        </span>
                      ))}
                  </div>
                  {Object.keys(mutCounts).length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
                      {Object.entries(mutCounts).map(([mName, cnt]) => (
                        <span
                          key={mName}
                          className="px-2 py-0.5 rounded-md bg-fuchsia-500/15 border border-fuchsia-400/35 text-fuchsia-200 text-[11px] font-bold"
                        >
                          {mName}: {cnt}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {recentBest.length > 0 && (
              <div className="glass-panel rounded-2xl p-4 space-y-2.5">
                <h3 className="text-xs font-black uppercase text-amber-300">
                  {t('Historial de Mejores Tiradas', 'Top Pulls History')}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {recentBest.slice(0, 6).map((p) => (
                    <button
                      key={p.id}
                      onClick={() => onOpenUnit(p.unit.id)}
                      className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-950/75 hover:bg-slate-900 border border-white/10 text-left transition cursor-pointer"
                    >
                      <UnitAvatar
                        name={p.unit.displayName}
                        imageUrl={p.unit.imageUrl}
                        element={p.unit.element}
                        showRemoteImages={showRemoteImages}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-white truncate">{p.unit.displayName}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {p.unit.rarity} · <span style={{ color: p.mutationColor }}>{p.mutationName}</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== MODE 2: TRAIT SHARDS SIMULATOR ==================== */}
      {mode === 'traits' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 3D Trait Crystal + Unit + Actions */}
          <div className="lg:col-span-5 glass-panel rarity-card-divine rounded-3xl p-5 space-y-4">
            <GachaStage3D
              paletteKey={lastTraitObj?.rarity || 'Mythical'}
              burstSignal={traitBurst}
              label={
                lastTraitObj && lastTraitObj.id !== 'none'
                  ? `${lastTraitObj.rarity} · ${getTraitName(lastTraitObj, lang)}`
                  : t('Simulador de Trait Shards 3D', '3D Trait Shards Simulator')
              }
            />

            <div className="space-y-2.5 text-xs">
              <label className="block space-y-1">
                <span className="text-amber-300 font-bold">{t('Unidad a Rerrollear:', 'Unit to Reroll:')}</span>
                <select
                  value={traitUnitObj?.id || ''}
                  onChange={(e) => setTraitUnitId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white font-bold"
                >
                  {playableUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.displayName} ("{u.alias}") — {u.rarity}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-slate-400 font-semibold">
                  {t('Costo por tirada (Trait Shards):', 'Cost per roll (Trait Shards):')}
                </span>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={shardsPerRoll}
                  onChange={(e) => setShardsPerRoll(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white font-mono font-bold"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => runTraitRolls(1)}
                className="btn-anime-cyan btn-spatial-3d py-2.5 rounded-xl text-white text-xs font-black cursor-pointer"
              >
                🎲 {t('Tirar x1', 'Roll x1')}
              </button>
              <button
                onClick={() => runTraitRolls(10)}
                className="btn-anime-primary btn-spatial-3d py-2.5 rounded-xl text-white text-xs font-black cursor-pointer"
              >
                ⚡ {t('Tirar x10', 'Roll x10')}
              </button>
            </div>

            <button
              onClick={runAutoRollUntilTarget}
              className="btn-anime-amber btn-spatial-3d w-full py-3 rounded-xl text-white text-xs font-black inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Target className="w-4 h-4" />
              {t('🎯 Auto-Roll hasta Objetivo', '🎯 Auto-Roll Until Target')}
            </button>

            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>
                {t('Prob. objetivo:', 'Target odds:')}{' '}
                <strong className="text-amber-300 font-mono">{combinedTargetOddsPct.toFixed(2)}%</strong>{' '}
                (~{Number.isFinite(expectedRollsForTarget) ? expectedRollsForTarget.toLocaleString() : '∞'}{' '}
                {t('tiradas prom.', 'avg rolls')})
              </span>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setTraitTotalRolls(0);
                  setTraitDistribution({});
                  setLastRolledTraitId('none');
                  setTraitHitStatus(null);
                }}
                className="inline-flex items-center gap-1 hover:text-white cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t('Reset', 'Reset')}
              </button>
            </div>
          </div>

          {/* Right: Target Traits Picker + Cost Telemetry + Distribution */}
          <div className="lg:col-span-7 space-y-4">
            <div className="glass-panel rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <Target className="w-4 h-4 text-fuchsia-300" />
                {t('Rasgos Objetivo (para detener Auto-Roll)', 'Target Traits (Stop Auto-Roll On)')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                {TRAIT_ROLL_WEIGHTS.map((tw) => {
                  const tr = calibration.traits.find((x) => x.id === tw.id);
                  if (!tr) return null;
                  const active = targetTraitIds.includes(tw.id);
                  return (
                    <button
                      key={tw.id}
                      onClick={() => toggleTargetTrait(tw.id)}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? 'bg-fuchsia-500/20 border-fuchsia-400 text-white shadow-sm shadow-fuchsia-500/30'
                          : 'bg-slate-950/75 border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-black truncate">{getTraitName(tr, lang)}</span>
                        <span className="font-mono text-[10px] text-amber-300">{tw.pct}%</span>
                      </div>
                      <div className="text-[10px] text-fuchsia-300 mt-0.5">{tr.rarity}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {traitHitStatus && (
              <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-400/50 text-emerald-100 text-sm font-black animate-unit-enter">
                {traitHitStatus}
              </div>
            )}

            {/* Shards Spent KPI Strip */}
            <div className="grid grid-cols-3 gap-3">
              <div className="glass-panel rounded-2xl p-4 text-center">
                <div className="text-[10px] uppercase text-slate-400 font-bold">
                  {t('Tiradas Totales', 'Total Rerolls')}
                </div>
                <div className="text-2xl font-black text-white font-mono mt-1">
                  {traitTotalRolls.toLocaleString()}
                </div>
              </div>

              <div className="glass-panel rounded-2xl p-4 text-center border-amber-400/35">
                <div className="text-[10px] uppercase text-amber-300 font-bold">
                  {t('Trait Shards Gastados', 'Trait Shards Spent')}
                </div>
                <div className="text-2xl font-black text-amber-200 font-mono mt-1">
                  {(traitTotalRolls * shardsPerRoll).toLocaleString()}
                </div>
              </div>

              <div className="glass-panel rounded-2xl p-4 text-center border-cyan-400/35">
                <div className="text-[10px] uppercase text-cyan-300 font-bold">
                  {t('Costo Promedio Est.', 'Est. Avg Shards')}
                </div>
                <div className="text-2xl font-black text-cyan-200 font-mono mt-1">
                  {Number.isFinite(expectedRollsForTarget)
                    ? (expectedRollsForTarget * shardsPerRoll).toLocaleString()
                    : '—'}
                </div>
              </div>
            </div>

            {/* Live Trait Distribution */}
            <div className="glass-panel rounded-2xl p-4 space-y-2.5">
              <h3 className="text-xs font-black uppercase text-slate-300">
                {t('Distribución de Rasgos Obtenidos', 'Rolled Traits Distribution')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                {TRAIT_ROLL_WEIGHTS.map((tw) => {
                  const tr = calibration.traits.find((x) => x.id === tw.id);
                  const count = traitDistribution[tw.id] || 0;
                  const pct = traitTotalRolls > 0 ? (count / traitTotalRolls) * 100 : 0;
                  return (
                    <div
                      key={tw.id}
                      className="p-2.5 rounded-xl bg-slate-950/75 border border-white/5 flex items-center justify-between"
                    >
                      <span className="text-slate-200 font-semibold truncate">
                        {tr ? getTraitName(tr, lang) : tw.id}
                      </span>
                      <span className="font-mono text-cyan-300 font-bold ml-2">
                        {count}{' '}
                        <span className="text-[10px] text-slate-500">({pct.toFixed(1)}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
