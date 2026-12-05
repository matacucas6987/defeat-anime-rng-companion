import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type {
  DamageCategory,
  ElementType,
  Language,
  MutationDefinition,
  TraitDefinition,
  UnitRarity,
  UnitRoleTag,
} from '../types/database';
import { loadLanguage, saveLanguage } from '../storage/offlineStore';

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: (es: string, en: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => loadLanguage());

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    saveLanguage(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: Language = prev === 'es' ? 'en' : 'es';
      saveLanguage(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const t = useCallback((es: string, en: string) => (lang === 'es' ? es : en), [lang]);

  const value = useMemo(
    () => ({ lang, setLang, toggleLang, t }),
    [lang, setLang, toggleLang, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    return {
      lang: 'es',
      setLang: () => undefined,
      toggleLang: () => undefined,
      t: (es) => es,
    };
  }
  return ctx;
}

const ELEMENT_LABELS: Record<ElementType, { es: string; en: string }> = {
  Fire: { es: 'Fuego', en: 'Fire' },
  Ice: { es: 'Hielo', en: 'Ice' },
  Wind: { es: 'Viento', en: 'Wind' },
  Earth: { es: 'Tierra', en: 'Earth' },
  Light: { es: 'Luz', en: 'Light' },
  Dark: { es: 'Oscuro', en: 'Dark' },
  Unknown: { es: 'Sin Elem.', en: 'No Elem.' },
};

export function getElementLabel(el: ElementType | 'Neutral', lang: Language): string {
  if (el === 'Neutral') return lang === 'es' ? 'Neutral' : 'Neutral';
  return ELEMENT_LABELS[el]?.[lang] ?? el;
}

const DAMAGE_TYPE_LABELS: Record<DamageCategory, { es: string; en: string }> = {
  PHYSICAL: { es: 'FÍSICO', en: 'PHYSICAL' },
  MAGICAL: { es: 'MÁGICO', en: 'MAGICAL' },
  UNKNOWN: { es: 'N/D', en: 'N/A' },
};

export function getDamageTypeLabel(dt: DamageCategory, lang: Language): string {
  return DAMAGE_TYPE_LABELS[dt]?.[lang] ?? dt;
}

const ROLE_LABELS: Record<UnitRoleTag, { es: string; en: string }> = {
  'Boss Killer': { es: 'Cazador de Jefes', en: 'Boss Killer' },
  'AoE / Wave Clear': { es: 'Área / Oleadas', en: 'AoE / Wave Clear' },
  'DoT (Burn/Bleed)': { es: 'Daño Progresivo (DoT)', en: 'DoT (Burn/Bleed)' },
  'Support / Buff': { es: 'Soporte / Buff', en: 'Support / Buff' },
  'CC / Freeze / Stun': { es: 'Control (Stun/Freeze)', en: 'CC / Freeze / Stun' },
  Summoner: { es: 'Invocador', en: 'Summoner' },
  'Crit Scaler': { es: 'Escalador Crítico', en: 'Crit Scaler' },
};

export function getRoleLabel(role: UnitRoleTag, lang: Language): string {
  return ROLE_LABELS[role]?.[lang] ?? role;
}

const TRAIT_EN_NAMES: Record<string, string> = {
  none: 'No Trait',
  psychic: 'Psychic',
  instinct: 'Instinct',
  awakened: 'Awakened',
  lightning: 'Lightning Strike',
  marksman: 'Marksman',
  berserker: 'Berserker',
  limitless: 'Limitless',
  precise: 'Precise',
  swift: 'Swift',
};

const TRAIT_EN_BESTFOR: Record<string, string> = {
  none: 'N/A',
  psychic: 'Mob → Mob (100%) (mandatory), ability nukers, AoE, DoT & CC.',
  instinct: 'Cosmic hypercarries, Crit Scalers (Beru, David Ts, Adam Smasher, Akaza, Rin).',
  awakened: 'Boss Killers (Levi, Saitama Serious, Akaza), Guild Raid & Guts (Berserk).',
  lightning: 'Guts (Berserk), supports (Sae, Lucy, Kisame), attack-stackers (Jotaro PT 4, Dante).',
  marksman: 'Crit-proc units (Kaiser, Beru, David Ts, Shidou) & Zone 13 (-20% Crit).',
  berserker: 'Crit DPS units receiving ally speed buffs or Seraphim mutation.',
  limitless: 'Wave clearing in World 1/2 and Infinite Tower while rolling Mythical traits.',
  precise: 'Early/mid game and Zone 13 Dungeon.',
  swift: 'Early game starter trait.',
};

export function getTraitName(trait: Pick<TraitDefinition, 'id' | 'name'>, lang: Language): string {
  if (lang === 'en') return TRAIT_EN_NAMES[trait.id] || trait.name;
  return trait.name;
}

export function getTraitBestFor(trait: TraitDefinition, lang: Language): string {
  if (lang === 'en') return TRAIT_EN_BESTFOR[trait.id] || trait.bestFor;
  return trait.bestFor;
}

const MUTATION_EN_DESC: Record<string, string> = {
  none: 'Base unit with no mutation modifier.',
  seraphim: '+200% Damage (x3.0) and x1.15 Attack Speed. Ideal for no-crit units (Guts Berserk), Saitama (Serious), or attack-speed scalers.',
  genius: '+200% Damage (x3.0), +15% Crit Chance, and x1.25 Crit Damage (final multiplier on crits). King of crit DPS.',
  honored: '+200% Damage (x3.0) and -15% Ability Cooldown ignoring the 50% cap (allows reaching 65% Ability CDR).',
  blossom: '+150% Damage (x2.5), +10% Crit Chance, and x1.15 Crit Damage (final multiplier on crits).',
  astral: '+150% Damage (x2.5) and -10% Ability Cooldown ignoring the 50% cap (up to 60% Ability CDR).',
  angelic: '+150% Damage (x2.5) and x1.10 Attack Speed.',
  diamond: '+100% Damage (x2.0) and x2 sell value.',
  gold: '+50% Damage (x1.5) and x1.5 sell value.',
};

export function getMutationName(
  mut: Pick<MutationDefinition, 'id' | 'name' | 'englishName'>,
  lang: Language,
): string {
  if (lang === 'en') {
    if (mut.id === 'none') return 'Normal (No Mutation)';
    return mut.englishName || mut.name;
  }
  return mut.name;
}

export function getMutationDesc(mut: MutationDefinition, lang: Language): string {
  if (lang === 'en') return MUTATION_EN_DESC[mut.id] || mut.description;
  return mut.description;
}

export function getStarLabelLocalized(stars: number, lang: Language): string {
  if (stars <= 5) {
    return lang === 'es'
      ? `${stars}★ Dorada${stars === 1 ? '' : 's'}`
      : `${stars}★ Gold`;
  }
  const rb = Math.min(5, stars - 5);
  return `${rb}★ Rainbow`;
}

export function getRarityGlowClass(rarity: UnitRarity | 'Rainbow'): string {
  switch (rarity) {
    case 'Rainbow':
      return 'rarity-card-rainbow';
    case 'Cosmic':
      return 'rarity-card-cosmic';
    case 'Divine':
      return 'rarity-card-divine';
    case 'Secret':
      return 'rarity-card-secret';
    case 'Mythic':
      return 'rarity-card-mythic';
    case 'Champion':
    case 'Exclusive':
    case 'Event':
      return 'rarity-card-champion';
    case 'Legendary':
      return 'rarity-card-legendary';
    case 'Epic':
      return 'rarity-card-epic';
    case 'Rare':
    case 'Tower':
    case 'Raid':
      return 'rarity-card-rare';
    default:
      return 'rarity-card-common';
  }
}

export function getDayLabel(englishDay: string, lang: Language): string {
  if (lang === 'en') return englishDay;
  const map: Record<string, string> = {
    Monday: 'Lunes',
    Tuesday: 'Martes',
    Wednesday: 'Miércoles',
    Thursday: 'Jueves',
    Friday: 'Viernes',
    Saturday: 'Sábado',
    Sunday: 'Domingo',
  };
  return map[englishDay] || englishDay;
}
