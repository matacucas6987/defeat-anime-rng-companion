import type {
  AccessoryMainStat,
  AccessoryRecord,
  AccessorySubStat,
  CalibrationConfig,
  NormalizedDatabase,
  UnitRecord,
} from '../types/database';
import {
  calculateSlotDps,
  unitAppliesBleed,
  unitAppliesBurn,
  unitHasActiveCcAbility,
} from './dpsEngine.ts';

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
  playstyleSummaryEn: string;
  starReasonEn: string;
  projectedBisDps: number;
  projectedBossDps: number;
  projectedCritChance: number;
  projectedAbilityCdr: number;
  capAlerts: { code: string; es: string; en: string }[];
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
  const isSae = unit.displayName === 'Sae';
  const isGriffithBase = unit.displayName === 'Griffith';
  const isSaitamaSerious =
    unit.displayName === 'Saitama (Serious)' ||
    /innate 50% crit chance that cannot be raised higher/i.test(unit.rawDesc);
  const isDavidTs = unit.displayName === 'David (Ts)';
  const isAdamSmasher = unit.displayName === 'Adam Smasher';
  const isJokerPhantom = unit.displayName === 'Joker (Phantom)';
  const is2B = unit.displayName === '2B';
  const immuneToAllyBuffs = /unable to be affected by any ally buffs/i.test(unit.rawDesc);
  const hasStrongAbility = Boolean(
    unit.ability &&
      /full map|entire map|2000%|500%|350%|300%|600%|time stop|freeze|suspend|summon/i.test(
        unit.rawDesc,
      ),
  );

  // 1. Optimal Mutation (Serafín vs Genio vs Reconocido) & Traits (official exact stats)
  let mutationId = 'genius';
  let altMutationName = 'Serafín / Flor';
  let primaryTraitId = 'instinct';
  let secondaryTraitId = 'psychic';
  let topMainStat: AccessoryMainStat = 'dmg';
  let bottomMainStat: AccessoryMainStat = 'critDmg';
  let topSubStat: AccessorySubStat = 'critChance';
  let bottomSubStat: AccessorySubStat = 'critChance';
  let playstyleSummary =
    'Hipercarry crítico: Genio (x3.0 DMG, +15% Crit, x1.25 Crit Mult) + Instinto/Psíquico.';
  let playstyleSummaryEn =
    'Crit Hypercarry: Genius (x3.0 DMG, +15% Crit, x1.25 Crit Mult) + Instinct/Psychic.';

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
    playstyleSummaryEn =
      'Psychic trait is MANDATORY to evolve into Mob (100%) per Trello (#401). Honored breaks the Ability CD cap up to 65%.';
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
      'Su Berserker Set permanente bloquea Crit en 0% a cambio de +30% DMG: evita Genio/Tirador/Crit y maximiza velocidad con Serafín (x1.15 ATK Speed) + Psíquico (-35% SPA) + Despertado (+35% Boss DMG).';
    playstyleSummaryEn =
      'Permanently locked Berserker Set caps Crit at 0% for +30% DMG: skip Genius/Marksman/Crit and maximize attack speed with Seraphim (x1.15 ATK Speed) + Psychic (-35% SPA) + Awakened (+35% Boss DMG).';
  } else if (isSae) {
    mutationId = 'genius';
    altMutationName = 'Serafín / Flor';
    primaryTraitId = 'instinct';
    secondaryTraitId = 'marksman';
    topMainStat = 'cdr';
    bottomMainStat = 'cdr';
    topSubStat = 'critChance';
    bottomSubStat = 'critChance';
    playstyleSummary =
      'Soporte pasador puro (no ataca enemigos): Flow State otorga +1 pase por cada 50% Crit Chance y +10% ATK Speed por cada 25% Crit. Empuja 100% Crit Chance + mínimo SPA.';
    playstyleSummaryEn =
      'Pure passer support (does not attack): Flow State grants +1 Ball per 50% Crit Chance and +10% ATK Speed per 25% Crit. Push 100% Crit Chance + lowest SPA.';
  } else if (isGriffithBase) {
    mutationId = 'honored';
    altMutationName = 'Serafín / Astral';
    primaryTraitId = 'psychic';
    secondaryTraitId = 'lightning';
    topMainStat = 'cdr';
    bottomMainStat = 'cdr';
    topSubStat = 'abilityCd';
    bottomSubStat = 'abilityCd';
    playstyleSummary =
      'Unidad base de evolución (no ataca en esta forma; aplica Brand of Sacrifice +15% DMG recibido). Equipa Egg solo mientras farmeas los 1,000 sacrificios para Griffith (Femto).';
    playstyleSummaryEn =
      'Base evolution unit (cannot attack in this form; applies Brand of Sacrifice +15% DMG taken). Equip Egg only while farming 1,000 sacrifices for Griffith (Femto).';
  } else if (isSaitamaSerious) {
    // Regla oficial estricta: 50% Crit Chance innato que NO puede subirse más (tope duro 50%).
    // Evitar Genio (+15% Crit), Tirador (+35% Crit) y SubStat Crit Chance; priorizar Serafín (x3.0 DMG, x1.15 ATK Spd),
    // Psíquico (-35% SPA, +30% Crit DMG, -30% AbCD) / Instinto + Despertado (+35% Boss DMG) + Crit DMG/DMG + Ability CD.
    mutationId = 'seraphim';
    altMutationName = 'Reconocido / Angélico';
    primaryTraitId = 'psychic';
    secondaryTraitId = 'awakened';
    topMainStat = 'dmg';
    bottomMainStat = 'critDmg';
    topSubStat = 'abilityCd';
    bottomSubStat = 'dotDmg';
    playstyleSummary =
      'Tope duro de 50% Crit Chance innato (NO puede subir más): evita Genio, Tirador y SubStats de Crit. Prioriza daño puro, velocidad (Serafín x1.15 ATK Spd + Psíquico -35% SPA / alternativa Instinto), Crit DMG y Boss DMG (Despertado +35% + Pirate Set) para disparar Serious Series cada 10 críticos.';
    playstyleSummaryEn =
      'Hard 50% innate Crit Chance cap (CANNOT go higher): avoid Genius, Marksman, and Crit SubStats. Prioritize raw DMG, Attack Speed (Seraphim x1.15 ATK Spd + Psychic -35% SPA / alt Instinct), Crit DMG, and Boss DMG (Awakened +35% + Pirate Set) to proc Serious Series faster.';
  } else if (isJokerPhantom) {
    mutationId = 'seraphim';
    altMutationName = 'Genio / Reconocido';
    primaryTraitId = 'psychic';
    secondaryTraitId = 'instinct';
    topMainStat = 'dmg';
    bottomMainStat = 'cdr';
    topSubStat = 'critChance';
    bottomSubStat = 'abilityCd';
    playstyleSummary =
      'Su invocación permanente Nightveil copia 50% de su DMG y CD pero NO puede hacer crítico: Serafín (+200% DMG, x1.15 ATK Speed) + Psíquico/Instinto escalan tanto a Phantom (Arcanas + The Fool hasta +50% DMG) como a Nightveil.';
    playstyleSummaryEn =
      'His permanent summon Nightveil copies 50% of Phantom’s DMG & CD and CANNOT Crit: Seraphim (+200% DMG, x1.15 ATK Speed) + Psychic/Instinct scale both Phantom (Arcanas + The Fool cap +50% DMG) and Nightveil.';
  } else if (isDavidTs) {
    mutationId = 'genius';
    altMutationName = 'Flor / Serafín';
    primaryTraitId = 'instinct';
    secondaryTraitId = 'marksman';
    topMainStat = 'dmg';
    bottomMainStat = 'critDmg';
    topSubStat = 'critChance';
    bottomSubStat = 'critChance';
    playstyleSummary =
      'Immunoblockers ignora Ability CDR y su sinergia Edgerunner acumula +1% Crit DMG por cada crítico consecutivo (tope 100%, reinicia al fallar): prioriza 100% Crit garantizado sin gastar en Ability CDR.';
    playstyleSummaryEn =
      'Immunoblockers ignores Ability CDR and Edgerunner stacks +1% Crit DMG per consecutive Crit (cap 100%, resets on miss): prioritize guaranteed 100% Crit with zero wasted Ability CDR.';
  } else if (is2B) {
    mutationId = 'genius';
    altMutationName = 'Serafín / Flor';
    primaryTraitId = 'instinct';
    secondaryTraitId = 'awakened';
    topMainStat = 'dmg';
    bottomMainStat = 'critDmg';
    topSubStat = 'critChance';
    bottomSubStat = 'critChance';
    playstyleSummary =
      'CDR no reduce el enfriamiento de los Pods (pero cada 3er ataque lo reduce 3s): prioriza velocidad de ataque y crítico con Genio + Instinto + Despertado. Ojo: Self Destruct stunea 2s a aliados adyacentes.';
    playstyleSummaryEn =
      'CDR does not affect Pod cooldowns (every 3rd attack lowers Pod CD by 3s instead): focus on ATK speed & Crit with Genius + Instinct + Awakened. Caution: Self Destruct stuns adjacent allies for 2s.';
  } else if (isAdamSmasher) {
    mutationId = 'genius';
    altMutationName = 'Flor / Serafín';
    primaryTraitId = 'instinct';
    secondaryTraitId = 'awakened';
    topMainStat = 'dmg';
    bottomMainStat = 'critDmg';
    topSubStat = 'critChance';
    bottomSubStat = 'critChance';
    playstyleSummary =
      'Inmune a buffs aliados (evita Streetkid Set) con +25% DMG y +50% Crit DMG innatos: Genio + Instinto + Despertado + doble SubStat Crit maximizan su multiplicador crítico y su Follow-Up de 3★.';
    playstyleSummaryEn =
      'Immune to ally buffs (avoid Streetkid Set) with innate +25% DMG & +50% Crit DMG: Genius + Instinct + Awakened + double Crit SubStat maximize Crit Multiplier and 3★ Follow-Up procs.';
  } else if (isSupport && !isBoss && !isAoe && !isSummoner) {
    const usesActiveAbility = Boolean(unit.ability);
    mutationId = usesActiveAbility ? 'honored' : 'seraphim';
    altMutationName = usesActiveAbility ? 'Serafín / Astral' : 'Reconocido / Angélico';
    primaryTraitId = 'psychic';
    secondaryTraitId = 'lightning';
    topMainStat = 'cdr';
    bottomMainStat = 'cdr';
    topSubStat = 'abilityCd';
    bottomSubStat = 'abilityCd';
    playstyleSummary = usesActiveAbility
      ? 'Soporte de habilidad activa: Reconocido (-15% Ability CD fuera del cap) + Psíquico (-35% SPA, -30% AbCD) + Ataque relámpago (-30% SPA) maximizan rotación de utilidad.'
      : 'Soporte/buffer puro: Serafín (x1.15 ATK Speed) + Psíquico (-35% SPA) + Ataque relámpago (-30% SPA) para aplicar pasivas y asistencias al menor SPA posible.';
    playstyleSummaryEn = usesActiveAbility
      ? 'Active-ability support: Honored (-15% Ability CD beyond 50% cap) + Psychic (-35% SPA, -30% AbCD) + Lightning (-30% SPA) maximize utility uptime.'
      : 'Pure support/buffer: Seraphim (x1.15 ATK Speed) + Psychic (-35% SPA) + Lightning (-30% SPA) to apply passives and assists at minimal SPA.';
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
    playstyleSummaryEn =
      'Ability/CC/Summon specialist: Honored (-15% Ability CD beyond cap) + Psychic (-30% CD) + Instinct (-15% CD) + SubStat reaches the official 65% Ability CDR cap.';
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
    playstyleSummaryEn =
      'End-game Boss Killer: Genius (x3.0 DMG, +15% Crit, x1.25 Crit Mult) + Instinct (-30% SPA, +25% Crit, +50% Crit DMG) + Awakened (+35% post-crit Boss DMG).';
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
    playstyleSummaryEn =
      'Crit Scaler: Instinct + Marksman + Genius push Crit Chance to 100% (even inside Zone 13 Dungeon -20% Crit) with x1.25 final Crit Multiplier.';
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
    playstyleSummaryEn =
      'Fast AoE / Infinite Tower clear: Genius + Psychic (-35% SPA) + Instinct (-30% SPA, +Crit) maximize sustained DPS and ability rotation.';
  }

  // 2. Optimal Accessory (Combat Exclusive Special vs Eligible Full Set)
  const rawExclusive = unit.exclusiveAccessoryId
    ? db.accessories.find((a) => a.id === unit.exclusiveAccessoryId)
    : undefined;
  const exclusiveAccessory = rawExclusive?.specialDmgBonusPct ? rawExclusive : undefined;

  let recommendedSetName = 'Pirate Set';
  if (isGutsBerserk) {
    recommendedSetName = 'Berserker Set';
  } else if (isSae || isGriffithBase) {
    recommendedSetName = 'Streetkid Set';
  } else if (isSummoner) {
    recommendedSetName = 'Crimson Set';
  } else if (unitAppliesBurn(unit) && !isBoss) {
    recommendedSetName = 'Fireman Set';
  } else if (unit.factions.includes('Ghoul') && (isCrit || !unitAppliesBleed(unit))) {
    recommendedSetName = 'Jason Set';
  } else if (unitAppliesBleed(unit) && !isBoss) {
    recommendedSetName = 'Ken Set';
  } else if (unitHasActiveCcAbility(unit) && !isBoss) {
    recommendedSetName = 'Sorcerer Set';
  } else if (isBoss) {
    recommendedSetName = 'Pirate Set';
  } else if (unit.damageType === 'PHYSICAL') {
    recommendedSetName = 'Union Set';
  } else if (unit.damageType === 'MAGICAL') {
    recommendedSetName = 'Emperor Set';
  } else {
    recommendedSetName = immuneToAllyBuffs ? 'Pirate Set' : 'Streetkid Set';
  }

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
  const starReasonEn = unit.threeStarPassive
    ? 'Key milestone at 3★ Gold (2.38x + unlocks [3★ Stars Passive]), 5★ Gold (3.30x), and absolute peak at 5★ Rainbow (4.00x).'
    : 'Scales +0.46x per Gold star up to 5★ (3.30x) and +0.14x per Rainbow star up to 5★ Rainbow (4.00x).';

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
      unitUpgradeCritPct: isSaitamaSerious || isGutsBerserk ? 0 : 0.15,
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
    starReasonEn,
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
    playstyleSummaryEn,
    projectedBisDps: simResult ? simResult.effectiveCritDps : unit.effectiveCritDps,
    projectedBossDps: simResult ? simResult.bossDps : unit.effectiveCritDps,
    projectedCritChance: simResult?.finalCritChance ?? unit.critChance,
    projectedAbilityCdr: simResult?.abilityCdr || 0,
    capAlerts: simResult?.capAlerts || [],
  };
}
