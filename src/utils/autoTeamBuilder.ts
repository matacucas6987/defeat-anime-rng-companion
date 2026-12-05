import type {
  AutoTeamGoal,
  BattleScenarioConfig,
  BattleScenarioId,
  CalibrationConfig,
  ElementType,
  InventoryUnitEntry,
  NormalizedDatabase,
  TeamSlotConfig,
  UnitRecord,
} from '../types/database';
import {
  calculateSlotDps,
  calculateTeamDps,
  hasElementalAdvantage,
} from './dpsEngine';
import type { TeamDpsSummary } from './dpsEngine';

export interface AutoTeamOptions {
  goal: AutoTeamGoal;
  enemyElement: ElementType | 'Neutral';
  zoneScenarioId?: BattleScenarioId;
  allowDuplicateUnits?: boolean;
}

export interface AutoTeamUnitReason {
  slotId: string;
  unit: UnitRecord;
  reasonsEs: string[];
  reasonsEn: string[];
}

export interface AutoTeamResult {
  slots: InventoryUnitEntry[];
  summary: TeamDpsSummary;
  scenarioConfig: BattleScenarioConfig;
  unitReasons: AutoTeamUnitReason[];
  score: number;
}

const GLOBAL_BUFFER_NAMES = new Set([
  'Hatsune Miku',
  'Kasane Teto',
  'Megumin',
  'Aqua',
  'Kazuma',
  'Ness',
  'Joker (Phantom)',
  'Griffith (Light)',
  'Sae',
]);

function resolveScenarioConfig(opts: AutoTeamOptions): BattleScenarioConfig {
  if (opts.goal === 'crusher') {
    return {
      scenarioId: 'world_raid_crusher',
      enemyElement: opts.enemyElement,
    };
  }
  if (opts.goal === 'elemental_zone') {
    return {
      scenarioId: opts.zoneScenarioId || 'neutral',
      enemyElement: opts.enemyElement,
    };
  }
  return {
    scenarioId: 'neutral',
    enemyElement: opts.enemyElement,
  };
}

function scoreTeam(
  slots: TeamSlotConfig[],
  db: NormalizedDatabase,
  calibration: CalibrationConfig,
  scenarioConfig: BattleScenarioConfig,
  goal: AutoTeamGoal,
): { score: number; summary: TeamDpsSummary } {
  const summary = calculateTeamDps(slots, db, calibration, scenarioConfig);

  // Core DPS metric aligned with target mode
  const baseDps =
    goal === 'boss' || goal === 'crusher'
      ? summary.totalBossDps * 0.8 + summary.totalEffectiveDps * 0.2
      : summary.totalEffectiveDps * 0.8 + summary.totalBossDps * 0.2;

  let roleFactor = 1.0;

  if (goal === 'tower') {
    let aoeCount = 0;
    let ccCount = 0;
    let sumCount = 0;
    for (const s of summary.slots) {
      if (s.unit.roleTags.includes('AoE / Wave Clear')) aoeCount++;
      if (s.unit.roleTags.includes('CC / Freeze / Stun')) ccCount++;
      if (s.unit.roleTags.includes('Summoner')) sumCount++;
    }
    roleFactor += Math.min(0.18, aoeCount * 0.045) + Math.min(0.1, ccCount * 0.05) + Math.min(0.06, sumCount * 0.03);
  } else if (goal === 'boss' || goal === 'crusher') {
    let bossKillers = 0;
    for (const s of summary.slots) {
      if (s.unit.roleTags.includes('Boss Killer')) bossKillers++;
    }
    roleFactor += Math.min(0.14, bossKillers * 0.035);
  }

  // Reward active faction synergies & bonds (value beyond deterministic stat lines, e.g. extra abilities/procs)
  const activeSynergies = summary.synergies.filter((s) => s.active).length;
  const bondBonus = Math.min(0.24, summary.bonds.length * 0.06);
  const synergyBonus = Math.min(0.24, activeSynergies * 0.08);

  // Reward Sae slightly when paired with Egoist/Shidou/Rin (non-attacking passer utility)
  const hasSae = summary.slots.some((s) => s.unit.displayName === 'Sae');
  const saePartner = summary.slots.some((s) =>
    ['Rin', 'Shidou Ryusei', 'Kaiser', 'Isagi (Ego)'].includes(s.unit.displayName),
  );
  const saeUtilityBonus = hasSae && saePartner ? 0.14 : 0;

  // Penalize Griffith base (cannot attack, negligible utility)
  const hasGriffithBase = summary.slots.some((s) => s.unit.displayName === 'Griffith');
  const griffithPenalty = hasGriffithBase ? 0.85 : 1.0;

  const score = baseDps * roleFactor * (1 + synergyBonus + bondBonus + saeUtilityBonus) * griffithPenalty;
  return { score, summary };
}

