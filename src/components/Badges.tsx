import type { DamageCategory, ElementType, UnitRarity } from '../types/database';
import { getDamageTypeLabel, getElementLabel, useI18n } from '../i18n/I18nContext';

const ELEMENT_STYLES: Record<ElementType, string> = {
  Fire: 'bg-rose-500/20 text-rose-200 border-rose-400/45 shadow-sm shadow-rose-950/50',
  Ice: 'bg-sky-500/20 text-sky-200 border-sky-400/45 shadow-sm shadow-sky-950/50',
  Wind: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/45 shadow-sm shadow-emerald-950/50',
  Earth: 'bg-amber-500/20 text-amber-200 border-amber-400/45 shadow-sm shadow-amber-950/50',
  Light: 'bg-yellow-400/20 text-yellow-100 border-yellow-300/50 shadow-sm shadow-yellow-950/50',
  Dark: 'bg-purple-500/25 text-purple-200 border-purple-400/50 shadow-sm shadow-purple-950/50',
  Unknown: 'bg-slate-700/45 text-slate-300 border-slate-500/40',
};

const RARITY_STYLES: Record<UnitRarity, string> = {
  Cosmic:
    'bg-gradient-to-r from-fuchsia-500/30 via-purple-500/25 to-cyan-500/30 text-fuchsia-100 border-fuchsia-400/60 shadow-sm shadow-fuchsia-900/50',
  Divine: 'bg-amber-400/25 text-amber-100 border-amber-300/60 shadow-sm shadow-amber-900/50',
  Secret: 'bg-rose-500/25 text-rose-100 border-rose-400/60 shadow-sm shadow-rose-900/50',
  Mythic: 'bg-violet-500/25 text-violet-100 border-violet-400/55',
  Legendary: 'bg-orange-500/25 text-orange-200 border-orange-400/50',
  Epic: 'bg-purple-500/20 text-purple-200 border-purple-400/45',
  Rare: 'bg-blue-500/20 text-blue-200 border-blue-400/45',
  Uncommon: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/45',
  Common: 'bg-slate-600/30 text-slate-200 border-slate-500/45',
  Exclusive: 'bg-emerald-400/25 text-emerald-100 border-emerald-300/55',
  Event: 'bg-yellow-500/25 text-yellow-100 border-yellow-400/55',
  Raid: 'bg-lime-500/25 text-lime-100 border-lime-400/55',
  Tower: 'bg-cyan-500/25 text-cyan-100 border-cyan-400/55',
  Champion:
    'bg-gradient-to-r from-amber-500/30 to-rose-500/30 text-amber-100 border-amber-300/60 shadow-sm shadow-amber-900/50',
  Admin: 'bg-red-600/30 text-red-100 border-red-400/60',
};

export function ElementBadge({ element }: { element: ElementType }) {
  const { lang } = useI18n();
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-md border ${ELEMENT_STYLES[element]}`}
    >
      {getElementLabel(element, lang)}
    </span>
  );
}

export function RarityBadge({ rarity }: { rarity: UnitRarity }) {
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-black tracking-wide uppercase rounded-md border ${RARITY_STYLES[rarity]}`}
    >
      {rarity}
    </span>
  );
}

export function DamageTypeBadge({ type }: { type: DamageCategory }) {
  const { lang } = useI18n();
  const label = getDamageTypeLabel(type, lang);
  if (type === 'PHYSICAL') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-bold rounded-md border bg-orange-500/20 text-orange-200 border-orange-400/45">
        {label}
      </span>
    );
  }
  if (type === 'MAGICAL') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-bold rounded-md border bg-indigo-500/25 text-indigo-200 border-indigo-400/45">
        {label}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold rounded-md border bg-slate-700/40 text-slate-400 border-slate-600/40">
      {label}
    </span>
  );
}

export function TierBadge({ tier }: { tier: 'S+' | 'S' | 'A' | 'B' | 'C' }) {
  const styles: Record<string, string> = {
    'S+': 'bg-gradient-to-r from-fuchsia-500 via-amber-400 to-cyan-300 text-slate-950 font-black shadow-sm shadow-fuchsia-500/40',
    S: 'bg-rose-500/25 text-rose-100 border border-rose-400/55 font-bold',
    A: 'bg-violet-500/25 text-violet-100 border border-violet-400/50 font-bold',
    B: 'bg-sky-500/20 text-sky-200 border border-sky-400/45 font-semibold',
    C: 'bg-slate-700/50 text-slate-300 border border-slate-600 font-medium',
  };
  return (
    <span className={`inline-flex items-center justify-center min-w-[2.1rem] px-1.5 py-0.5 text-xs rounded ${styles[tier]}`}>
      {tier}
    </span>
  );
}
