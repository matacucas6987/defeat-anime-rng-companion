import type { DamageCategory, ElementType, UnitRarity } from '../types/database';

const ELEMENT_STYLES: Record<ElementType, string> = {
  Fire: 'bg-rose-500/15 text-rose-300 border-rose-500/35',
  Ice: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
  Wind: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
  Earth: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
  Light: 'bg-yellow-400/15 text-yellow-200 border-yellow-400/40',
  Dark: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
  Unknown: 'bg-slate-700/40 text-slate-300 border-slate-600/40',
};

const RARITY_STYLES: Record<UnitRarity, string> = {
  Cosmic: 'bg-gradient-to-r from-fuchsia-500/25 to-cyan-500/25 text-fuchsia-200 border-fuchsia-400/45',
  Divine: 'bg-amber-400/20 text-amber-200 border-amber-400/45',
  Secret: 'bg-rose-500/20 text-rose-200 border-rose-400/45',
  Mythic: 'bg-violet-500/20 text-violet-200 border-violet-400/45',
  Legendary: 'bg-orange-500/20 text-orange-200 border-orange-400/40',
  Epic: 'bg-purple-500/15 text-purple-300 border-purple-400/35',
  Rare: 'bg-blue-500/15 text-blue-300 border-blue-400/35',
  Uncommon: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
  Common: 'bg-slate-600/25 text-slate-300 border-slate-500/35',
  Exclusive: 'bg-emerald-400/20 text-emerald-200 border-emerald-400/45',
  Event: 'bg-yellow-500/20 text-yellow-200 border-yellow-400/45',
  Raid: 'bg-lime-500/20 text-lime-200 border-lime-400/45',
  Tower: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/45',
  Champion: 'bg-gradient-to-r from-amber-500/25 to-rose-500/25 text-amber-100 border-amber-300/50',
  Admin: 'bg-red-600/25 text-red-200 border-red-500/50',
};

export function ElementBadge({ element }: { element: ElementType }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-md border ${ELEMENT_STYLES[element]}`}
    >
      {element === 'Unknown' ? 'Sin Elem.' : element}
    </span>
  );
}

export function RarityBadge({ rarity }: { rarity: UnitRarity }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase rounded-md border ${RARITY_STYLES[rarity]}`}
    >
      {rarity}
    </span>
  );
}

export function DamageTypeBadge({ type }: { type: DamageCategory }) {
  if (type === 'PHYSICAL') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-md border bg-orange-500/15 text-orange-300 border-orange-500/35">
        PHYSICAL
      </span>
    );
  }
  if (type === 'MAGICAL') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-md border bg-indigo-500/20 text-indigo-300 border-indigo-400/40">
        MAGICAL
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-md border bg-slate-700/40 text-slate-400 border-slate-600/40">
      N/D
    </span>
  );
}

export function TierBadge({ tier }: { tier: 'S+' | 'S' | 'A' | 'B' | 'C' }) {
  const styles: Record<string, string> = {
    'S+': 'bg-gradient-to-r from-fuchsia-500 to-amber-400 text-slate-950 font-black',
    S: 'bg-rose-500/25 text-rose-200 border border-rose-400/50 font-bold',
    A: 'bg-violet-500/25 text-violet-200 border border-violet-400/45 font-bold',
    B: 'bg-sky-500/20 text-sky-200 border border-sky-400/40 font-semibold',
    C: 'bg-slate-700/50 text-slate-300 border border-slate-600 font-medium',
  };
  return (
    <span className={`inline-flex items-center justify-center min-w-[2.1rem] px-1.5 py-0.5 text-xs rounded ${styles[tier]}`}>
      {tier}
    </span>
  );
}