/** Optimize slot ordering for adjacency passives (Griffith Light, Joker Phantom, Rin, Cid) */
function optimizeSlotOrder(
  team: InventoryUnitEntry[],
  db: NormalizedDatabase,
  calibration: CalibrationConfig,
  scenarioConfig: BattleScenarioConfig,
  goal: AutoTeamGoal,
): InventoryUnitEntry[] {
  if (team.length <= 2) return team;
  const unitById = new Map(db.units.map((u) => [u.id, u]));
  const hasPositional = team.some((s) => {
    const name = unitById.get(s.unitId)?.displayName || '';
    return ['Griffith (Light)', 'Joker (Phantom)', 'Rin', 'Cid'].includes(name);
  });
  if (!hasPositional) return team;

  let bestOrder = [...team];
  let bestScore = scoreTeam(bestOrder, db, calibration, scenarioConfig, goal).score;

  // Pairwise swap local search (at most 6 slots -> 15 pairs per pass, instant)
  let improved = true;
  let passes = 0;
  while (improved && passes < 4) {
    improved = false;
    passes++;
    for (let i = 0; i < bestOrder.length; i++) {
      for (let j = i + 1; j < bestOrder.length; j++) {
        const cand = [...bestOrder];
        [cand[i], cand[j]] = [cand[j], cand[i]];
        const s = scoreTeam(cand, db, calibration, scenarioConfig, goal).score;
        if (s > bestScore + 1) {
          bestScore = s;
          bestOrder = cand;
          improved = true;
        }
      }
    }
  }
  return bestOrder;
}

