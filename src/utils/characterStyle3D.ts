import type { ElementType, UnitRarity, UnitRecord } from '../types/database';

export type WeaponStyle3D =
  | 'fists'
  | 'sword'
  | 'greatsword'
  | 'katana'
  | 'daggers'
  | 'guns_blade'
  | 'staff'
  | 'spear'
  | 'scythe'
  | 'claws'
  | 'orb';

export type HeadgearStyle3D =
  | 'hair_spiky'
  | 'hair_long'
  | 'hair_twintails'
  | 'bald'
  | 'knight_plume'
  | 'horns'
  | 'blindfold'
  | 'hat'
  | 'mask'
  | 'visor';

export type AbilityAnimStyle3D = 'punch' | 'slash' | 'beam' | 'domain' | 'shot';

export interface CharacterVisualProfile3D {
  skinColor: string;
  hairColor: string;
  headgear: HeadgearStyle3D;
  plumeColor?: string;
  eyeColor: string;
  outfitPrimary: string;
  outfitSecondary: string;
  accentColor: string;
  gloveColor: string;
  bootColor: string;
  hasCape: boolean;
  capeColor: string;
  weapon: WeaponStyle3D;
  weaponPrimary: string;
  weaponGlow: string;
  auraPrimary: string;
  auraSecondary: string;
  abilityStyle: AbilityAnimStyle3D;
  abilityTitleEs: string;
  abilityTitleEn: string;
  archetypeTag: string;
  customModel?: 'berserker';
}

export const ELEMENT_PALETTE_3D: Record<
  ElementType,
  { primary: string; secondary: string; emissive: string; ringShape: 'flame' | 'ice' | 'wind' | 'earth' | 'light' | 'dark' | 'neutral' }
> = {
  Fire: { primary: '#f97316', secondary: '#ef4444', emissive: '#fb923c', ringShape: 'flame' },
  Ice: { primary: '#38bdf8', secondary: '#06b6d4', emissive: '#7dd3fc', ringShape: 'ice' },
  Wind: { primary: '#34d399', secondary: '#10b981', emissive: '#6ee7b7', ringShape: 'wind' },
  Earth: { primary: '#f59e0b', secondary: '#b45309', emissive: '#fcd34d', ringShape: 'earth' },
  Light: { primary: '#fde047', secondary: '#f8fafc', emissive: '#fef08a', ringShape: 'light' },
  Dark: { primary: '#a855f7', secondary: '#6366f1', emissive: '#c084fc', ringShape: 'dark' },
  Unknown: { primary: '#e879f9', secondary: '#22d3ee', emissive: '#f0abfc', ringShape: 'neutral' },
};

export const RARITY_PALETTE_3D: Record<UnitRarity, { primary: string; secondary: string }> = {
  Admin: { primary: '#f43f5e', secondary: '#fde047' },
  Cosmic: { primary: '#e879f9', secondary: '#22d3ee' },
  Divine: { primary: '#fbbf24', secondary: '#f97316' },
  Secret: { primary: '#fb7185', secondary: '#e11d48' },
  Mythic: { primary: '#a78bfa', secondary: '#6366f1' },
  Champion: { primary: '#fde047', secondary: '#fb7185' },
  Tower: { primary: '#38bdf8', secondary: '#818cf8' },
  Raid: { primary: '#f43f5e', secondary: '#9333ea' },
  Exclusive: { primary: '#2dd4bf', secondary: '#06b6d4' },
  Event: { primary: '#f472b6', secondary: '#a855f7' },
  Legendary: { primary: '#fb923c', secondary: '#facc15' },
  Epic: { primary: '#c084fc', secondary: '#a855f7' },
  Rare: { primary: '#60a5fa', secondary: '#38bdf8' },
  Uncommon: { primary: '#34d399', secondary: '#10b981' },
  Common: { primary: '#94a3b8', secondary: '#64748b' },
};

