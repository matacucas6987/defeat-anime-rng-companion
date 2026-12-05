import type {
  AccessoryRecord,
  BattleScenarioConfig,
  BattleScenarioId,
  CalibrationConfig,
  ElementType,
  NormalizedDatabase,
  TeamSlotConfig,
  UnitRecord,
} from '../types/database';
import { OFFICIAL_STAR_MULTIPLIERS } from '../data/traitsAndMutations.ts';

export interface ScenarioDefinition {
  id: BattleScenarioId;
  name: string;
  shortLabel: string;
  description: string;
  critChanceDelta: number; // e.g. -0.20 in Zone 13
  magicalDmgMult: number; // e.g. 0.80 in Zone 18
  physicalDmgMult: number; // e.g. 0.80 in Zone 21
  basicAttackMissRate: number; // e.g. 0.25 in World Raid Crusher
  sameElementDmgMult: number; // e.g. 0.70 in World Raid Crusher
  advantageElementDmgMult: number; // 1.50 normally, 1.15 in World Raid Crusher
}

export const BATTLE_SCENARIOS: ScenarioDefinition[] = [
  {
    id: 'neutral',
    name: 'Estándar / Infinite Tower / Guild Raid',
    shortLabel: 'Estándar',
    description: 'Sin penalizaciones de zona. Ventaja elemental otorga +50% DMG.',
    critChanceDelta: 0,
    magicalDmgMult: 1.0,
    physicalDmgMult: 1.0,
    basicAttackMissRate: 0,
    sameElementDmgMult: 1.0,
    advantageElementDmgMult: 1.5,
  },
  {
    id: 'zone13_dungeon',
    name: 'Zona 13 — Mazmorra (Dungeon)',
    shortLabel: 'Zona 13 (-20% Crit)',
    description: 'Gimmick activo: -20% Crit Chance a todas las unidades.',
    critChanceDelta: -0.2,
    magicalDmgMult: 1.0,
    physicalDmgMult: 1.0,
    basicAttackMissRate: 0,
    sameElementDmgMult: 1.0,
    advantageElementDmgMult: 1.5,
  },
  {
    id: 'zone18_invisible_empire',
    name: 'Zona 18 — Imperio Invisible',
    shortLabel: 'Zona 18 (-20% Mag)',
    description: 'Gimmick activo: -20% DMG a unidades de categoría MAGICAL.',
    critChanceDelta: 0,
    magicalDmgMult: 0.8,
    physicalDmgMult: 1.0,
    basicAttackMissRate: 0,
    sameElementDmgMult: 1.0,
    advantageElementDmgMult: 1.5,
  },
  {
    id: 'zone21_paradise',
    name: 'Zona 21 — Paraíso (World 2)',
    shortLabel: 'Zona 21 (-20% Phys)',
    description: 'Gimmick activo: -20% DMG a unidades de categoría PHYSICAL.',
    critChanceDelta: 0,
    magicalDmgMult: 1.0,
    physicalDmgMult: 0.8,
    basicAttackMissRate: 0,
    sameElementDmgMult: 1.0,
    advantageElementDmgMult: 1.5,
  },
  {
    id: 'world_raid_crusher',
    name: 'World Raid — Adam Smasher (Crusher)',
    shortLabel: 'World Raid Crusher',
    description:
      'Gimmicks activos: 25% fallo en ataques básicos, -30% DMG si compartes elemento con Crusher y +15% DMG si tienes ventaja elemental.',
    critChanceDelta: 0,
    magicalDmgMult: 1.0,
    physicalDmgMult: 1.0,
    basicAttackMissRate: 0.25,
    sameElementDmgMult: 0.7,
    advantageElementDmgMult: 1.15,
  },
];

export const DEFAULT_SCENARIO: BattleScenarioConfig = {
  scenarioId: 'neutral',
  enemyElement: 'Neutral',
};

/**
 * Ventaja elemental oficial (+50% DMG normal / +15% en World Raid Crusher):
 * Fuego > Hielo > Viento > Tierra > Fuego
 * Luz <-> Oscuro (mutuo)
 */
export function hasElementalAdvantage(
  attacker: ElementType,
  defender: ElementType | 'Neutral',
): boolean {
  if (defender === 'Neutral' || attacker === 'Unknown' || defender === 'Unknown') return false;
  if (attacker === 'Fire' && defender === 'Ice') return true;
  if (attacker === 'Ice' && defender === 'Wind') return true;
  if (attacker === 'Wind' && defender === 'Earth') return true;
  if (attacker === 'Earth' && defender === 'Fire') return true;
  if ((attacker === 'Light' && defender === 'Dark') || (attacker === 'Dark' && defender === 'Light')) {
    return true;
  }
  return false;
}

export function getElementalRelation(
  attacker: ElementType,
  defender: ElementType | 'Neutral',
  scenario: ScenarioDefinition,
): { mult: number; label?: string } {
  if (defender === 'Neutral' || attacker === 'Unknown' || defender === 'Unknown') {
    return { mult: 1.0 };
  }
  if (hasElementalAdvantage(attacker, defender)) {
    const pct = Math.round((scenario.advantageElementDmgMult - 1) * 100);
    return { mult: scenario.advantageElementDmgMult, label: `Ventaja Elemental (+${pct}%)` };
  }
  if (attacker === defender && scenario.sameElementDmgMult !== 1.0) {
    const pct = Math.round((scenario.sameElementDmgMult - 1) * 100);
    return { mult: scenario.sameElementDmgMult, label: `Mismo Elemento (${pct}%)` };
  }
  return { mult: 1.0 };
}

export function getStarMultiplier(stars: number, calibration: CalibrationConfig): number {
  const idx = Math.max(0, Math.min(10, Math.round(stars)));
  const arr =
    calibration.starMultipliers && calibration.starMultipliers.length === 11
      ? calibration.starMultipliers
      : OFFICIAL_STAR_MULTIPLIERS;
  return arr[idx] ?? 1.0;
}

export function getStarLabel(stars: number): string {
  if (stars <= 5) return `${stars}★ Dorada${stars === 1 ? '' : 's'}`;
  const rb = Math.min(5, stars - 5);
  return `${rb}★ Rainbow`;
}

export interface CapAlert {
  code: string;
  es: string;
  en: string;
}

export interface SlotBonusInput {
  // Buffs procedentes de aliados (bloqueados por inmunidad de Adam Smasher, potenciados x1.1 por Streetkid Set)
  dmgBonusPct: number;
  magicalBonusPct: number;
  spaReductionPct: number;
  attackSpeedBonus?: number;
  critChanceBonus: number;
  critDmgBonus: number;
  ignoredAllyBuffs?: boolean;
  // Bonos propios por sinergia de facción, bond o posicionamiento (siempre aplican a la unidad)
  selfDmgBonusPct?: number;
  selfSpaReductionPct?: number;
  selfAttackSpeedBonus?: number;
  selfCritChanceBonus?: number;
  selfCritDmgBonus?: number;
  selfBossDmgBonus?: number;
  slotNotes?: string[];
}