export function buildAutoTeam(
  inventory: InventoryUnitEntry[],
  db: NormalizedDatabase,
  calibration: CalibrationConfig,
  options: AutoTeamOptions,
): AutoTeamResult | null {
  if (inventory.length === 0) return null;

  const scenarioConfig = resolveScenarioConfig(options);
  const unitById = new Map(db.units.map((u) => [u.id, u]));

  // Filter valid inventory entries & optionally keep only the strongest copy of each unique unitId
  const validEntries = inventory.filter((entry) => {
    const u = unitById.get(entry.unitId);
    return Boolean(u && !u.archived && u.dmg > 0);
  });
  if (validEntries.length === 0) return null;

  const soloScored = validEntries.map((entry) => {
    const unit = unitById.get(entry.unitId)!;
    const solo = calculateSlotDps(entry, db, calibration, undefined, scenarioConfig);
    const soloVal =
      options.goal === 'boss' || options.goal === 'crusher'
        ? solo?.bossDps || 0
        : solo?.effectiveCritDps || 0;
    const isBuffer = GLOBAL_BUFFER_NAMES.has(unit.displayName);
    return { entry, unit, soloVal, isBuffer };
  });

  soloScored.sort((a, b) => b.soloVal - a.soloVal);

  // Deduplicate by unitId unless allowDuplicateUnits is true (synergies require unique units anyway)
  let pool: typeof soloScored;
  if (options.allowDuplicateUnits) {
    pool = soloScored;
  } else {
    const seen = new Set<string>();
    pool = [];
    for (const item of soloScored) {
      if (!seen.has(item.entry.unitId)) {
        seen.add(item.entry.unitId);
        pool.push(item);
      }
    }
  }

  // Keep candidate pool bounded to top 24 (plus any global buffers/synergy anchors) so search is <20ms
  const candidatePool = pool.slice(0, 22);
  for (const extra of pool.slice(22)) {
    if (extra.isBuffer && !candidatePool.includes(extra)) {
      candidatePool.push(extra);
    }
  }

  const maxSlots = Math.min(6, candidatePool.length);

  // 1. Greedy forward selection maximizing true calculateTeamDps score
  const selected: InventoryUnitEntry[] = [];
  const usedIds = new Set<string>();

  for (let slotIdx = 0; slotIdx < maxSlots; slotIdx++) {
    let bestCand: InventoryUnitEntry | null = null;
    let bestScore = -1;

    for (const cand of candidatePool) {
      if (usedIds.has(cand.entry.id)) continue;
      const trial = [...selected, cand.entry];
      const { score } = scoreTeam(trial, db, calibration, scenarioConfig, options.goal);
      if (score > bestScore) {
        bestScore = score;
        bestCand = cand.entry;
      }
    }
    if (bestCand) {
      selected.push(bestCand);
      usedIds.add(bestCand.id);
    }
  }

  // 2. Also test faction-seeded teams (for every faction with >=3 units in inventory) so 3-piece synergies aren't missed by 1-step greedy!
  const byFaction = new Map<string, InventoryUnitEntry[]>();
  for (const item of candidatePool) {
    for (const f of item.unit.factions) {
      if (!byFaction.has(f)) byFaction.set(f, []);
      byFaction.get(f)!.push(item.entry);
    }
  }

  let bestTeam = [...selected];
  let bestScore = scoreTeam(bestTeam, db, calibration, scenarioConfig, options.goal).score;

  for (const [, fEntries] of byFaction.entries()) {
    if (fEntries.length < 3) continue;
    const seed = fEntries.slice(0, Math.min(3, maxSlots));
    const seedIds = new Set(seed.map((e) => e.id));
    while (seed.length < maxSlots) {
      let pick: InventoryUnitEntry | null = null;
      let pickScore = -1;
      for (const cand of candidatePool) {
        if (seedIds.has(cand.entry.id)) continue;
        const { score } = scoreTeam([...seed, cand.entry], db, calibration, scenarioConfig, options.goal);
        if (score > pickScore) {
          pickScore = score;
          pick = cand.entry;
        }
      }
      if (!pick) break;
      seed.push(pick);
      seedIds.add(pick.id);
    }
    const { score } = scoreTeam(seed, db, calibration, scenarioConfig, options.goal);
    if (score > bestScore) {
      bestScore = score;
      bestTeam = seed;
    }
  }

  // 3. 1-swap refinement against remaining candidatePool
  let swapped = true;
  let iter = 0;
  while (swapped && iter < 3) {
    swapped = false;
    iter++;
    const currentSet = new Set(bestTeam.map((e) => e.id));
    for (let i = 0; i < bestTeam.length; i++) {
      for (const cand of candidatePool) {
        if (currentSet.has(cand.entry.id)) continue;
        const trial = bestTeam.map((e, idx) => (idx === i ? cand.entry : e));
        const { score } = scoreTeam(trial, db, calibration, scenarioConfig, options.goal);
        if (score > bestScore + 1) {
          bestScore = score;
          bestTeam = trial;
          currentSet.clear();
          bestTeam.forEach((e) => currentSet.add(e.id));
          swapped = true;
        }
      }
    }
  }

  // 4. Optimize slot positions for adjacency buffs
  bestTeam = optimizeSlotOrder(bestTeam, db, calibration, scenarioConfig, options.goal);
  const finalEval = scoreTeam(bestTeam, db, calibration, scenarioConfig, options.goal);

  // 5. Generate clear human-readable explanations for WHY each unit was chosen
  const rankedByDps = [...finalEval.summary.slots].sort((a, b) =>
    options.goal === 'boss' || options.goal === 'crusher'
      ? b.bossDps - a.bossDps
      : b.effectiveCritDps - a.effectiveCritDps,
  );

  const activeSynergies = finalEval.summary.synergies.filter((s) => s.active);

  const unitReasons: AutoTeamUnitReason[] = finalEval.summary.slots.map((slotRes) => {
    const reasonsEs: string[] = [];
    const reasonsEn: string[] = [];
    const u = slotRes.unit;
    const rank = rankedByDps.findIndex((r) => r.slotId === slotRes.slotId) + 1;

    if (!slotRes.nonAttacking && rank <= 2) {
      reasonsEs.push(
        options.goal === 'boss' || options.goal === 'crusher'
          ? `Top #${rank} Boss DPS de tu inventario`
          : `Top #${rank} DPS efectivo de tu inventario`,
      );
      reasonsEn.push(
        options.goal === 'boss' || options.goal === 'crusher'
          ? `Top #${rank} Boss DPS in your inventory`
          : `Top #${rank} Effective DPS in your inventory`,
      );
    }

    if (hasElementalAdvantage(u.element, options.enemyElement)) {
      const bonus = options.goal === 'crusher' ? '+15%' : '+50%';
      reasonsEs.push(`Ventaja elemental (${bonus} DMG)`);
      reasonsEn.push(`Elemental advantage (${bonus} DMG)`);
    }

    if (GLOBAL_BUFFER_NAMES.has(u.displayName)) {
      reasonsEs.push('Buffer / Soporte clave para potenciar al equipo');
      reasonsEn.push('Key Team Buffer / Support aura');
    }

    for (const syn of activeSynergies) {
      if (syn.units.includes(u.displayName)) {
        reasonsEs.push(`Activa Sinergia ${syn.faction} (${syn.count}/${syn.required})`);
        reasonsEn.push(`Activates ${syn.faction} Synergy (${syn.count}/${syn.required})`);
      }
    }

    for (const bond of finalEval.summary.bonds) {
      if (bond.pair.toLowerCase().includes(u.displayName.toLowerCase().split(' ')[0])) {
        reasonsEs.push(`Bond activo: ${bond.pair}`);
        reasonsEn.push(`Active Bond: ${bond.pair}`);
      }
    }

    if (options.goal === 'tower' && u.roleTags.includes('AoE / Wave Clear')) {
      reasonsEs.push('Limpieza AoE ideal para Infinite Tower');
      reasonsEn.push('AoE wave clear ideal for Infinite Tower');
    }

    if (slotRes.passiveNotes.some((n) => /Adyacente|Destroyer Mode|Atomic/i.test(n))) {
      reasonsEs.push('Posicionamiento óptimo adyacente activado');
      reasonsEn.push('Optimal adjacent positioning activated');
    }

    if (reasonsEs.length === 0) {
      reasonsEs.push('Aporte sólido de daño sostenido');
      reasonsEn.push('Strong sustained DPS contribution');
    }

    return {
      slotId: slotRes.slotId,
      unit: u,
      reasonsEs: reasonsEs.slice(0, 3),
      reasonsEn: reasonsEn.slice(0, 3),
    };
  });

  return {
    slots: bestTeam,
    summary: finalEval.summary,
    scenarioConfig,
    unitReasons,
    score: finalEval.score,
  };
}
