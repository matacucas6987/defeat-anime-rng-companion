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

export interface SlotDpsResult {
  slotId: string;
  unit: UnitRecord;
  finalDmg: number;
  finalSpa: number;
  finalCritChance: number;
  critMultiplier: number; // e.g. 2.50x on crit hit
  abilityCdr: number; // 0 to 0.65 (65% max)
  bossDmgBonus: number; // e.g. 0.45 (+45%)
  rawDps: number;
  effectiveCritDps: number;
  bossDps: number;
  dotBonusPct: number;
  starMult: number;
  mutationDmgMult: number;
  accessoryDmgMult: number;
  elementalMult: number;
  elementalNote?: string;
  scenarioNotes: string[];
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
  teamCritChanceBonus: number;
  teamCritDmgBonus: number;
  synergies: ActiveTeamSynergy[];
  bonds: ActiveTeamBond[];
  scenario: ScenarioDefinition;
}

export function calculateSlotDps(
  slot: TeamSlotConfig,
  db: NormalizedDatabase,
  calibration: CalibrationConfig,
  teamBonuses?: {
    dmgBonusPct: number;
    magicalBonusPct: number;
    spaReductionPct: number;
    critChanceBonus: number;
    critDmgBonus: number;
  },
  scenarioConfig: BattleScenarioConfig = DEFAULT_SCENARIO,
): SlotDpsResult | null {
  const unit = db.units.find((u) => u.id === slot.unitId);
  if (!unit) return null;

  const scenario =
    BATTLE_SCENARIOS.find((s) => s.id === scenarioConfig.scenarioId) || BATTLE_SCENARIOS[0];

  const baseDmg = slot.useTransformation && unit.transformation ? unit.transformation.dmg : unit.dmg;
  const baseSpa = slot.useTransformation && unit.transformation ? unit.transformation.spa : unit.spa;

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
  let lockZeroCrit = unit.critChance === 0;

  const accById = new Map<string, AccessoryRecord>(db.accessories.map((a) => [a.id, a]));
  const exclusiveAcc = unit.exclusiveAccessoryId ? accById.get(unit.exclusiveAccessoryId) : undefined;

  if (slot.useExclusiveAccessory && exclusiveAcc) {
    exclusiveActive = `${exclusiveAcc.name} (${exclusiveAcc.setBonus || 'Special'})`;
    if (exclusiveAcc.specialDmgBonusPct) {
      accessoryDmgBonus += exclusiveAcc.specialDmgBonusPct / 100;
    }
  } else {
    const pieceStat = (slot.accessoryStars || 3) * 0.05; // 5% / 10% / 15%
    const top = slot.accessoryTopId ? accById.get(slot.accessoryTopId) : undefined;
    const bot = slot.accessoryBottomId ? accById.get(slot.accessoryBottomId) : undefined;

    const applyPiece = (main: TeamSlotConfig['topMainStat'], sub: TeamSlotConfig['topSubStat']) => {
      if (main === 'dmg') accessoryDmgBonus += pieceStat;
      else if (main === 'critDmg') accessoryMainCritDmg += pieceStat;
      else if (main === 'cdr') accessoryMainCdr += pieceStat;

      if (sub === 'critChance') accessorySubCritChance += pieceStat;
      else if (sub === 'abilityCd') accessorySubAbilityCd += pieceStat;
      else if (sub === 'dotDmg') accessorySubDot += pieceStat;
    };

    if (top) applyPiece(slot.topMainStat || 'dmg', slot.topSubStat || 'critChance');
    if (bot) applyPiece(slot.bottomMainStat || 'critDmg', slot.bottomSubStat || 'critChance');

    if (top && bot && top.setName && top.setName === bot.setName) {
      setBonusActive = `${top.setName}: ${top.setBonus || ''}`;
      const sn = top.setName.toLowerCase();
      if (sn.includes('berserker')) {
        accessoryDmgBonus += 0.3;
        lockZeroCrit = true;
      } else if (sn.includes('streetkid')) {
        hasStreetkidSet = true;
      } else if (sn.includes('union') && unit.damageType === 'PHYSICAL') {
        accessoryDmgBonus += 0.1;
      } else if (sn.includes('emperor') && unit.damageType === 'MAGICAL') {
        accessoryDmgBonus += 0.1;
      } else if (sn.includes('pirate')) {
        accessoryBossBonus += 0.1;
      } else if (sn.includes('fireman')) {
        accessorySubDot += 0.15;
      } else if (sn.includes('ken')) {
        accessoryDmgBonus += 0.1;
      } else if (sn.includes('crimson')) {
        accessoryDmgBonus += 0.3; // up to 30% on summon
      } else if (sn.includes('sorcerer')) {
        accessoryDmgBonus += 0.2; // +20% on CC ability
      } else if (sn.includes('jason') && unit.factions.includes('Ghoul')) {
        accessoryMainCritDmg += 0.2;
      }
    }
  }

  // Adam Smasher ("Crusher") cannot receive ally buffs
  const immuneToAllyBuffs = /unable to be affected by any ally buffs/i.test(unit.rawDesc);
  const streetkidMult = hasStreetkidSet ? 1.1 : 1.0;

  const rawTeamDmg =
    !immuneToAllyBuffs && teamBonuses
      ? teamBonuses.dmgBonusPct + (unit.damageType === 'MAGICAL' ? teamBonuses.magicalBonusPct : 0)
      : 0;
  const effectiveTeamDmg = rawTeamDmg * streetkidMult;
  const effectiveTeamSpa =
    !immuneToAllyBuffs && teamBonuses ? Math.min(0.45, teamBonuses.spaReductionPct * streetkidMult) : 0;
  const effectiveTeamCrit =
    !immuneToAllyBuffs && teamBonuses ? teamBonuses.critChanceBonus * streetkidMult : 0;
  const effectiveTeamCritDmg =
    !immuneToAllyBuffs && teamBonuses ? teamBonuses.critDmgBonus * streetkidMult : 0;

  // Innate passives
  const innateDmgMult = unit.displayName === 'Adam Smasher' ? 1.25 : 1.0;
  const innateCritDmg = unit.displayName === 'Adam Smasher' ? 0.5 : 0;
  const isSaitamaSerious = unit.displayName === 'Saitama (Serious)';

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
  // Daño Base × Estrellas × Rasgo × Mutación × Accesorios × (1 + Mejora_Unidad [0-5%] + Sinergias_y_Buffs)
  const unitUpgradeDmg = Math.min(0.05, Math.max(0, slot.unitUpgradeDmgPct ?? 0.05));
  const accessoryDmgMult = 1 + accessoryDmgBonus;

  const finalDmg =
    baseDmg *
    starMult *
    traitDmgMult *
    mutation.dmgMult *
    accessoryDmgMult *
    (1 + unitUpgradeDmg + effectiveTeamDmg) *
    innateDmgMult *
    elementalMult *
    scenarioDmgTypeMult;

  // 3. SPA FINAL (Multiplicativo):
  // SPA Base × (1 - Reducción_SPA_Rasgo) × (1 - MainStat_Cooldown_Accesorio) / Mult_Velocidad_Mutación
  const traitSpaFactor = (1 - t1SpaRed) * (1 - t2SpaRed);
  const accSpaFactor = Math.max(0.2, 1 - accessoryMainCdr);
  const teamSpaFactor = Math.max(0.3, 1 - effectiveTeamSpa);
  const finalSpa = Math.max(
    0.2,
    (baseSpa * traitSpaFactor * accSpaFactor * teamSpaFactor) / Math.max(0.1, mutation.attackSpeedMult),
  );

  // 4. CRIT CHANCE (Aditivo):
  // 10% (base) + Mejora_Crit (hasta +15%) + Rasgo + Mutación + SubStat_Accesorio (5%-15%) + Buffs + Gimmick
  const unitUpgradeCrit = Math.min(0.15, Math.max(0, slot.unitUpgradeCritPct ?? 0.15));
  const rawCritChance =
    (isSaitamaSerious ? 0.5 : unit.critChance) +
    unitUpgradeCrit +
    traitCritChance +
    mutation.critChanceBonus +
    accessorySubCritChance +
    effectiveTeamCrit +
    scenario.critChanceDelta;

  const finalCritChance = lockZeroCrit
    ? 0
    : Math.min(isSaitamaSerious ? 0.5 : 1, Math.max(0, rawCritChance));

  // 5. CRIT MULTIPLIER (Aditivo + Multiplicador final de Mutación):
  // (1 + 0.25 [base] + Rasgo + MainStat_CritDMG_Accesorio + Buffs) × Mult_Crítico_Mutación (Genio x1.25 / Flor x1.15)
  const additiveCritTotal =
    1 +
    unit.critDmg +
    innateCritDmg +
    traitCritDmg +
    accessoryMainCritDmg +
    effectiveTeamCritDmg;
  const critMultiplier = additiveCritTotal * mutation.critDmgMult;

  // 6. DPS & BOSS DAMAGE (aplicado DESPUÉS de calcular críticos)
  const hitAccuracy = 1 - scenario.basicAttackMissRate;
  const rawDps = finalSpa > 0 ? (finalDmg / finalSpa) * hitAccuracy : 0;
  const expectedCritFactor = 1 + finalCritChance * (critMultiplier - 1);
  const effectiveCritDps = rawDps * expectedCritFactor;
  const bossDmgBonus = traitBossDmg + accessoryBossBonus;
  const bossDps = effectiveCritDps * (1 + bossDmgBonus);

  // 7. ABILITY COOLDOWN REDUCTION:
  // min(50%, Rasgo_CD + SubStat_AbilityCD) + Mutación_CD (Reconocido 15% / Astral 10%) → tope total 65%
  const cappedBaseAbilityCd = Math.min(0.5, traitAbilityCd + accessorySubAbilityCd);
  const abilityCdr = Math.min(0.65, cappedBaseAbilityCd + mutation.abilityCdBonus);

  const dotBonusPct = Math.round(accessorySubDot * 100);

  return {
    slotId: slot.id,
    unit,
    finalDmg,
    finalSpa,
    finalCritChance,
    critMultiplier,
    abilityCdr,
    bossDmgBonus,
    rawDps,
    effectiveCritDps,
    bossDps,
    dotBonusPct,
    starMult,
    mutationDmgMult: mutation.dmgMult,
    accessoryDmgMult,
    elementalMult,
    elementalNote,
    scenarioNotes,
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
    effect: '+10% DMG para ambos.',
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
    effect: 'Levi gana +50% Boss DMG; Mikasa acumula hasta +50% ATK Speed.',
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
    effect: 'Pase único de Sae: +70,000% DMG, +125,000% Boss DMG y +10% Crit; Shidou aplica +30% Broken al hacer Crit.',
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
  const activeUnits = slots
    .map((s) => ({ slot: s, unit: unitById.get(s.unitId) }))
    .filter((x): x is { slot: TeamSlotConfig; unit: UnitRecord } => Boolean(x.unit));

  const factionUnits = new Map<string, Set<string>>();
  for (const { unit } of activeUnits) {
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

  let teamDmgBonusPct = 0;
  let teamMagicalBonusPct = 0;
  let teamSpaReductionPct = 0;
  let teamCritChanceBonus = 0;
  let teamCritDmgBonus = 0;
  const teamBuffNotes: string[] = [];

  const advActive = (factionUnits.get("Adventurer’s Party")?.size || 0) >= 3;
  const egoistActive = (factionUnits.get('Egoist')?.size || 0) >= 3;

  const seenAuraUnits = new Set<string>();
  for (const { slot, unit } of activeUnits) {
    if (seenAuraUnits.has(unit.displayName)) continue;
    seenAuraUnits.add(unit.displayName);

    if (unit.displayName === 'Hatsune Miku') {
      const bonus = 0.1 + Math.min(slot.starLevel, 5) * 0.02;
      teamDmgBonusPct += bonus;
      teamBuffNotes.push(`Hatsune Miku (${getStarLabel(slot.starLevel)}): +${Math.round(bonus * 100)}% ATK al equipo`);
    }
    if (unit.displayName === 'Kasane Teto') {
      teamDmgBonusPct += 0.15;
      teamSpaReductionPct += 0.1;
      teamBuffNotes.push('Kasane Teto: +15% ATK y -10% SPA al equipo');
    }
    if (unit.displayName === 'Megumin') {
      const bonus = advActive ? 0.2 : 0.1;
      teamMagicalBonusPct += bonus;
      teamBuffNotes.push(
        `Megumin: +${Math.round(bonus * 100)}% DMG a unidades Magical${advActive ? ' (Sinergia Adventurer)' : ''}`,
      );
    }
    if (unit.displayName === 'Aqua') {
      const bonus = advActive ? 0.1 : 0.05;
      teamSpaReductionPct += bonus;
      teamBuffNotes.push(
        `Aqua: -${Math.round(bonus * 100)}% SPA al equipo${advActive ? ' (Sinergia Adventurer)' : ''}`,
      );
    }
    if (unit.displayName === 'Kazuma') {
      const bonus = advActive ? 0.1 : 0.05;
      teamCritChanceBonus += bonus;
      teamBuffNotes.push(
        `Kazuma: +${Math.round(bonus * 100)}% Crit Chance al equipo${advActive ? ' (Sinergia Adventurer)' : ''}`,
      );
    }
    if (unit.displayName === 'Ness') {
      teamCritChanceBonus += 0.15;
      teamBuffNotes.push('Ness (max stacks): +15% Crit Chance al equipo');
    }
    if (unit.displayName === 'Griffith (Light)') {
      teamCritChanceBonus += 0.05;
      teamCritDmgBonus += 0.35;
      teamBuffNotes.push('Griffith (Light): +35% Crit DMG y +5% Crit Chance a adyacentes');
    }
    if (unit.displayName === 'Joker') {
      teamDmgBonusPct += 0.05;
      teamCritDmgBonus += 0.15;
      teamBuffNotes.push('Joker: +5% DMG y hasta +15% Crit DMG al equipo');
    }
  }

  if (egoistActive) {
    teamDmgBonusPct += 0.25;
    teamBuffNotes.push('Sinergia Egoist (3+): +10% a +50% DMG al mismo objetivo');
  }

  const teamNames = new Set(activeUnits.map((x) => x.unit.displayName));
  const bonds: ActiveTeamBond[] = KNOWN_BOND_PAIRS.filter(
    (bp) => teamNames.has(bp.a) && teamNames.has(bp.b),
  ).map((bp) => ({ pair: bp.label, effect: bp.effect }));

  const results: SlotDpsResult[] = [];
  for (const s of slots) {
    const res = calculateSlotDps(
      s,
      db,
      calibration,
      {
        dmgBonusPct: teamDmgBonusPct,
        magicalBonusPct: teamMagicalBonusPct,
        spaReductionPct: Math.min(teamSpaReductionPct, 0.45),
        critChanceBonus: teamCritChanceBonus,
        critDmgBonus: teamCritDmgBonus,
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
    teamSpaReductionPct: Math.min(teamSpaReductionPct, 0.45),
    teamCritChanceBonus,
    teamCritDmgBonus,
    synergies,
    bonds,
    scenario,
  };
}