export interface SlotDpsResult {
  slotId: string;
  unit: UnitRecord;
  finalDmg: number;
  finalSpa: number;
  rawCritChance: number;
  finalCritChance: number;
  critCap: number;
  critMultiplier: number; // e.g. 2.50x on crit hit
  abilityCdr: number; // 0 to 0.65 (65% max)
  rawBaseAbilityCdr: number;
  bossDmgBonus: number; // e.g. 0.45 (+45%)
  rawDps: number;
  effectiveCritDps: number;
  bossDps: number;
  nonAttacking: boolean;
  dotBonusPct: number;
  starMult: number;
  mutationDmgMult: number;
  accessoryDmgMult: number;
  elementalMult: number;
  elementalNote?: string;
  scenarioNotes: string[];
  passiveNotes: string[];
  capAlerts: CapAlert[];
  setBonusActive?: string;
  exclusiveActive?: string;
  threeStarUnlocked: boolean;
}

export interface ActiveTeamSynergy {
  faction: string;
  count: number;
  required: number;
  active: boolean;
  units: string[];
  summary: string;
}

export interface ActiveTeamBond {
  pair: string;
  effect: string;
}

export interface TeamDpsSummary {
  slots: SlotDpsResult[];
  totalRawDps: number;
  totalEffectiveDps: number;
  totalBossDps: number;
  teamBuffNotes: string[];
  teamDmgBonusPct: number;
  teamSpaReductionPct: number;
  teamAtkSpeedBonusPct: number;
  teamCritChanceBonus: number;
  teamCritDmgBonus: number;
  synergies: ActiveTeamSynergy[];
  bonds: ActiveTeamBond[];
  scenario: ScenarioDefinition;
}

export function unitAppliesBleed(unit: UnitRecord): boolean {
  return /\bbleed\b|\bbleeding\b|laceration/i.test(unit.rawDesc);
}

export function unitAppliesBurn(unit: UnitRecord): boolean {
  return /\bburn\b|\bburning\b|ticks of blaze|amaterasu|spirit burn/i.test(unit.rawDesc);
}

export function unitHasActiveCcAbility(unit: UnitRecord): boolean {
  return Boolean(unit.ability) && unit.roleTags.includes('CC / Freeze / Stun');
}