function hashStr(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/**
 * Generates a detailed, iconic 3D stylized Anime/Roblox character visual profile
 * tailored to specific well-known roster characters and intelligently derived for all 171 units.
 */
export function resolveCharacterStyle3D(unit: UnitRecord): CharacterVisualProfile3D {
  const n = `${unit.displayName} ${unit.alias}`.toLowerCase();
  const el = ELEMENT_PALETTE_3D[unit.element] || ELEMENT_PALETTE_3D.Unknown;
  const rar = RARITY_PALETTE_3D[unit.rarity] || RARITY_PALETTE_3D.Cosmic;

  // --- ICONIC HAND-CRAFTED HERO PROFILES ---
  if (n.includes('saitama') || n.includes('bald')) {
    const serious = n.includes('serious');
    return {
      skinColor: '#f6d5b8',
      hairColor: '#f6d5b8',
      headgear: 'bald',
      eyeColor: serious ? '#fef08a' : '#1e293b',
      outfitPrimary: '#facc15',
      outfitSecondary: '#eab308',
      accentColor: '#111827',
      gloveColor: '#dc2626',
      bootColor: '#dc2626',
      hasCape: true,
      capeColor: '#f8fafc',
      weapon: 'fists',
      weaponPrimary: '#dc2626',
      weaponGlow: serious ? '#f97316' : '#facc15',
      auraPrimary: serious ? '#fbbf24' : '#facc15',
      auraSecondary: serious ? '#ef4444' : '#f97316',
      abilityStyle: 'punch',
      abilityTitleEs: serious ? 'Golpe Serio Omnidireccional' : 'Puñetazo Normal',
      abilityTitleEn: serious ? 'Omnidirectional Serious Punch' : 'Normal Punch',
      archetypeTag: 'One Punch Hero',
    };
  }

  if (n.includes('igris') || n.includes('crimson')) {
    return {
      skinColor: '#1e1b2e',
      hairColor: '#dc2626',
      headgear: 'knight_plume',
      plumeColor: '#e11d48',
      eyeColor: '#22d3ee',
      outfitPrimary: '#181826',
      outfitSecondary: '#7f1d1d',
      accentColor: '#e11d48',
      gloveColor: '#27273a',
      bootColor: '#11111d',
      hasCape: true,
      capeColor: '#991b1b',
      weapon: 'greatsword',
      weaponPrimary: '#cbd5e1',
      weaponGlow: '#f43f5e',
      auraPrimary: '#e11d48',
      auraSecondary: '#7c3aed',
      abilityStyle: 'slash',
      abilityTitleEs: 'Tajo Carmesí de las Sombras',
      abilityTitleEn: 'Crimson Shadow Cleave',
      archetypeTag: 'Shadow Knight',
    };
  }

  if (n.includes('dante') || n.includes('daniel')) {
    return {
      skinColor: '#f5d4bc',
      hairColor: '#e2e8f0',
      headgear: 'hair_spiky',
      eyeColor: '#38bdf8',
      outfitPrimary: '#b91c1c',
      outfitSecondary: '#1f2937',
      accentColor: '#f59e0b',
      gloveColor: '#111827',
      bootColor: '#111827',
      hasCape: true,
      capeColor: '#991b1b',
      weapon: 'guns_blade',
      weaponPrimary: '#e2e8f0',
      weaponGlow: '#fb923c',
      auraPrimary: '#ef4444',
      auraSecondary: '#f59e0b',
      abilityStyle: 'shot',
      abilityTitleEs: 'Lluvia Carmesí & Rebelión',
      abilityTitleEn: 'Devil Trigger Barrage',
      archetypeTag: 'Devil Hunter',
    };
  }

  if (n.includes('vergil') || n.includes('vincent')) {
    return {
      skinColor: '#f3d6c2',
      hairColor: '#e2e8f0',
      headgear: 'hair_spiky',
      eyeColor: '#38bdf8',
      outfitPrimary: '#1e3a8a',
      outfitSecondary: '#0f172a',
      accentColor: '#60a5fa',
      gloveColor: '#0f172a',
      bootColor: '#0f172a',
      hasCape: true,
      capeColor: '#1d4ed8',
      weapon: 'katana',
      weaponPrimary: '#e0f2fe',
      weaponGlow: '#38bdf8',
      auraPrimary: '#38bdf8',
      auraSecondary: '#818cf8',
      abilityStyle: 'slash',
      abilityTitleEs: 'Corte del Juicio Final',
      abilityTitleEn: 'Judgement Cut End',
      archetypeTag: 'Dark Slayer',
    };
  }

  if (n.includes('jin-woo') || n.includes('junwo')) {
    return {
      skinColor: '#f3d4be',
      hairColor: '#111827',
      headgear: 'hair_spiky',
      eyeColor: '#38bdf8',
      outfitPrimary: '#0f172a',
      outfitSecondary: '#312e81',
      accentColor: '#a855f7',
      gloveColor: '#1e1b4b',
      bootColor: '#090915',
      hasCape: true,
      capeColor: '#1e1b4b',
      weapon: 'daggers',
      weaponPrimary: '#c084fc',
      weaponGlow: '#22d3ee',
      auraPrimary: '#9333ea',
      auraSecondary: '#22d3ee',
      abilityStyle: 'domain',
      abilityTitleEs: '¡Surge! Dominio del Monarca',
      abilityTitleEn: 'Arise! Shadow Monarch Domain',
      archetypeTag: 'Shadow Monarch',
    };
  }

  if (n.includes('beru') || n.includes('ant king')) {
    return {
      skinColor: '#1e1b4b',
      hairColor: '#312e81',
      headgear: 'horns',
      eyeColor: '#22d3ee',
      outfitPrimary: '#17153b',
      outfitSecondary: '#4c1d95',
      accentColor: '#38bdf8',
      gloveColor: '#2e1065',
      bootColor: '#0f0d24',
      hasCape: true,
      capeColor: '#3b0764',
      weapon: 'claws',
      weaponPrimary: '#38bdf8',
      weaponGlow: '#c084fc',
      auraPrimary: '#7c3aed',
      auraSecondary: '#22d3ee',
      abilityStyle: 'slash',
      abilityTitleEs: 'Furia del Rey Hormiga',
      abilityTitleEn: 'Ant King Shred',
      archetypeTag: 'Shadow Commander',
    };
  }

  if (n.includes('tanjiro') || n.includes('tonjira')) {
    return {
      skinColor: '#f5d2b8',
      hairColor: '#450a0a',
      headgear: 'hair_spiky',
      eyeColor: '#dc2626',
      outfitPrimary: '#059669',
      outfitSecondary: '#111827',
      accentColor: '#fbbf24',
      gloveColor: '#1f2937',
      bootColor: '#111827',
      hasCape: true,
      capeColor: '#047857',
      weapon: 'katana',
      weaponPrimary: '#1f2937',
      weaponGlow: '#fb923c',
      auraPrimary: '#f97316',
      auraSecondary: '#fde047',
      abilityStyle: 'slash',
      abilityTitleEs: 'Danza del Dios del Fuego',
      abilityTitleEn: 'Hinokami Kagura: Sun Halo',
      archetypeTag: 'Sun Hashira',
    };
  }

  if (n.includes('rengoku') || n.includes('blaze')) {
    return {
      skinColor: '#f5d2b8',
      hairColor: '#facc15',
      headgear: 'hair_spiky',
      eyeColor: '#f97316',
      outfitPrimary: '#1e293b',
      outfitSecondary: '#f97316',
      accentColor: '#ef4444',
      gloveColor: '#1e293b',
      bootColor: '#f8fafc',
      hasCape: true,
      capeColor: '#fef3c7',
      weapon: 'katana',
      weaponPrimary: '#fb923c',
      weaponGlow: '#ef4444',
      auraPrimary: '#f97316',
      auraSecondary: '#ef4444',
      abilityStyle: 'slash',
      abilityTitleEs: 'Novena Postura: Purgatorio',
      abilityTitleEn: 'Ninth Form: Rengoku',
      archetypeTag: 'Flame Hashira',
    };
  }

  if (n.includes('akaza') || n.includes('asura')) {
    return {
      skinColor: '#e2e8f0',
      hairColor: '#f43f5e',
      headgear: 'hair_spiky',
      eyeColor: '#facc15',
      outfitPrimary: '#db2777',
      outfitSecondary: '#f8fafc',
      accentColor: '#38bdf8',
      gloveColor: '#1e3a8a',
      bootColor: '#1e3a8a',
      hasCape: false,
      capeColor: '#db2777',
      weapon: 'fists',
      weaponPrimary: '#38bdf8',
      weaponGlow: '#60a5fa',
      auraPrimary: '#38bdf8',
      auraSecondary: '#f43f5e',
      abilityStyle: 'punch',
      abilityTitleEs: 'Brújula Destructiva: Aguja',
      abilityTitleEn: 'Destructive Death: Compass',
      archetypeTag: 'Upper Moon',
    };
  }

  if (n.includes('gojo')) {
    return {
      skinColor: '#f5d8c4',
      hairColor: '#f8fafc',
      headgear: 'blindfold',
      eyeColor: '#38bdf8',
      outfitPrimary: '#0f172a',
      outfitSecondary: '#1e293b',
      accentColor: '#38bdf8',
      gloveColor: '#0f172a',
      bootColor: '#090914',
      hasCape: false,
      capeColor: '#1e293b',
      weapon: 'orb',
      weaponPrimary: '#a855f7',
      weaponGlow: '#e879f9',
      auraPrimary: '#c084fc',
      auraSecondary: '#38bdf8',
      abilityStyle: 'domain',
      abilityTitleEs: 'Vacío Púrpura · Infinito',
      abilityTitleEn: 'Hollow Purple · Unlimited Void',
      archetypeTag: 'Special Grade',
    };
  }

  if (n.includes('sukuna') || n.includes('subuna')) {
    return {
      skinColor: '#f3d2be',
      hairColor: '#fb7185',
      headgear: 'hair_spiky',
      eyeColor: '#ef4444',
      outfitPrimary: '#f8fafc',
      outfitSecondary: '#111827',
      accentColor: '#dc2626',
      gloveColor: '#1f2937',
      bootColor: '#111827',
      hasCape: false,
      capeColor: '#7f1d1d',
      weapon: 'claws',
      weaponPrimary: '#ef4444',
      weaponGlow: '#f43f5e',
      auraPrimary: '#dc2626',
      auraSecondary: '#fb7185',
      abilityStyle: 'domain',
      abilityTitleEs: 'Santuario Malévolo',
      abilityTitleEn: 'Malevolent Shrine',
      archetypeTag: 'King of Curses',
    };
  }

  if (n.includes('guts') || n.includes('berserk') || unit.alias.toLowerCase() === 'slayer' || unit.alias.toLowerCase().includes('slayer (berserk)')) {
    return {
      skinColor: '#0b0b0f',
      hairColor: '#09090d',
      headgear: 'knight_plume',
      plumeColor: '#ff1a1a',
      eyeColor: '#ff1a1a',
      outfitPrimary: '#0b0b0f',
      outfitSecondary: '#18181f',
      accentColor: '#ff1a1a',
      gloveColor: '#0e0e14',
      bootColor: '#09090d',
      hasCape: true,
      capeColor: '#09070b',
      weapon: 'greatsword',
      weaponPrimary: '#18181f',
      weaponGlow: '#ff1a1a',
      auraPrimary: '#ff1a1a',
      auraSecondary: '#991b1b',
      abilityStyle: 'slash',
      abilityTitleEs: 'Tajo Colosal · Dragonslayer',
      abilityTitleEn: 'Berserker Dragonslayer Cleave',
      archetypeTag: 'Berserker Armor',
      customModel: 'berserker',
    };
  }

  if (n.includes('hutao') || n.includes('uhato')) {
    return {
      skinColor: '#f8dcc8',
      hairColor: '#451a03',
      headgear: 'hat',
      eyeColor: '#f43f5e',
      outfitPrimary: '#291512',
      outfitSecondary: '#b91c1c',
      accentColor: '#f59e0b',
      gloveColor: '#450a0a',
      bootColor: '#1c1917',
      hasCape: false,
      capeColor: '#7f1d1d',
      weapon: 'spear',
      weaponPrimary: '#dc2626',
      weaponGlow: '#fb923c',
      auraPrimary: '#f97316',
      auraSecondary: '#f43f5e',
      abilityStyle: 'beam',
      abilityTitleEs: 'Mariposa de Llamas Carmesí',
      abilityTitleEn: 'Spirit Soother Pyre',
      archetypeTag: 'Pyro Polearm',
    };
  }

  if (n.includes('miku') || n.includes('meeku') || n.includes('teto')) {
    const isTeto = n.includes('teto');
    return {
      skinColor: '#fce1cf',
      hairColor: isTeto ? '#f43f5e' : '#22d3ee',
      headgear: 'hair_twintails',
      eyeColor: isTeto ? '#fb7185' : '#06b6d4',
      outfitPrimary: isTeto ? '#1e1b2e' : '#1e293b',
      outfitSecondary: isTeto ? '#e11d48' : '#06b6d4',
      accentColor: isTeto ? '#fbbf24' : '#e879f9',
      gloveColor: '#0f172a',
      bootColor: '#0f172a',
      hasCape: false,
      capeColor: isTeto ? '#e11d48' : '#06b6d4',
      weapon: 'staff',
      weaponPrimary: isTeto ? '#fb7185' : '#22d3ee',
      weaponGlow: isTeto ? '#facc15' : '#e879f9',
      auraPrimary: isTeto ? '#f43f5e' : '#22d3ee',
      auraSecondary: isTeto ? '#fbbf24' : '#e879f9',
      abilityStyle: 'domain',
      abilityTitleEs: 'Concierto Armónico Global',
      abilityTitleEn: 'Global Resonance Encore',
      archetypeTag: 'Vocaloid Idol',
    };
  }

  if (n.includes('joker') || n.includes('phantom')) {
    return {
      skinColor: '#f5d7c4',
      hairColor: '#111827',
      headgear: 'mask',
      eyeColor: '#94a3b8',
      outfitPrimary: '#111827',
      outfitSecondary: '#1f2937',
      accentColor: '#e11d48',
      gloveColor: '#dc2626',
      bootColor: '#09090b',
      hasCape: true,
      capeColor: '#18181b',
      weapon: 'daggers',
      weaponPrimary: '#e2e8f0',
      weaponGlow: '#e11d48',
      auraPrimary: '#e11d48',
      auraSecondary: '#6366f1',
      abilityStyle: 'shot',
      abilityTitleEs: 'Invocación: Nightveil',
      abilityTitleEn: 'Phantom Showtime: Nightveil',
      archetypeTag: 'Phantom Thief',
    };
  }

  if (n.includes('2b') || n.includes('4a')) {
    return {
      skinColor: '#f8e1d4',
      hairColor: '#f1f5f9',
      headgear: 'blindfold',
      eyeColor: '#38bdf8',
      outfitPrimary: '#111827',
      outfitSecondary: '#f8fafc',
      accentColor: '#e2e8f0',
      gloveColor: '#0f172a',
      bootColor: '#09090b',
      hasCape: false,
      capeColor: '#1e293b',
      weapon: 'katana',
      weaponPrimary: '#f8fafc',
      weaponGlow: '#fef08a',
      auraPrimary: '#fde047',
      auraSecondary: '#94a3b8',
      abilityStyle: 'slash',
      abilityTitleEs: 'Contrato Virtuoso & Pod 042',
      abilityTitleEn: 'Virtuous Contract & Pod Laser',
      archetypeTag: 'YoRHa Android',
    };
  }

  if (n.includes('cha hae') || n.includes('himmel')) {
    const isHimmel = n.includes('himmel');
    return {
      skinColor: '#f8dbc7',
      hairColor: isHimmel ? '#60a5fa' : '#fde047',
      headgear: isHimmel ? 'hair_spiky' : 'hair_long',
      eyeColor: isHimmel ? '#38bdf8' : '#fbbf24',
      outfitPrimary: isHimmel ? '#f8fafc' : '#dc2626',
      outfitSecondary: isHimmel ? '#2563eb' : '#f8fafc',
      accentColor: '#facc15',
      gloveColor: '#f8fafc',
      bootColor: isHimmel ? '#1e3a8a' : '#7f1d1d',
      hasCape: true,
      capeColor: isHimmel ? '#3b82f6' : '#fef3c7',
      weapon: 'sword',
      weaponPrimary: '#fef08a',
      weaponGlow: '#fde047',
      auraPrimary: '#fde047',
      auraSecondary: isHimmel ? '#60a5fa' : '#f97316',
      abilityStyle: 'slash',
      abilityTitleEs: isHimmel ? 'Tajo del Héroe Legendario' : 'Danza de la Espada de Luz',
      abilityTitleEn: isHimmel ? 'Heroic Radiant Slash' : 'Sword Dance of Light',
      archetypeTag: 'Radiant Champion',
    };
  }

  if (n.includes('cid') || n.includes('atomic')) {
    return {
      skinColor: '#f4d6c0',
      hairColor: '#0f172a',
      headgear: 'hair_spiky',
      eyeColor: '#ef4444',
      outfitPrimary: '#090915',
      outfitSecondary: '#1e1b4b',
      accentColor: '#a855f7',
      gloveColor: '#090915',
      bootColor: '#090915',
      hasCape: true,
      capeColor: '#1e1b4b',
      weapon: 'sword',
      weaponPrimary: '#312e81',
      weaponGlow: '#c084fc',
      auraPrimary: '#9333ea',
      auraSecondary: '#38bdf8',
      abilityStyle: 'domain',
      abilityTitleEs: 'I Am Atomic',
      abilityTitleEn: 'I Am Atomic',
      archetypeTag: 'Shadow Eminence',
    };
  }

  if (n.includes('adam smasher') || n.includes('david') || n.includes('streetkid')) {
    const isSmasher = n.includes('smasher');
    return {
      skinColor: isSmasher ? '#334155' : '#e5b899',
      hairColor: isSmasher ? '#1e293b' : '#18181b',
      headgear: 'visor',
      eyeColor: isSmasher ? '#ef4444' : '#34d399',
      outfitPrimary: isSmasher ? '#1e293b' : '#facc15',
      outfitSecondary: isSmasher ? '#0f172a' : '#111827',
      accentColor: isSmasher ? '#ef4444' : '#22d3ee',
      gloveColor: '#0f172a',
      bootColor: '#09090b',
      hasCape: false,
      capeColor: '#1e293b',
      weapon: isSmasher ? 'guns_blade' : 'fists',
      weaponPrimary: isSmasher ? '#64748b' : '#22d3ee',
      weaponGlow: isSmasher ? '#ef4444' : '#34d399',
      auraPrimary: isSmasher ? '#ef4444' : '#22d3ee',
      auraSecondary: isSmasher ? '#f97316' : '#34d399',
      abilityStyle: isSmasher ? 'shot' : 'punch',
      abilityTitleEs: isSmasher ? 'Descarga Cyber-Artillería' : 'Sobrecarga Sandevistan',
      abilityTitleEn: isSmasher ? 'Cyber-Artillery Barrage' : 'Sandevistan Overdrive',
      archetypeTag: 'Cyberpunk Legend',
    };
  }

  // --- INTELLIGENT DERIVATION FOR ALL OTHER 150+ UNITS ---
  const h = hashStr(unit.displayName + unit.alias);
  const hairSwatches = ['#18181b', '#f8fafc', '#facc15', '#ef4444', '#38bdf8', '#a855f7', '#fb7185', '#10b981', '#ea580c'];
  const outfitSwatches = ['#1e1b4b', '#172554', '#3f1d38', '#1f2937', '#450a0a', '#064e3b', '#312e81', '#27272a'];

  const isMagical = unit.damageType === 'MAGICAL';
  const hasKatanaWord = /slayer|hashira|samurai|bleach|ichigo|zoro|itachi|sasuke|madara|katana|sword|blade/i.test(
    `${n} ${unit.factions.join(' ')} ${unit.ability}`,
  );
  const hasGunWord = /gun|sniper|pistol|cannon|jinx|starrk|shoot|bullet/i.test(`${n} ${unit.ability}`);
  const hasPunchWord = /punch|fist|martial|garou|jojo|jotaro|dio|mob|naruto|gogeta|brawl/i.test(
    `${n} ${unit.factions.join(' ')} ${unit.ability}`,
  );
  const hasScytheWord = /scythe|reaper|ghoul|kaneki|alucard|death/i.test(`${n} ${unit.factions.join(' ')}`);

  let weapon: WeaponStyle3D = isMagical ? (h % 2 === 0 ? 'staff' : 'orb') : 'sword';
  let abilityStyle: AbilityAnimStyle3D = isMagical ? (h % 2 === 0 ? 'beam' : 'domain') : 'slash';

  if (hasGunWord) {
    weapon = 'guns_blade';
    abilityStyle = 'shot';
  } else if (hasScytheWord) {
    weapon = 'scythe';
    abilityStyle = 'slash';
  } else if (hasPunchWord && !isMagical) {
    weapon = 'fists';
    abilityStyle = 'punch';
  } else if (hasKatanaWord) {
    weapon = 'katana';
    abilityStyle = 'slash';
  }

  const headgears: HeadgearStyle3D[] = ['hair_spiky', 'hair_long', 'hair_spiky', 'visor', 'horns', 'hat'];
  const headgear = headgears[h % headgears.length];

  return {
    skinColor: '#f4d3bc',
    hairColor: hairSwatches[h % hairSwatches.length],
    headgear,
    eyeColor: el.emissive,
    outfitPrimary: outfitSwatches[h % outfitSwatches.length],
    outfitSecondary: el.secondary,
    accentColor: el.primary,
    gloveColor: '#0f172a',
    bootColor: '#090912',
    hasCape: unit.rarity === 'Cosmic' || unit.rarity === 'Divine' || unit.rarity === 'Champion' || h % 3 === 0,
    capeColor: el.secondary,
    weapon,
    weaponPrimary: '#e2e8f0',
    weaponGlow: el.emissive,
    auraPrimary: el.primary,
    auraSecondary: rar.primary,
    abilityStyle,
    abilityTitleEs: unit.ability ? unit.ability.slice(0, 42) : 'Técnica Definitiva',
    abilityTitleEn: unit.ability ? unit.ability.slice(0, 42) : 'Ultimate Technique',
    archetypeTag: `${unit.rarity} · ${unit.element}`,
  };
}
