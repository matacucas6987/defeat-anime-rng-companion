import type {
  AccessoryMainStat,
  AccessoryRecord,
  AccessorySubStat,
  CalibrationConfig,
  NormalizedDatabase,
  UnitRecord,
} from '../types/database';
import { calculateSlotDps } from './dpsEngine.ts';

export interface BisRecommendation {
  mutationId: string;
  mutationName: string;
  altMutationName: string;
  primaryTraitId: string;
  primaryTraitName: string;
  secondaryTraitId: string;
  secondaryTraitName: string;
  recommendedStars: number;
  starReason: string;
  accessoryMode: 'exclusive' | 'set';
  exclusiveAccessory?: AccessoryRecord;
  recommendedSetName: string;
  recommendedTop?: AccessoryRecord;
  recommendedBottom?: AccessoryRecord;
  topMainStat: AccessoryMainStat;
  bottomMainStat: AccessoryMainStat;
  topSubStat: AccessorySubStat;
  bottomSubStat: AccessorySubStat;
  recommendedMainRoll: string;
  recommendedSubRoll: string;
  playstyleSummary: string;
  projectedBisDps: number;
  projectedBossDps: number;
  projectedAbilityCdr: number;
}

export function computeBisForUnit(
  unit: UnitRecord,
  db: NormalizedDatabase,
  calibration: CalibrationConfig,
): BisRecommendation {
  const isDot = unit.roleTags.includes('DoT (Burn/Bleed)');
  const isBoss = unit.roleTags.includes('Boss Killer');
  const isSummoner = unit.roleTags.includes('Summoner');
  const isCC = unit.roleTags.includes('CC / Freeze / Stun');
  const isSupport = unit.roleTags.includes('Support / Buff');
  const isCrit = unit.roleTags.includes('Crit Scaler');
  const isAoe = unit.roleTags.includes('AoE / Wave Clear');
  const isMobBase = unit.displayName === 'Mob';
  const isGutsBerserk = unit.displayName === 'Guts (Berserk)';
  const hasStrongAbility = Boolean(unit.ability && /full map|entire map|2000%|500%|350%|300%|600%|time stop|freeze|suspend|summon/i.test(unit.rawDesc));

  // 1. Optimal Mutation (Serafín vs Genio vs Reconocido) & Traits (official exact stats)
  let mutationId = 'genius';
  let altMutationName = 'Serafín / Flor';
  let primaryTraitId = 'instinct';
  let secondaryTraitId = 'psychic';
  let topMainStat: AccessoryMainStat = 'dmg';
  let bottomMainStat: AccessoryMainStat = 'critDmg';
  let topSubStat: AccessorySubStat = 'critChance';
  let bottomSubStat: AccessorySubStat = 'critChance';
  let playstyleSummary = 'Hipercarry crítico: Genio (x3.0 DMG, +15% Crit, x1.25 Crit Mult) + Instinto/Psíquico.';

  if (isMobBase) {
    mutationId = 'honored';
    altMutationName = 'Genio / Astral';
    primaryTraitId = 'psychic';
    secondaryTraitId = 'instinct';
    topMainStat = 'dmg';
    bottomMainStat = 'cdr';
    topSubStat = 'abilityCd';
    bottomSubStat = 'critChance';
    playstyleSummary =
      'Psíquico es OBLIGATORIO para evolucionar a Mob (100%) según el Trello (#401). Reconocido rompe el cap de Ability CD hasta 65%.';
  } else if (isGutsBerserk) {
    mutationId = 'seraphim';
    altMutationName = 'Reconocido / Angélico';
    primaryTraitId = 'psychic';
    secondaryTraitId = 'awakened';
    topMainStat = 'dmg';
    bottomMainStat = 'cdr';
    topSubStat = 'abilityCd';
    bottomSubStat = 'dotDmg';
    playstyleSummary =
      'Su Berserker Set bloquea Crit en 0% a cambio de +30% DMG: evita Genio/Tirador y maximiza velocidad con Serafín (x1.15 ATK Speed) + Psíquico (-35% SPA) + Despertado (+35% Boss DMG).';
  } else if (isSupport && !isBoss && !isAoe) {
    mutationId = 'seraphim';
    altMutationName = 'Reconocido / Angélico';
    primaryTraitId = 'psychic';
    secondaryTraitId = 'lightning';
    topMainStat = 'cdr';
    bottomMainStat = 'cdr';
    topSubStat = 'abilityCd';
    bottomSubStat = 'abilityCd';
    playstyleSummary =
      'Soporte/buffer puro: Serafín (x1.15 ATK Speed) + Psíquico (-35% SPA) + Ataque relámpago (-30% SPA) para rotar buffs, pases y CC al menor SPA posible.';
  } else if ((isCC || isSummoner || hasStrongAbility) && !isCrit && !isBoss) {
    mutationId = 'honored';
    altMutationName = 'Genio / Astral';
    primaryTraitId = 'psychic';
    secondaryTraitId = 'instinct';
    topMainStat = 'dmg';
    bottomMainStat = 'cdr';
    topSubStat = 'abilityCd';
    bottomSubStat = 'critChance';
    playstyleSummary =
      'Especialista de Habilidad/CC/Summon: Reconocido (-15% Ability CD fuera del cap) + Psíquico (-30% CD) + Instinto (-15% CD) + SubStat alcanza el tope oficial de 65% Ability CDR.';
  } else if (isBoss) {
    mutationId = 'genius';
    altMutationName = 'Serafín / Reconocido';
    primaryTraitId = 'instinct';
    secondaryTraitId = 'awakened';
    topMainStat = 'dmg';
    bottomMainStat = 'critDmg';
    topSubStat = 'critChance';
    bottomSubStat = isDot ? 'dotDmg' : 'critChance';
    playstyleSummary =
      'Boss Killer end-game: Genio (x3.0 DMG, +15% Crit, x1.25 Crit Mult) + Instinto (-30% SPA, +25% Crit, +50% Crit DMG) + Despertado (+35% Boss DMG post-crítico).';
  } else if (isCrit) {
    mutationId = 'genius';
    altMutationName = 'Flor / Serafín';
    primaryTraitId = 'instinct';
    secondaryTraitId = 'marksman';
    topMainStat = 'critDmg';
    bottomMainStat = 'dmg';
    topSubStat = 'critChance';
    bottomSubStat = 'critChance';
    playstyleSummary =
      'Escalador crítico: Instinto + Tirador + Genio empujan Crit Chance al 100% (incluso en Zona 13 Mazmorra -20% Crit) con multiplicador crítico x1.25.';
  } else {
    mutationId = 'genius';
    altMutationName = 'Serafín / Reconocido';
    primaryTraitId = 'psychic';
    secondaryTraitId = 'instinct';
    topMainStat = 'dmg';
    bottomMainStat = 'critDmg';
    topSubStat = 'critChance';
    bottomSubStat = isDot ? 'dotDmg' : 'abilityCd';
    playstyleSummary =
      'Limpieza rápida AoE / Infinite Tower: Genio + Psíquico (-35% SPA) + Instinto (-30% SPA, +Crit) maximizan DPS sostenido y rotación de habilidades.';
  }

  // 2. Optimal Accessory (Exclusive Special vs Full Set)
  const exclusiveAccessory = unit.exclusiveAccessoryId
    ? db.accessories.find((a) => a.id === unit.exclusiveAccessoryId)
    : undefined;

  let recommendedSetName = 'Pirate Set';
  const lowerDesc = unit.rawDesc.toLowerCase();
  if (isGutsBerserk) recommendedSetName = 'Berserker Set';
  else if (isSummoner) recommendedSetName = 'Crimson Set';
  else if (lowerDesc.includes('burn') && !isBoss) recommendedSetName = 'Fireman Set';
  else if (lowerDesc.includes('bleed') && unit.factions.includes('Ghoul')) recommendedSetName = 'Jason Set';
  else if (lowerDesc.includes('bleed') || lowerDesc.includes('laceration')) recommendedSetName = 'Ken Set';
  else if (isCC && !isBoss) recommendedSetName = 'Sorcerer Set';
  else if (isBoss) recommendedSetName = 'Pirate Set';
  else if (unit.damageType === 'PHYSICAL') recommendedSetName = 'Union Set';
  else if (unit.damageType === 'MAGICAL') recommendedSetName = 'Emperor Set';
  else recommendedSetName = 'Streetkid Set';

  const recommendedTop = db.accessories.find(
    (a) => a.slot === 'Top' && a.setName?.toLowerCase() === recommendedSetName.toLowerCase(),
  );
  const recommendedBottom = db.accessories.find(
    (a) => a.slot === 'Bottom' && a.setName?.toLowerCase() === recommendedSetName.toLowerCase(),
  );

  const mainLabelMap: Record<AccessoryMainStat, string> = {
    dmg: 'Damage Buff (+15%)',
    critDmg: 'Crit Damage (+15%)',
    cdr: 'Cooldown Reduction (-15% SPA)',
  };
  const subLabelMap: Record<AccessorySubStat, string> = {
    critChance: 'Crit Chance (+15%)',
    abilityCd: 'Ability CD Reduction (-15%)',
    dotDmg: 'DOT Damage (+15%)',
  };

  const recommendedMainRoll = `${mainLabelMap[topMainStat]} + ${mainLabelMap[bottomMainStat]}`;
  const recommendedSubRoll = `${subLabelMap[topSubStat]} + ${subLabelMap[bottomSubStat]}`;

  // 3. Stars (5★ Rainbow = 4.00x max)
  const recommendedStars = 10; // 5★ Rainbow
  const starReason = unit.threeStarPassive
    ? 'Hito clave en 3★ Doradas (2.38x + desbloquea [3★ Stars Passive]), 5★ Doradas (3.30x) y techo absoluto en 5★ Rainbow (4.00x).'
    : 'Escala +0.46x por estrella dorada hasta 5★ (3.30x) y +0.14x por estrella Rainbow hasta 5★ Rainbow (4.00x).';

  const pTrait = calibration.traits.find((t) => t.id === primaryTraitId) || calibration.traits[1];
  const sTrait = calibration.traits.find((t) => t.id === secondaryTraitId) || calibration.traits[2];
  const bestMut = calibration.mutations.find((m) => m.id === mutationId) || calibration.mutations[1];

  const simResult = calculateSlotDps(
    {
      id: 'bis-sim',
      unitId: unit.id,
      starLevel: 10, // 5★ Rainbow (4.00x) BiS peak
      mutationId: bestMut.id,
      trait1Id: pTrait.id,
      trait2Id: sTrait.id,
      unitUpgradeDmgPct: 0.05,
      unitUpgradeCritPct: 0.15,
      accessoryTopId: recommendedTop?.id || '',
      accessoryBottomId: recommendedBottom?.id || '',
      accessoryStars: 3,
      topMainStat,
      bottomMainStat,
      topSubStat,
      bottomSubStat,
      useExclusiveAccessory: Boolean(exclusiveAccessory),
      useTransformation: Boolean(unit.transformation),
    },
    db,
    calibration,
  );

  return {
    mutationId: bestMut.id,
    mutationName: bestMut.name,
    altMutationName,
    primaryTraitId: pTrait.id,
    primaryTraitName: pTrait.name,
    secondaryTraitId: sTrait.id,
    secondaryTraitName: sTrait.name,
    recommendedStars,
    starReason,
    accessoryMode: exclusiveAccessory ? 'exclusive' : 'set',
    exclusiveAccessory,
    recommendedSetName: exclusiveAccessory ? exclusiveAccessory.name : recommendedSetName,
    recommendedTop,
    recommendedBottom,
    topMainStat,
    bottomMainStat,
    topSubStat,
    bottomSubStat,
    recommendedMainRoll,
    recommendedSubRoll,
    playstyleSummary,
    projectedBisDps: simResult?.effectiveCritDps || unit.effectiveCritDps,
    projectedBossDps: simResult?.bossDps || unit.effectiveCritDps,
    projectedAbilityCdr: simResult?.abilityCdr || 0,
  };
}