export function calculateSlotDps(
  slot: TeamSlotConfig,
  db: NormalizedDatabase,
  calibration: CalibrationConfig,
  teamBonuses?: SlotBonusInput,
  scenarioConfig: BattleScenarioConfig = DEFAULT_SCENARIO,
): SlotDpsResult | null {
  const unit = db.units.find((u) => u.id === slot.unitId);
  if (!unit) return null;

  const scenario =
    BATTLE_SCENARIOS.find((s) => s.id === scenarioConfig.scenarioId) || BATTLE_SCENARIOS[0];

  const activeTransform = slot.useTransformation && unit.transformation ? unit.transformation : undefined;
  const baseDmg = activeTransform ? activeTransform.dmg : unit.dmg;
  const baseSpa = activeTransform ? activeTransform.spa : unit.spa;

  const starMult = getStarMultiplier(slot.starLevel, calibration);
  const mutation =
    calibration.mutations.find((m) => m.id === slot.mutationId) || calibration.mutations[0];
  const trait1 = calibration.traits.find((t) => t.id === slot.trait1Id) || calibration.traits[0];
  const trait2 =
    slot.trait2Id && slot.trait2Id !== 'none' && slot.trait2Id !== slot.trait1Id
      ? calibration.traits.find((t) => t.id === slot.trait2Id)
      : undefined;

  const secEff = calibration.doubleTraitSecondaryEfficiency;
  const traitDmgMult = trait1.dmgMult * (trait2 ? 1 + (trait2.dmgMult - 1) * secEff : 1);
  const t1SpaRed = trait1.spaReduction;
  const t2SpaRed = trait2 ? trait2.spaReduction * secEff : 0;
  const traitCritChance = trait1.critChanceBonus + (trait2 ? trait2.critChanceBonus * secEff : 0);
  const traitCritDmg = trait1.critDmgBonus + (trait2 ? trait2.critDmgBonus * secEff : 0);
  const traitAbilityCd = trait1.abilityCdReduction + (trait2 ? trait2.abilityCdReduction * secEff : 0);
  const traitBossDmg = trait1.bossDmgBonus + (trait2 ? trait2.bossDmgBonus * secEff : 0);

  // Accessory calculations
  let accessoryDmgBonus = 0;
  let accessoryMainCdr = 0;
  let accessoryMainCritDmg = 0;
  let accessorySubCritChance = 0;
  let accessorySubAbilityCd = 0;
  let accessorySubDot = 0;
  let accessoryBossBonus = 0;
  let setBonusActive: string | undefined;
  let exclusiveActive: string | undefined;
  let hasStreetkidSet = false;

  const isGutsBerserk = unit.displayName === 'Guts (Berserk)';
  const isSaitamaSerious =
    unit.displayName === 'Saitama (Serious)' ||
    /innate 50% crit chance that cannot be raised higher/i.test(unit.rawDesc);
  const isNonAttacking = unit.displayName === 'Griffith' || unit.displayName === 'Sae';
  let lockZeroCrit = unit.critChance === 0 || isGutsBerserk;
  const capAlerts: CapAlert[] = [];

  const accById = new Map<string, AccessoryRecord>(db.accessories.map((a) => [a.id, a]));
  const exclusiveAcc = unit.exclusiveAccessoryId ? accById.get(unit.exclusiveAccessoryId) : undefined;
  const pieceStat = (slot.accessoryStars || 3) * 0.05; // 5% / 10% / 15%

  const applyPiece = (main: TeamSlotConfig['topMainStat'], sub: TeamSlotConfig['topSubStat']) => {
    if (main === 'dmg') accessoryDmgBonus += pieceStat;
    else if (main === 'critDmg') accessoryMainCritDmg += pieceStat;
    else if (main === 'cdr') accessoryMainCdr += pieceStat;

    if (sub === 'critChance') accessorySubCritChance += pieceStat;
    else if (sub === 'abilityCd') accessorySubAbilityCd += pieceStat;
    else if (sub === 'dotDmg') accessorySubDot += pieceStat;
  };

  if (isGutsBerserk) {
    // Guts (Berserk) permanently locks Berserker Helmet + Berserker Armor (+30% DMG, 0% Crit)
    applyPiece(slot.topMainStat || 'dmg', slot.topSubStat || 'abilityCd');
    applyPiece(slot.bottomMainStat || 'cdr', slot.bottomSubStat || 'dotDmg');
    accessoryDmgBonus += 0.3;
    lockZeroCrit = true;
    setBonusActive = 'Berserker Set (Bloqueado en Guts Berserk): +30% DMG, 0% Crit';
  } else if (slot.useExclusiveAccessory && exclusiveAcc && exclusiveAcc.specialDmgBonusPct) {
    exclusiveActive = `${exclusiveAcc.name} (${exclusiveAcc.setBonus || 'Special'})`;
    accessoryDmgBonus += exclusiveAcc.specialDmgBonusPct / 100;
  } else {
    const top = slot.accessoryTopId ? accById.get(slot.accessoryTopId) : undefined;
    const bot = slot.accessoryBottomId ? accById.get(slot.accessoryBottomId) : undefined;

    if (top) applyPiece(slot.topMainStat || 'dmg', slot.topSubStat || 'critChance');
    if (bot) applyPiece(slot.bottomMainStat || 'critDmg', slot.bottomSubStat || 'critChance');

    if (top && bot && top.setName && top.setName === bot.setName) {
      const sn = top.setName.toLowerCase();
      setBonusActive = `${top.setName}: ${top.setBonus || ''}`;
      if (sn.includes('berserker')) {
        accessoryDmgBonus += 0.3;
        lockZeroCrit = true;
      } else if (sn.includes('streetkid')) {
        hasStreetkidSet = true;
      } else if (sn.includes('union')) {
        if (unit.damageType === 'PHYSICAL') {
          accessoryDmgBonus += 0.1;
        } else {
          setBonusActive = `${top.setName} (Inactivo: requiere unidad PHYSICAL)`;
        }
      } else if (sn.includes('emperor')) {
        if (unit.damageType === 'MAGICAL') {
          accessoryDmgBonus += 0.1;
        } else {
          setBonusActive = `${top.setName} (Inactivo: requiere unidad MAGICAL)`;
        }
      } else if (sn.includes('pirate')) {
        accessoryBossBonus += 0.1;
      } else if (sn.includes('fireman')) {
        if (unitAppliesBurn(unit)) {
          accessorySubDot += 0.15;
        } else {
          setBonusActive = `${top.setName} (Inactivo: unidad sin Burn)`;
        }
      } else if (sn.includes('ken')) {
        if (unitAppliesBleed(unit)) {
          accessoryDmgBonus += 0.1;
        } else {
          setBonusActive = `${top.setName} (Inactivo: unidad sin Bleed)`;
        }
      } else if (sn.includes('crimson')) {
        if (unit.roleTags.includes('Summoner')) {
          accessoryDmgBonus += 0.3; // hasta +30% al invocar Summons
        } else {
          setBonusActive = `${top.setName} (Inactivo: unidad sin Summons)`;
        }
      } else if (sn.includes('sorcerer')) {
        if (unitHasActiveCcAbility(unit)) {
          accessoryDmgBonus += 0.2; // +20% tras habilidad con CC
        } else {
          setBonusActive = `${top.setName} (Inactivo: sin habilidad activa de CC)`;
        }
      } else if (sn.includes('jason')) {
        if (unit.factions.includes('Ghoul')) {
          accessoryMainCritDmg += 0.2;
        } else {
          setBonusActive = `${top.setName} (Inactivo: requiere facción Ghoul)`;
        }
      }
    }
  }

  // Adam Smasher ("Crusher") cannot receive ally buffs (still gets self/trait/star buffs)
  const immuneToAllyBuffs = /unable to be affected by any ally buffs/i.test(unit.rawDesc);
  const streetkidMult = hasStreetkidSet && !immuneToAllyBuffs ? 1.1 : 1.0;

  const passiveNotes: string[] = [];
  if (hasStreetkidSet && immuneToAllyBuffs) {
    setBonusActive = 'Streetkid Set (Sin efecto: Adam Smasher es inmune a buffs aliados)';
  }

  const rawAllyDmg =
    !immuneToAllyBuffs && teamBonuses
      ? teamBonuses.dmgBonusPct + (unit.damageType === 'MAGICAL' ? teamBonuses.magicalBonusPct : 0)
      : 0;
  const effectiveAllyDmg = rawAllyDmg * streetkidMult;
  const effectiveAllySpa =
    !immuneToAllyBuffs && teamBonuses ? Math.min(0.85, teamBonuses.spaReductionPct * streetkidMult) : 0;
  const effectiveAllyAtkSpeed =
    !immuneToAllyBuffs && teamBonuses ? (teamBonuses.attackSpeedBonus || 0) * streetkidMult : 0;
  const effectiveAllyCrit =
    !immuneToAllyBuffs && teamBonuses ? teamBonuses.critChanceBonus * streetkidMult : 0;
  const effectiveAllyCritDmg =
    !immuneToAllyBuffs && teamBonuses ? teamBonuses.critDmgBonus * streetkidMult : 0;

  // Innate unconditional passives, active transformations, and self synergies/bonds
  let innateDmgBonus = teamBonuses?.selfDmgBonusPct || 0;
  let innateCritChance = teamBonuses?.selfCritChanceBonus || 0;
  let innateCritDmg = teamBonuses?.selfCritDmgBonus || 0;
  let innateBossDmg = teamBonuses?.selfBossDmgBonus || 0;
  const selfSpaRed = teamBonuses?.selfSpaReductionPct || 0;
  const selfAtkSpeed = teamBonuses?.selfAttackSpeedBonus || 0;

  if (teamBonuses?.slotNotes?.length) {
    passiveNotes.push(...teamBonuses.slotNotes);
  }

  if (unit.displayName === 'Adam Smasher') {
    innateDmgBonus += 0.25;
    innateCritDmg += 0.5;
    passiveNotes.push('Pasiva innata: +25% DMG, +50% Crit DMG · Inmune a buffs aliados');
    if (hasStreetkidSet || teamBonuses?.ignoredAllyBuffs) {
      capAlerts.push({
        code: 'smasher_buff_immune',
        es: 'Inmune a buffs aliados: Adam Smasher ignora auras de equipo y el efecto de Streetkid Set.',
        en: 'Ally-buff immune: Adam Smasher ignores team auras and Streetkid Set bonus.',
      });
    }
  }

  if (isSaitamaSerious) {
    // Regla oficial de Saitama (Serious): 50% Crit Chance innato que NO puede subirse más (tope duro 50%, o 0% con Berserker Set).
    innateCritChance += Math.max(0, 0.5 - unit.critChance);
    passiveNotes.push('Pasiva oficial: 50% Crit innato (TOPE DURO 50% — no puede subirse más)');
  }

  if (activeTransform) {
    const tParts: string[] = [];
    if (activeTransform.dmgBonusPct) {
      innateDmgBonus += activeTransform.dmgBonusPct;
      tParts.push(`+${Math.round(activeTransform.dmgBonusPct * 100)}% DMG`);
    }
    if (activeTransform.critChanceBonus) {
      innateCritChance += activeTransform.critChanceBonus;
      tParts.push(`+${Math.round(activeTransform.critChanceBonus * 100)}% Crit`);
    }
    if (activeTransform.critDmgBonus) {
      innateCritDmg += activeTransform.critDmgBonus;
      tParts.push(`+${Math.round(activeTransform.critDmgBonus * 100)}% Crit DMG`);
    }
    if (activeTransform.bossDmgBonus) {
      innateBossDmg += activeTransform.bossDmgBonus;
      tParts.push(`+${Math.round(activeTransform.bossDmgBonus * 100)}% Boss DMG`);
    }
    if (tParts.length > 0) {
      passiveNotes.push(`${activeTransform.name}: ${tParts.join(', ')}`);
    }
  }

  if (unit.displayName === 'David (Ts)') {
    passiveNotes.push('Immunoblockers ignora Ability CDR · Edgerunner tope +100% Crit DMG');
    if (traitAbilityCd > 0 || accessorySubAbilityCd > 0 || mutation.abilityCdBonus > 0) {
      capAlerts.push({
        code: 'david_cdr_ignore',
        es: 'Immunoblockers ignora Ability CDR: el CDR de habilidad equipado no reduce su enfriamiento.',
        en: 'Immunoblockers ignores Ability CDR: equipped Ability CDR does not reduce its cooldown.',
      });
    }
  }

  if (unit.displayName === 'Joker (Phantom)') {
    passiveNotes.push('Nightveil (invocación permanente): copia 50% DMG y CD, NO puede hacer Crítico · The Fool tope +50% DMG');
  }

  if (unit.displayName === 'Dante') {
    passiveNotes.push('Style Points tope 100 (SSS = +35% DMG; bajas por DoT no suman) · Jackpot! tope +10%');
  }

  if (unit.displayName === 'Cha Hae-In') {
    passiveNotes.push('Sword of Light: tope 30s de duración (+50% Crit DMG a Bosses, +30% ATK Speed)');
  }

  if (unit.displayName === '2B') {
    passiveNotes.push('CDR no afecta el enfriamiento de los Pods · Self Destruct stunea 2s a los 2 aliados adyacentes');
    if (accessorySubAbilityCd > 0) {
      capAlerts.push({
        code: '2b_pod_cdr',
        es: '2B: el Ability CDR NO reduce el enfriamiento interno de cada Pod (solo el cambio de modo).',
        en: '2B: Ability CDR does NOT reduce individual Pod cooldowns (only mode switching).',
      });
    }
  }

  if (unit.displayName === 'Rengoku') {
    passiveNotes.push('Ninth Form: auto-stun de 999s (indispelable) · Ablaze tope 3 cargas');
  }

  if (unit.displayName === 'Zenitsu') {
    passiveNotes.push('Ataque condicional: no ataca hasta que un enemigo entra a 100 studs de la base (duerme 7s / 3s)');
  }

  // Scenario & Elemental Modifiers
  const scenarioNotes: string[] = [];
  const { mult: elementalMult, label: elementalNote } = getElementalRelation(
    unit.element,
    scenarioConfig.enemyElement,
    scenario,
  );
  if (elementalNote) scenarioNotes.push(elementalNote);

  let scenarioDmgTypeMult = 1.0;
  if (unit.damageType === 'MAGICAL' && scenario.magicalDmgMult !== 1.0) {
    scenarioDmgTypeMult = scenario.magicalDmgMult;
    scenarioNotes.push(`Gimmick Zona: ${Math.round((scenarioDmgTypeMult - 1) * 100)}% DMG Mágico`);
  }
  if (unit.damageType === 'PHYSICAL' && scenario.physicalDmgMult !== 1.0) {
    scenarioDmgTypeMult = scenario.physicalDmgMult;
    scenarioNotes.push(`Gimmick Zona: ${Math.round((scenarioDmgTypeMult - 1) * 100)}% DMG Físico`);
  }
  if (scenario.critChanceDelta !== 0) {
    scenarioNotes.push(`Gimmick Zona: ${Math.round(scenario.critChanceDelta * 100)}% Crit Chance`);
  }
  if (scenario.basicAttackMissRate > 0) {
    scenarioNotes.push(`World Raid Crusher: ${Math.round(scenario.basicAttackMissRate * 100)}% fallo en básicos`);
  }

  // 1. DAÑO FINAL (Multiplicativo):
  // Daño Base × Estrellas × Rasgo × Mutación × Accesorios × (1 + Mejora_Unidad [0-5%] + Buffs_Aliados) × (1 + Pasivas_Propias) × Elemento × Zona
  const unitUpgradeDmg = Math.min(0.05, Math.max(0, slot.unitUpgradeDmgPct ?? 0.05));
  const accessoryDmgMult = 1 + accessoryDmgBonus;
  const innateDmgMult = 1 + innateDmgBonus;

  const finalDmg =
    baseDmg *
    starMult *
    traitDmgMult *
    mutation.dmgMult *
    accessoryDmgMult *
    (1 + unitUpgradeDmg + effectiveAllyDmg) *
    innateDmgMult *
    elementalMult *
    scenarioDmgTypeMult;

  // 2. SPA FINAL (Multiplicativo):
  // SPA Base × (1 - Reducción_SPA_Rasgos) × (1 - MainStat_CDR_Acc) × (1 - Reducción_SPA_Equipo/Sinergia) / (Mult_Vel_Mutación × (1 + Buff_ATK_Speed))
  const traitSpaFactor = (1 - t1SpaRed) * (1 - t2SpaRed);
  const accSpaFactor = Math.max(0.2, 1 - accessoryMainCdr);
  const teamSpaFactor = Math.max(0.15, (1 - effectiveAllySpa) * (1 - selfSpaRed));
  const totalAtkSpeedDivisor =
    Math.max(0.1, mutation.attackSpeedMult) * (1 + effectiveAllyAtkSpeed + selfAtkSpeed);
  const finalSpa = Math.max(
    0.05,
    (baseSpa * traitSpaFactor * accSpaFactor * teamSpaFactor) / totalAtkSpeedDivisor,
  );

  // 3. CRIT CHANCE (Aditivo + respetando topes oficiales por unidad):
  // Saitama (Serious): tope duro 50% (0% con Berserker Set)
  // Guts (Berserk) / Berserker Set: bloqueado en 0%
  // Resto de unidades: rango natural 0% a 100%
  const unitUpgradeCrit = Math.min(0.15, Math.max(0, slot.unitUpgradeCritPct ?? 0.15));
  const rawCritChance =
    unit.critChance +
    innateCritChance +
    unitUpgradeCrit +
    traitCritChance +
    mutation.critChanceBonus +
    accessorySubCritChance +
    effectiveAllyCrit +
    scenario.critChanceDelta;

  const critCap = lockZeroCrit ? 0 : isSaitamaSerious ? 0.5 : 1.0;
  const finalCritChance = Math.min(critCap, Math.max(0, rawCritChance));

  if (lockZeroCrit) {
    if (
      traitCritChance > 0 ||
      mutation.critChanceBonus > 0 ||
      accessorySubCritChance > 0 ||
      mutation.critDmgMult > 1 ||
      traitCritDmg > 0 ||
      accessoryMainCritDmg > 0
    ) {
      capAlerts.push({
        code: 'zero_crit_waste',
        es: `Crítico bloqueado en 0% (${isGutsBerserk ? 'Guts Berserk' : 'Berserker Set'}): los bonos de Crit Chance / Crit DMG equipados se desperdician.`,
        en: `Crit locked at 0% (${isGutsBerserk ? 'Guts Berserk' : 'Berserker Set'}): equipped Crit Chance / Crit DMG bonuses are wasted.`,
      });
    }
  } else if (isSaitamaSerious && rawCritChance > 0.505) {
    const wastedPct = Math.round((rawCritChance - 0.5) * 100);
    capAlerts.push({
      code: 'saitama_crit_cap',
      es: `Tope duro de Saitama (Serious) alcanzado (50% máx.): +${wastedPct}% de Crit Chance excedente no surte efecto. Prioriza Serafín / Psíquico / Despertado / Crit DMG.`,
      en: `Saitama (Serious) hard cap reached (50% max): +${wastedPct}% excess Crit Chance is wasted. Prioritize Seraphim / Psychic / Awakened / Crit DMG.`,
    });
  } else if (!isSaitamaSerious && rawCritChance > 1.005) {
    const wastedPct = Math.round((rawCritChance - 1.0) * 100);
    capAlerts.push({
      code: 'crit_overcap',
      es: `Tope de Crit Chance (100%): +${wastedPct}% Crit excedente (${Math.round(rawCritChance * 100)}% bruto).`,
      en: `Crit Chance cap (100%): +${wastedPct}% excess Crit (${Math.round(rawCritChance * 100)}% raw).`,
    });
  }

  // 4. CRIT MULTIPLIER (Aditivo + Multiplicador final de Mutación):
  // (1 + 0.25 [base] + Pasivas/Sinergias + Rasgos + MainStat_CritDMG_Acc + Buffs) × Mult_Crítico_Mutación (Genio x1.25 / Flor x1.15)
  const additiveCritTotal =
    1 +
    unit.critDmg +
    innateCritDmg +
    traitCritDmg +
    accessoryMainCritDmg +
    effectiveAllyCritDmg;
  const critMultiplier = Math.max(1, additiveCritTotal * mutation.critDmgMult);

  // 5. DPS & BOSS DAMAGE (aplicado DESPUÉS de calcular críticos; 0 DPS directo para unidades que no atacan)
  const hitAccuracy = 1 - scenario.basicAttackMissRate;
  const rawDps = isNonAttacking ? 0 : finalSpa > 0 ? (finalDmg / finalSpa) * hitAccuracy : 0;
  const expectedCritFactor = 1 + finalCritChance * (critMultiplier - 1);
  const effectiveCritDps = isNonAttacking ? 0 : rawDps * expectedCritFactor;
  const bossDmgBonus = traitBossDmg + accessoryBossBonus + innateBossDmg;
  const bossDps = isNonAttacking ? 0 : effectiveCritDps * (1 + bossDmgBonus);

  if (unit.displayName === 'Griffith') {
    passiveNotes.push('No ataca en forma base (0 DPS directo) · Aplica Brand of Sacrifice (+15% DMG recibido)');
    capAlerts.push({
      code: 'non_attacking_griffith',
      es: 'Griffith base NO ataca (0 DPS directo): evoluciona a Griffith (Light) o Griffith (Femto).',
      en: 'Base Griffith CANNOT attack (0 direct DPS): evolve to Griffith (Light) or Griffith (Femto).',
    });
  } else if (unit.displayName === 'Sae') {
    const extraPasses = Math.floor(finalCritChance / 0.5);
    const flowAtkSpdPct = Math.floor(finalCritChance / 0.25) * 10;
    passiveNotes.push(
      `Soporte pasador (0 DPS directo) · Flow State: +${extraPasses} pase(s) extra y +${flowAtkSpdPct}% ATK Speed propio`,
    );
    capAlerts.push({
      code: 'non_attacking_sae',
      es: `Sae no ataca enemigos (0 DPS directo): aporta World-Class Assist (+${extraPasses} pase extra con ${Math.round(finalCritChance * 100)}% Crit).`,
      en: `Sae does not attack enemies (0 direct DPS): provides World-Class Assist (+${extraPasses} extra pass at ${Math.round(finalCritChance * 100)}% Crit).`,
    });
  }

  // 6. ABILITY COOLDOWN REDUCTION:
  // min(50%, Rasgo_CD + SubStat_AbilityCD) + Mutación_CD (Reconocido 15% / Astral 10%) → tope total 65%
  const rawBaseAbilityCdr = traitAbilityCd + accessorySubAbilityCd;
  const cappedBaseAbilityCd = Math.min(0.5, rawBaseAbilityCdr);
  const abilityCdr = Math.min(0.65, cappedBaseAbilityCd + mutation.abilityCdBonus);

  if (rawBaseAbilityCdr > 0.505) {
    capAlerts.push({
      code: 'abcd_precap',
      es: `Tope de Ability CDR (50% base): Rasgos + SubStats suman ${Math.round(rawBaseAbilityCdr * 100)}% (solo Reconocido/Astral rompen el 50% hasta 65%).`,
      en: `Ability CDR cap (50% base): Traits + SubStats total ${Math.round(rawBaseAbilityCdr * 100)}% (only Honored/Astral exceed 50% up to 65%).`,
    });
  }

  const dotBonusPct = Math.round(accessorySubDot * 100);

  return {
    slotId: slot.id,
    unit,
    finalDmg,
    finalSpa,
    rawCritChance,
    finalCritChance,
    critCap,
    critMultiplier,
    abilityCdr,
    rawBaseAbilityCdr,
    bossDmgBonus,
    rawDps,
    effectiveCritDps,
    bossDps,
    nonAttacking: isNonAttacking,
    dotBonusPct,
    starMult,
    mutationDmgMult: mutation.dmgMult,
    accessoryDmgMult,
    elementalMult,
    elementalNote,
    scenarioNotes,
    passiveNotes,
    capAlerts,
    setBonusActive,
    exclusiveActive,
    threeStarUnlocked: slot.starLevel >= 3 && Boolean(unit.threeStarPassive),
  };
}

const KNOWN_BOND_PAIRS: { a: string; b: string; label: string; effect: string }[] = [
  {
    a: 'Rimiru',
    b: 'Diablo',
    label: 'Rimuru + Diablo',
    effect:
      'Empowered Torrential Domination (+35% Vuln, +20% Crit Slime) & Empowered Temptation World (+125% DMG, +5% Mag DMG perm).',
  },
  {
    a: 'Naruto (Six Path)',
    b: 'Sasuke (Susanoo)',
    label: 'Naruto (Six Path) + Sasuke (Susanoo)',
    effect: '+10% DMG para ambos (aplicado en calculadora).',
  },
  {
    a: 'Frieren',
    b: 'Himmel',
    label: 'Frieren + Himmel',
    effect:
      'Frieren lanza Zoltraak (400% DMG) al usar Hero Strike; Himmel lanza Hero Strike gratis cada 10 bajas de Frieren.',
  },
  {
    a: 'Levi',
    b: 'Mikasa',
    label: 'Levi + Mikasa',
    effect: 'Levi gana +50% Boss DMG (aplicado en calculadora); Mikasa acumula hasta +50% ATK Speed.',
  },
  {
    a: 'Rin',
    b: 'Sae',
    label: 'Rin + Sae',
    effect: 'Rin gana +1% DMG permanente por Assist (cap 15%) y +40% DMG + Pierce + 30% Slow en pases de Sae.',
  },
  {
    a: 'Shidou Ryusei',
    b: 'Sae',
    label: 'Shidou + Sae',
    effect: 'Shidou gana +30% Crit Chance (aplicado en calculadora) y aplica +30% Broken al hacer Crit; pase único de Sae (+70,000% DMG / +125,000% Boss DMG).',
  },
  {
    a: 'Eren',
    b: 'Zeke',
    label: 'Eren + Zeke',
    effect: 'Los enemigos golpeados por Zeke reciben +25% DMG permanente de los summons de Eren + Follow-Up instantáneo.',
  },
  {
    a: 'David (Ts)',
    b: 'Lucy',
    label: 'David (Ts) + Lucy',
    effect: 'Lucy rescata a David de Cyberpsycho una vez por partida restaurando su temporizador a 5 min.',
  },
  {
    a: 'David (Ts)',
    b: 'Adam Smasher',
    label: 'David (Ts) + Adam Smasher',
    effect: 'Al derrotar un Boss, ambos activan Sandevistan (+50% Dodge, +Crit/ATK Speed/DOT y 66% Follow-Up en Crusher).',
  },
  {
    a: 'Jin-Woo (Monarch)',
    b: 'Igris',
    label: 'Jin-Woo (Monarch) + Igris',
    effect: 'Aliados Physical ganan +10% DMG contra enemigos Slowed o Broken (+20% si tienen ambos).',
  },
  {
    a: 'Jin-Woo (Monarch)',
    b: 'Beru',
    label: 'Jin-Woo (Monarch) + Beru',
    effect: 'Cada Crit de Beru otorga +0.015% DMG acumulable (hasta +83.33%).',
  },
  {
    a: 'Jin-Woo (Monarch)',
    b: 'Tusk',
    label: 'Jin-Woo (Monarch) + Tusk',
    effect: 'Las sombras de Jin-Woo ganan +25% HP.',
  },
];

export function calculateTeamDps(
  slots: TeamSlotConfig[],
  db: NormalizedDatabase,
  calibration: CalibrationConfig,
  scenarioConfig: BattleScenarioConfig = DEFAULT_SCENARIO,
): TeamDpsSummary {
  const scenario =
    BATTLE_SCENARIOS.find((s) => s.id === scenarioConfig.scenarioId) || BATTLE_SCENARIOS[0];
  const unitById = new Map(db.units.map((u) => [u.id, u]));
  const activeEntries = slots
    .map((slot, index) => ({ slot, index, unit: unitById.get(slot.unitId) }))
    .filter((x): x is { slot: TeamSlotConfig; index: number; unit: UnitRecord } => Boolean(x.unit));

  const factionUnits = new Map<string, Set<string>>();
  for (const { unit } of activeEntries) {
    for (const f of unit.factions) {
      if (!factionUnits.has(f)) factionUnits.set(f, new Set());
      factionUnits.get(f)!.add(unit.displayName);
    }
  }

  const synergies: ActiveTeamSynergy[] = [];
  for (const [faction, nameSet] of factionUnits.entries()) {
    const names = [...nameSet];
    if (names.length >= 2) {
      const req = 3;
      synergies.push({
        faction,
        count: names.length,
        required: req,
        active: names.length >= req,
        units: names,
        summary:
          names.length >= req
            ? `Sinergia ${faction} ACTIVA (${names.length}/${req} únicas)`
            : `Falta ${req - names.length} unidad única de ${faction} (${names.length}/${req})`,
      });
    }
  }
  synergies.sort((a, b) => Number(b.active) - Number(a.active) || b.count - a.count);

  const hasFactionSynergy = (f: string) =>
    (factionUnits.get(f)?.size || 0) >= 3 ||
    (f === "Adventurer's Party" && (factionUnits.get("Adventurer’s Party")?.size || 0) >= 3);

  const advActive = hasFactionSynergy("Adventurer's Party");
  const egoistActive = hasFactionSynergy('Egoist');
  const egoistCountOnField = activeEntries.filter((e) => e.unit.factions.includes('Egoist')).length;
  const soulReaperActive = hasFactionSynergy('Soul Reaper');
  const quincyActive = hasFactionSynergy('Quincy Blood');
  const team7Active = hasFactionSynergy('Team 7');
  const levelingActive = hasFactionSynergy('Leveling');
  const villainActive = hasFactionSynergy('Villain Association');
  const crossoverActive = hasFactionSynergy('Crossover');

  const teamNames = new Set(activeEntries.map((x) => x.unit.displayName));
  const bonds: ActiveTeamBond[] = KNOWN_BOND_PAIRS.filter(
    (bp) => teamNames.has(bp.a) && teamNames.has(bp.b),
  ).map((bp) => ({ pair: bp.label, effect: bp.effect }));

  // Build global aura notes & summary metrics
  let teamDmgBonusPct = 0;
  let teamSpaReductionPct = 0;
  let teamAtkSpeedBonusPct = 0;
  let teamCritChanceBonus = 0;
  let teamCritDmgBonus = 0;
  const teamBuffNotes: string[] = [];

  // Track unique aura sources by unit.id (prevents stacking duplicate copies of the same unit)
  const seenAuraIds = new Set<string>();
  const mikuEntry = activeEntries.find((e) => e.unit.displayName === 'Hatsune Miku');
  const tetoEntry = activeEntries.find((e) => e.unit.displayName === 'Kasane Teto');
  const meguminEntry = activeEntries.find((e) => e.unit.displayName === 'Megumin');
  const aquaEntry = activeEntries.find((e) => e.unit.displayName === 'Aqua');
  const kazumaEntry = activeEntries.find((e) => e.unit.displayName === 'Kazuma');
  const nessEntry = activeEntries.find((e) => e.unit.displayName === 'Ness');
  const jokerPhantomEntries = activeEntries.filter((e) => e.unit.displayName === 'Joker (Phantom)');
  const griffithLightEntries = activeEntries.filter((e) => e.unit.displayName === 'Griffith (Light)');
  const danteEntry = activeEntries.find((e) => e.unit.displayName === 'Dante');
  const uryuEntry = activeEntries.find((e) => e.unit.displayName === 'Uryu');
  const sakuraEntry = activeEntries.find((e) => e.unit.displayName === 'Sakura');

  const mikuDmgBonus = mikuEntry
    ? 0.1 + Math.max(0, Math.min(mikuEntry.slot.starLevel, 10)) * 0.02
    : 0;
  if (mikuEntry) {
    seenAuraIds.add(mikuEntry.unit.id);
    teamDmgBonusPct += mikuDmgBonus;
    teamBuffNotes.push(
      `Hatsune Miku (${getStarLabel(mikuEntry.slot.starLevel)}): +${Math.round(mikuDmgBonus * 100)}% ATK a aliados`,
    );
  }
  if (tetoEntry) {
    seenAuraIds.add(tetoEntry.unit.id);
    teamDmgBonusPct += 0.15;
    teamAtkSpeedBonusPct += 0.1;
    teamBuffNotes.push('Kasane Teto: +15% ATK y +10% ATK Speed a aliados');
  }
  const meguminBonus = meguminEntry ? (advActive ? 0.2 : 0.1) : 0;
  if (meguminEntry) {
    seenAuraIds.add(meguminEntry.unit.id);
    teamBuffNotes.push(
      `Megumin: +${Math.round(meguminBonus * 100)}% DMG a unidades Magical${advActive ? " (Sinergia Adventurer's Party)" : ''}`,
    );
  }
  const aquaBonus = aquaEntry ? (advActive ? 0.1 : 0.05) : 0;
  if (aquaEntry) {
    seenAuraIds.add(aquaEntry.unit.id);
    teamSpaReductionPct += aquaBonus;
    teamBuffNotes.push(
      `Aqua: -${Math.round(aquaBonus * 100)}% SPA al equipo${advActive ? " (Sinergia Adventurer's Party)" : ''}`,
    );
  }
  const kazumaBonus = kazumaEntry ? (advActive ? 0.1 : 0.05) : 0;
  if (kazumaEntry) {
    seenAuraIds.add(kazumaEntry.unit.id);
    teamCritChanceBonus += kazumaBonus;
    teamBuffNotes.push(
      `Kazuma: +${Math.round(kazumaBonus * 100)}% Crit Chance al equipo${advActive ? " (Sinergia Adventurer's Party)" : ''}`,
    );
  }
  if (nessEntry) {
    seenAuraIds.add(nessEntry.unit.id);
    teamCritChanceBonus += 0.15;
    teamBuffNotes.push('Ness (max stacks): +15% Crit Chance al equipo');
  }
  if (jokerPhantomEntries.length > 0) {
    teamDmgBonusPct += 0.05;
    teamCritDmgBonus += 0.15;
    teamBuffNotes.push(
      `Joker (Phantom): +5% DMG y hasta +15% Crit DMG a aliados${crossoverActive ? ' · Sinergia: +5% ATK Speed y +5% Crit a adyacentes' : ''}`,
    );
  }
  if (griffithLightEntries.length > 0) {
    teamBuffNotes.push('Griffith (Light): +35% Crit DMG y +5% Crit Chance a los aliados adyacentes (slots vecinos)');
  }
  if (danteEntry && crossoverActive) {
    teamDmgBonusPct += 0.1;
    teamBuffNotes.push('Dante (Sinergia Crossover Jackpot!, max stacks): hasta +10% DMG a aliados');
  }
  if (egoistActive) {
    teamBuffNotes.push(
      `Sinergia Egoist (3+): +25% DMG promedio (+10% a +50%) solo a unidades Egoist · Rin +${egoistCountOnField * 5}% DMG y +${egoistCountOnField * 10}% Crit DMG`,
    );
  }
  if (uryuEntry && quincyActive) {
    teamBuffNotes.push('Uryu (Sinergia Quincy Blood): +10% ATK Speed a aliados Quincy Blood (+5% a sí mismo)');
  }
  if (sakuraEntry && team7Active) {
    teamBuffNotes.push('Sakura (Sinergia Team 7): +25% Crit DMG a todas las unidades Team 7');
  }

  // Evaluate each slot with exact per-slot ally, adjacency, synergy, and bond bonuses
  const results: SlotDpsResult[] = [];
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    const unit = unitById.get(s.unitId);
    if (!unit) continue;

    const leftNeighbor = i > 0 ? unitById.get(slots[i - 1].unitId) : undefined;
    const rightNeighbor = i < slots.length - 1 ? unitById.get(slots[i + 1].unitId) : undefined;
    const isAdjacentTo = (name: string) =>
      leftNeighbor?.displayName === name || rightNeighbor?.displayName === name;

    // 1) Ally-sourced buffs (excluding self for ally-only passives like Miku/Teto/Griffith Light)
    const unitImmuneToAllyBuffs = /unable to be affected by any ally buffs/i.test(unit.rawDesc);
    let slotAllyDmg = 0;
    let slotAllySpaRed = 0;
    let slotAllyAtkSpd = 0;
    let slotAllyCrit = 0;
    let slotAllyCritDmg = 0;
    const slotNotes: string[] = [];

    if (!unitImmuneToAllyBuffs) {
      if (mikuEntry && unit.displayName !== 'Hatsune Miku') {
        slotAllyDmg += mikuDmgBonus;
      }
      if (tetoEntry && unit.displayName !== 'Kasane Teto') {
        slotAllyDmg += 0.15;
        slotAllyAtkSpd += 0.1;
      }
      if (aquaEntry) {
        slotAllySpaRed += aquaBonus;
      }
      if (kazumaEntry) {
        slotAllyCrit += kazumaBonus;
      }
      if (nessEntry) {
        slotAllyCrit += 0.15;
      }
      if (jokerPhantomEntries.length > 0 && unit.displayName !== 'Joker (Phantom)') {
        slotAllyDmg += 0.05;
        slotAllyCritDmg += 0.15;
      }
      if (danteEntry && crossoverActive && unit.displayName !== 'Dante') {
        slotAllyDmg += 0.1;
      }
      if (isAdjacentTo('Griffith (Light)') && unit.displayName !== 'Griffith (Light)') {
        slotAllyCrit += 0.05;
        slotAllyCritDmg += 0.35;
        slotNotes.push('Adyacente a Griffith (Light): +5% Crit, +35% Crit DMG');
      }
      if (crossoverActive && isAdjacentTo('Joker (Phantom)') && unit.displayName !== 'Joker (Phantom)') {
        slotAllyAtkSpd += 0.05;
        slotAllyCrit += 0.05;
        slotNotes.push('Adyacente a Joker (Phantom): +5% ATK Speed, +5% Crit');
      }
      if (uryuEntry && quincyActive && unit.factions.includes('Quincy Blood') && unit.displayName !== 'Uryu') {
        slotAllyAtkSpd += 0.1;
        slotNotes.push('Sinergia Quincy Blood (Uryu): +10% ATK Speed');
      }
      if (sakuraEntry && team7Active && unit.factions.includes('Team 7') && unit.displayName !== 'Sakura') {
        slotAllyCritDmg += 0.25;
        slotNotes.push('Sinergia Team 7 (Sakura): +25% Crit DMG');
      }
    }

    // 2) Self synergies, bonds, and adjacency passives
    let selfDmg = 0;
    let selfSpaRed = 0;
    let selfAtkSpd = 0;
    let selfCrit = 0;
    let selfCritDmg = 0;
    let selfBossDmg = 0;

    // Egoist synergy applies ONLY to Egoist units
    if (egoistActive && unit.factions.includes('Egoist')) {
      if (unit.displayName === 'Rin') {
        selfDmg += 0.05 * egoistCountOnField;
        selfCritDmg += 0.1 * egoistCountOnField;
        slotNotes.push(
          `Sinergia Egoist (${egoistCountOnField} en campo): +${egoistCountOnField * 5}% DMG, +${egoistCountOnField * 10}% Crit DMG`,
        );
      } else if (unit.displayName !== 'Sae') {
        selfDmg += 0.25;
        slotNotes.push('Sinergia Egoist: +25% DMG promedio (+10% a +50%)');
      }
    }

    // Rin Destroyer Mode passive (Egoist allies on both sides)
    if (
      unit.displayName === 'Rin' &&
      leftNeighbor?.factions.includes('Egoist') &&
      rightNeighbor?.factions.includes('Egoist')
    ) {
      selfDmg += 0.2;
      selfCritDmg += 0.1;
      slotNotes.push('Destroyer Mode (2 Egoist adyacentes): +20% DMG, +10% Crit DMG');
    }

    // Cid ("Atomic") Passive 1 (both adjacent allies are Magical)
    if (
      unit.displayName === 'Cid' &&
      leftNeighbor?.damageType === 'MAGICAL' &&
      rightNeighbor?.damageType === 'MAGICAL'
    ) {
      selfDmg += 0.15;
      slotNotes.push('Pasiva Atomic (2 Magical adyacentes): +15% DMG');
    }

    // Soul Reaper synergy — Ichigo (Bloodchains)
    if (soulReaperActive && unit.displayName === 'Ichigo (Bloodchains)') {
      selfDmg += 0.25;
      selfSpaRed += 0.1;
      slotNotes.push('Sinergia Soul Reaper: +25% DMG, -10% SPA');
    }

    // Quincy Blood synergy — Uryu self
    if (quincyActive && unit.displayName === 'Uryu') {
      selfAtkSpd += 0.05;
      slotNotes.push('Sinergia Quincy Blood: +5% ATK Speed');
    }

    // Team 7 synergies
    if (team7Active) {
      if (unit.displayName === 'Kakashi') {
        selfSpaRed += 0.2;
        slotNotes.push('Sinergia Team 7: -20% SPA');
      } else if (unit.displayName === 'Naruto') {
        selfAtkSpd += 0.05;
        slotNotes.push('Sinergia Team 7: +5% ATK Speed');
      } else if (unit.displayName === 'Sasuke (Susanoo)') {
        selfCrit += 0.1;
        slotNotes.push('Sinergia Team 7: +10% Crit Chance');
      } else if (unit.displayName === 'Sakura') {
        selfDmg += 0.025;
        selfAtkSpd += 0.025;
        selfCritDmg += 0.25;
        slotNotes.push('Sinergia Team 7: +2.5% DMG, +2.5% ATK Speed, +25% Crit DMG');
      }
    }

    // Leveling synergy — Esil
    if (levelingActive && unit.displayName === 'Esil') {
      selfSpaRed += 0.15;
      slotNotes.push('Sinergia Leveling: -15% SPA');
    }

    // Villain Association synergy — Sonic
    if (villainActive && unit.displayName === 'Sonic') {
      selfCrit += 0.2;
      slotNotes.push('Sinergia Villain Association: +20% Crit Chance');
    }

    // Deterministic Bonds
    if (
      (unit.displayName === 'Naruto (Six Path)' && teamNames.has('Sasuke (Susanoo)')) ||
      (unit.displayName === 'Sasuke (Susanoo)' && teamNames.has('Naruto (Six Path)'))
    ) {
      selfDmg += 0.1;
      slotNotes.push('Bond Naruto + Sasuke: +10% DMG');
    }
    if (unit.displayName === 'Levi' && teamNames.has('Mikasa')) {
      selfBossDmg += 0.5;
      slotNotes.push('Bond Levi + Mikasa: +50% Boss DMG');
    }
    if (unit.displayName === 'Shidou Ryusei' && teamNames.has('Sae')) {
      selfCrit += 0.3;
      slotNotes.push('Bond Shidou + Sae: +30% Crit Chance');
    }

    const hasTeamBuffers =
      Boolean(mikuEntry || tetoEntry || aquaEntry || kazumaEntry || nessEntry || jokerPhantomEntries.length > 0) ||
      Boolean(danteEntry && crossoverActive) ||
      Boolean(griffithLightEntries.length > 0 && isAdjacentTo('Griffith (Light)'));

    const res = calculateSlotDps(
      s,
      db,
      calibration,
      {
        dmgBonusPct: slotAllyDmg,
        magicalBonusPct: meguminBonus,
        spaReductionPct: slotAllySpaRed,
        attackSpeedBonus: slotAllyAtkSpd,
        critChanceBonus: slotAllyCrit,
        critDmgBonus: slotAllyCritDmg,
        ignoredAllyBuffs: unitImmuneToAllyBuffs && hasTeamBuffers,
        selfDmgBonusPct: selfDmg,
        selfSpaReductionPct: selfSpaRed,
        selfAttackSpeedBonus: selfAtkSpd,
        selfCritChanceBonus: selfCrit,
        selfCritDmgBonus: selfCritDmg,
        selfBossDmgBonus: selfBossDmg,
        slotNotes,
      },
      scenarioConfig,
    );
    if (res) results.push(res);
  }

  return {
    slots: results,
    totalRawDps: results.reduce((acc, r) => acc + r.rawDps, 0),
    totalEffectiveDps: results.reduce((acc, r) => acc + r.effectiveCritDps, 0),
    totalBossDps: results.reduce((acc, r) => acc + r.bossDps, 0),
    teamBuffNotes,
    teamDmgBonusPct,
    teamSpaReductionPct,
    teamAtkSpeedBonusPct,
    teamCritChanceBonus,
    teamCritDmgBonus,
    synergies,
    bonds,
    scenario,
  };
}
