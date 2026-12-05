import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calculator,
  Plus,
  Trash2,
  Users,
  Sparkles,
  Copy,
  Zap,
  Shield,
  ArrowLeftRight,
  Flame,
  AlertTriangle,
  ShieldAlert,
} from 'lucide-react';
import type {
  AccessoryMainStat,
  AccessorySubStat,
  BattleScenarioConfig,
  BattleScenarioId,
  CalibrationConfig,
  ElementType,
  NormalizedDatabase,
  TeamSlotConfig,
} from '../types/database';
import {
  BATTLE_SCENARIOS,
  DEFAULT_SCENARIO,
  calculateTeamDps,
} from '../utils/dpsEngine';
import { computeBisForUnit } from '../utils/bisEngine';
import { formatCompact } from '../utils/format';
import { ElementBadge } from '../components/Badges';
import { UnitAvatar } from '../components/UnitAvatar';
import {
  getElementLabel,
  getMutationName,
  getRarityGlowClass,
  getStarLabelLocalized,
  getTraitName,
  useI18n,
} from '../i18n/I18nContext';
import { soundEngine } from '../audio/soundEngine';

interface DpsCalculatorPageProps {
  db: NormalizedDatabase;
  calibration: CalibrationConfig;
  showRemoteImages: boolean;
  teamA: TeamSlotConfig[];
  teamB: TeamSlotConfig[];
  onChangeTeamA: (slots: TeamSlotConfig[]) => void;
  onChangeTeamB: (slots: TeamSlotConfig[]) => void;
}

const MAX_SLOTS = 6;
const ENEMY_ELEMENTS: ('Neutral' | ElementType)[] = [
  'Neutral',
  'Fire',
  'Ice',
  'Wind',
  'Earth',
  'Light',
  'Dark',
];

const SCENARIO_EN: Record<BattleScenarioId, { name: string; shortLabel: string; description: string }> = {
  neutral: {
    name: 'Standard / Infinite Tower / Guild Raid',
    shortLabel: 'Standard',
    description: 'No stage penalties. Elemental advantage grants +50% DMG.',
  },
  zone13_dungeon: {
    name: 'Zone 13 — Dungeon',
    shortLabel: 'Zone 13 (-20% Crit)',
    description: 'Active gimmick: -20% Crit Chance to all units.',
  },
  zone18_invisible_empire: {
    name: 'Zone 18 — Invisible Empire',
    shortLabel: 'Zone 18 (-20% Mag)',
    description: 'Active gimmick: -20% DMG to MAGICAL units.',
  },
  zone21_paradise: {
    name: 'Zone 21 — Paradise (World 2)',
    shortLabel: 'Zone 21 (-20% Phys)',
    description: 'Active gimmick: -20% DMG to PHYSICAL units.',
  },
  world_raid_crusher: {
    name: 'World Raid — Adam Smasher (Crusher)',
    shortLabel: 'World Raid Crusher',
    description:
      'Active gimmicks: 25% basic-attack miss chance, -30% DMG if same element as Crusher, +15% DMG with elemental advantage.',
  },
};

function createEmptySlot(unitId: string): TeamSlotConfig {
  return {
    id: `slot-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    unitId,
    starLevel: 5,
    mutationId: 'genius',
    trait1Id: 'instinct',
    trait2Id: 'none',
    unitUpgradeDmgPct: 0.05,
    unitUpgradeCritPct: 0.15,
    accessoryTopId: '',
    accessoryBottomId: '',
    accessoryStars: 3,
    topMainStat: 'dmg',
    bottomMainStat: 'critDmg',
    topSubStat: 'critChance',
    bottomSubStat: 'abilityCd',
    useExclusiveAccessory: true,
    useTransformation: false,
  };
}

export function DpsCalculatorPage({
  db,
  calibration,
  showRemoteImages,
  teamA,
  teamB,
  onChangeTeamA,
  onChangeTeamB,
}: DpsCalculatorPageProps) {
  const { lang, t } = useI18n();
  const [activeTeam, setActiveTeam] = useState<'A' | 'B'>('A');
  const [compareMode, setCompareMode] = useState(false);
  const [scenarioConfig, setScenarioConfig] = useState<BattleScenarioConfig>(DEFAULT_SCENARIO);

  const playableUnits = useMemo(
    () =>
      db.units
        .filter((u) => !u.archived && u.dmg > 0)
        .sort((a, b) => b.effectiveCritDps - a.effectiveCritDps),
    [db.units],
  );
  const topAccessories = useMemo(() => db.accessories.filter((a) => a.slot === 'Top'), [db.accessories]);
  const bottomAccessories = useMemo(() => db.accessories.filter((a) => a.slot === 'Bottom'), [db.accessories]);

  const summaryA = useMemo(
    () => calculateTeamDps(teamA, db, calibration, scenarioConfig),
    [teamA, db, calibration, scenarioConfig],
  );
  const summaryB = useMemo(
    () => calculateTeamDps(teamB, db, calibration, scenarioConfig),
    [teamB, db, calibration, scenarioConfig],
  );

  const currentSlots = activeTeam === 'A' ? teamA : teamB;
  const setCurrentSlots = activeTeam === 'A' ? onChangeTeamA : onChangeTeamB;
  const currentSummary = activeTeam === 'A' ? summaryA : summaryB;

  // Play soft warning SFX whenever a user change introduces a NEW cap alert
  const prevAlertSigRef = useRef<string | null>(null);
  const totalCapAlerts = useMemo(
    () => currentSummary.slots.reduce((acc, s) => acc + s.capAlerts.length, 0),
    [currentSummary.slots],
  );
  const alertSignature = useMemo(
    () => currentSummary.slots.map((s) => `${s.slotId}:${s.capAlerts.map((a) => a.code).join(',')}`).join('|'),
    [currentSummary.slots],
  );

  useEffect(() => {
    if (prevAlertSigRef.current !== null && alertSignature !== prevAlertSigRef.current && totalCapAlerts > 0) {
      soundEngine.playWarning();
    }
    prevAlertSigRef.current = alertSignature;
  }, [alertSignature, totalCapAlerts]);

  const addUnitSlot = () => {
    if (currentSlots.length >= MAX_SLOTS || playableUnits.length === 0) return;
    soundEngine.playClick();
    const nextUnit =
      playableUnits.find((u) => !currentSlots.some((s) => s.unitId === u.id)) || playableUnits[0];
    setCurrentSlots([...currentSlots, createEmptySlot(nextUnit.id)]);
  };

  const updateSlot = (slotId: string, patch: Partial<TeamSlotConfig>) => {
    setCurrentSlots(currentSlots.map((s) => (s.id === slotId ? { ...s, ...patch } : s)));
  };

  const removeSlot = (slotId: string) => {
    soundEngine.playClick();
    setCurrentSlots(currentSlots.filter((s) => s.id !== slotId));
  };

  const loadPreset = (names: string[]) => {
    soundEngine.playRngBurst('high');
    const picked = names
      .map((name) => playableUnits.find((u) => u.displayName.toLowerCase() === name.toLowerCase()))
      .filter((u): u is (typeof playableUnits)[0] => Boolean(u))
      .slice(0, MAX_SLOTS)
      .map((u) => {
        const bis = computeBisForUnit(u, db, calibration);
        const isCappedCrit =
          u.displayName === 'Saitama (Serious)' || u.displayName === 'Guts (Berserk)';
        return {
          ...createEmptySlot(u.id),
          starLevel: bis.recommendedStars,
          mutationId: bis.mutationId,
          trait1Id: bis.primaryTraitId,
          trait2Id: bis.secondaryTraitId,
          unitUpgradeCritPct: isCappedCrit ? 0 : 0.15,
          accessoryTopId: bis.recommendedTop?.id || '',
          accessoryBottomId: bis.recommendedBottom?.id || '',
          accessoryStars: 3 as const,
          topMainStat: bis.topMainStat,
          bottomMainStat: bis.bottomMainStat,
          topSubStat: bis.topSubStat,
          bottomSubStat: bis.bottomSubStat,
          useExclusiveAccessory: bis.accessoryMode === 'exclusive',
          useTransformation: Boolean(u.transformation),
        };
      });
    setCurrentSlots(picked);
  };

  const deltaPct =
    summaryA.totalEffectiveDps > 0 && summaryB.totalEffectiveDps > 0
      ? ((summaryB.totalEffectiveDps - summaryA.totalEffectiveDps) / summaryA.totalEffectiveDps) * 100
      : 0;

  const scenarioDesc =
    lang === 'es'
      ? currentSummary.scenario.description
      : SCENARIO_EN[currentSummary.scenario.id]?.description || currentSummary.scenario.description;
  const scenarioShort =
    lang === 'es'
      ? currentSummary.scenario.shortLabel
      : SCENARIO_EN[currentSummary.scenario.id]?.shortLabel || currentSummary.scenario.shortLabel;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <Calculator className="w-6 h-6 text-cyan-300" />
            {t('Calculadora DPS Exacta & Equipo de 6 Slots', 'Exact DPS Calculator & 6-Slot Team Builder')}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {t(
              'Fórmulas oficiales con Estrellas Doradas/Rainbow (1.00x–4.00x), topes reales (Saitama 50% Crit máx., Guts 0%, AbCD 50%/65%), sinergias, bonds y gimmicks de escenario.',
              'Official formulas with Gold/Rainbow Stars (1.00x–4.00x), real hard caps (Saitama 50% Crit max, Guts 0%, AbCD 50%/65%), synergies, bonds, and stage gimmicks.',
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              soundEngine.playToggle(!compareMode);
              setCompareMode((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
              compareMode
                ? 'btn-anime-cyan text-white'
                : 'bg-slate-900 border-white/15 text-slate-200 hover:border-cyan-400/50'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            {compareMode
              ? t('Ocultar Comparador A vs B', 'Hide A vs B Compare')
              : t('Comparar Equipo A vs B', 'Compare Team A vs B')}
          </button>
          <button
            onClick={() => {
              soundEngine.playChime();
              onChangeTeamB(
                teamA.map((s, i) => ({ ...s, id: `clone-b-${Date.now()}-${i}` })),
              );
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            {t('Clonar A → B', 'Clone A → B')}
          </button>
        </div>
      </div>

      {/* SCENARIO / GIMMICK & ENEMY ELEMENT BAR */}
      <section className="glass-panel rounded-2xl p-4 border-amber-400/30 space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-7">
            <label className="text-[11px] font-black uppercase text-amber-300 flex items-center gap-1.5 mb-1">
              <Flame className="w-3.5 h-3.5" />
              {t('Escenario / Gimmick de Zona o World Raid', 'Stage / Zone Gimmick or World Raid')}
            </label>
            <select
              value={scenarioConfig.scenarioId}
              onChange={(e) => {
                soundEngine.playClick();
                setScenarioConfig({
                  ...scenarioConfig,
                  scenarioId: e.target.value as BattleScenarioId,
                });
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-amber-400/40 text-xs font-bold text-white"
            >
              {BATTLE_SCENARIOS.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {lang === 'es' ? sc.name : SCENARIO_EN[sc.id]?.name || sc.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-5">
            <label className="text-[11px] font-black uppercase text-cyan-300 block mb-1">
              {t(
                'Elemento del Enemigo (Fuego>Hielo>Viento>Tierra>Fuego · Luz⇄Oscuro)',
                'Enemy Element (Fire>Ice>Wind>Earth>Fire · Light⇄Dark)',
              )}
            </label>
            <div className="flex flex-wrap gap-1">
              {ENEMY_ELEMENTS.map((el) => (
                <button
                  key={el}
                  onClick={() => {
                    soundEngine.playClick();
                    setScenarioConfig({ ...scenarioConfig, enemyElement: el });
                  }}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    scenarioConfig.enemyElement === el
                      ? 'bg-cyan-500/25 border-cyan-400 text-white shadow-sm shadow-cyan-500/30'
                      : 'bg-slate-950/70 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {getElementLabel(el, lang)}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="text-xs text-amber-100/90 bg-slate-950/65 px-3 py-2 rounded-xl border border-white/5 flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>{scenarioDesc}</span>
        </div>
      </section>

      {/* Team Selector + Meta Presets */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {(['A', 'B'] as const).map((tm) => (
            <button
              key={tm}
              onClick={() => {
                soundEngine.playClick();
                setActiveTeam(tm);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-black border transition cursor-pointer ${
                activeTeam === tm
                  ? 'btn-anime-primary text-white'
                  : 'bg-slate-950/75 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {t(`Equipo ${tm}`, `Team ${tm}`)} ({tm === 'A' ? teamA.length : teamB.length}/6)
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-400 mr-1 font-semibold">{t('Presets Meta (5★ RB):', 'Meta Presets (5★ RB):')}</span>
          {[
            {
              label: 'Solo Leveling',
              names: ['Jin-Woo (Monarch)', 'Igris', 'Beru', 'Tusk', 'Cha Hae-In', 'Kasane Teto'],
            },
            {
              label: 'Crossover UPD 15',
              names: ['Dante', 'Vergil', 'Joker (Phantom)', '2B', 'Hutao', 'Mina'],
            },
            {
              label: 'OPM (Saitama)',
              names: ['Saitama (Serious)', 'Garou (Cosmic)', 'Boros', 'Tatsumaki', 'Genos (Tanktop)', 'Hatsune Miku'],
            },
            {
              label: 'Demon Slayer',
              names: ['Tanjiro (Sun)', 'Rengoku', 'Sanemi', 'Uzui', 'Obanai', 'Shinobu'],
            },
            {
              label: 'Cyberpunk + Blue Lock',
              names: ['David (Ts)', 'Adam Smasher', 'Lucy', 'Rebecca', 'Sae', 'Rin'],
            },
          ].map((preset) => (
            <button
              key={preset.label}
              onClick={() => loadPreset(preset.names)}
              onMouseEnter={() => soundEngine.playHover()}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-fuchsia-500/20 border border-white/10 hover:border-fuchsia-400/50 text-slate-200 font-semibold transition cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Totals */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-panel rounded-2xl p-5 border-cyan-400/35">
          <div className="text-xs font-black uppercase text-cyan-300">
            {t(`DPS Total Efectivo (Equipo ${activeTeam})`, `Total Effective DPS (Team ${activeTeam})`)}
          </div>
          <div className="text-3xl font-black text-white mt-1 font-mono">
            {formatCompact(currentSummary.totalEffectiveDps)}
            <span className="text-sm font-semibold text-slate-400"> /s</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {t('Sin Crits:', 'Raw DPS:')} {formatCompact(currentSummary.totalRawDps)}/s · {scenarioShort}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 border-rose-400/35">
          <div className="text-xs font-black uppercase text-rose-300">
            {t('DPS Total vs. Jefes (Post-Crítico)', 'Total Boss DPS (Post-Crit)')}
          </div>
          <div className="text-3xl font-black text-rose-200 mt-1 font-mono">
            {formatCompact(currentSummary.totalBossDps)}
            <span className="text-sm font-semibold text-slate-400"> /s</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            {t(
              'Aplica Despertado (+35%) y Pirate Set (+10%) tras el crítico',
              'Applies Awakened (+35%) & Pirate Set (+10%) after crits',
            )}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 border-fuchsia-400/35">
          <div className="text-xs font-black uppercase text-fuchsia-300">
            {compareMode
              ? t('Diferencia Equipo B vs. A', 'Team B vs. Team A Delta')
              : t('Sinergias, Bonds & Alertas', 'Synergies, Bonds & Alerts')}
          </div>
          {compareMode ? (
            <>
              <div
                className={`text-3xl font-black mt-1 font-mono ${
                  deltaPct > 0 ? 'text-emerald-300' : deltaPct < 0 ? 'text-rose-300' : 'text-slate-200'
                }`}
              >
                {deltaPct >= 0 ? '+' : ''}
                {deltaPct.toFixed(1)}%
              </div>
              <div className="text-[11px] text-slate-400 mt-1 font-mono">
                A: {formatCompact(summaryA.totalEffectiveDps)}/s · B: {formatCompact(summaryB.totalEffectiveDps)}/s
              </div>
            </>
          ) : (
            <>
              <div className="text-2xl font-black text-fuchsia-200 mt-1">
                {currentSummary.synergies.filter((s) => s.active).length} {t('Sinergias', 'Synergies')} ·{' '}
                {currentSummary.bonds.length} Bonds
              </div>
              <div className="text-[11px] text-slate-400 mt-1 flex flex-wrap items-center gap-1.5">
                <span>
                  {t('Auras:', 'Auras:')} +{Math.round(currentSummary.teamDmgBonusPct * 100)}% ATK
                  {currentSummary.teamSpaReductionPct > 0 && ` · -${Math.round(currentSummary.teamSpaReductionPct * 100)}% SPA`}
                  {currentSummary.teamAtkSpeedBonusPct > 0 && ` · +${Math.round(currentSummary.teamAtkSpeedBonusPct * 100)}% Spd`}
                  {currentSummary.teamCritChanceBonus > 0 && ` · +${Math.round(currentSummary.teamCritChanceBonus * 100)}% Crit`}
                </span>
                {totalCapAlerts > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/45 text-amber-200 font-bold text-[10px]">
                    ⚠ {totalCapAlerts} {t('Aviso(s) de Tope', 'Cap Alert(s)')}
                  </span>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Team Slots Editor */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black uppercase tracking-wider text-slate-200">
            {t(`Formación Equipo ${activeTeam}`, `Team ${activeTeam} Lineup`)} ({currentSlots.length}/{MAX_SLOTS})
          </h2>
          <button
            disabled={currentSlots.length >= MAX_SLOTS}
            onClick={addUnitSlot}
            className="btn-anime-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-white text-xs font-black cursor-pointer disabled:opacity-40"
          >
            <Plus className="w-4 h-4" />
            {t('Añadir Unidad', 'Add Unit')}
          </button>
        </div>

        {currentSlots.length === 0 ? (
          <div className="glass-panel rounded-2xl p-10 text-center space-y-3">
            <p className="text-sm text-slate-300">
              {t(`Tu Equipo ${activeTeam} está vacío.`, `Team ${activeTeam} is empty.`)}
            </p>
            <p className="text-xs text-slate-400">
              {t(
                'Pulsa Añadir Unidad o elige uno de los Presets Meta arriba.',
                'Click Add Unit or choose one of the Meta Presets above.',
              )}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {currentSlots.map((slot, idx) => {
              const res = currentSummary.slots.find((r) => r.slotId === slot.id);
              const unit = res?.unit;
              const hasExclusive = Boolean(unit?.exclusiveAccessoryId);
              const hasTransform = Boolean(unit?.transformation);
              const isGutsBerserk = unit?.displayName === 'Guts (Berserk)';
              const isRainbow = slot.starLevel >= 6;
              const sharePct =
                res && currentSummary.totalEffectiveDps > 0
                  ? (res.effectiveCritDps / currentSummary.totalEffectiveDps) * 100
                  : 0;

              return (
                <div
                  key={slot.id}
                  className={`glass-panel rounded-2xl p-4 space-y-3 ${
                    isRainbow
                      ? 'rarity-card-rainbow'
                      : unit
                        ? getRarityGlowClass(unit.rarity)
                        : ''
                  }`}
                >
                  {/* Slot Top Row */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <UnitAvatar
                        key={unit?.id || slot.id}
                        name={unit?.displayName || '?'}
                        imageUrl={unit?.imageUrl}
                        element={unit?.element}
                        showRemoteImages={showRemoteImages}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-black text-slate-400">SLOT #{idx + 1}</span>
                          {unit && <ElementBadge element={unit.element} />}
                          {isRainbow && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded font-black rainbow-shimmer text-slate-950">
                              {getStarLabelLocalized(slot.starLevel, lang)}
                            </span>
                          )}
                          {res?.threeStarUnlocked && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200 font-bold border border-amber-400/35">
                              3★ ON
                            </span>
                          )}
                        </div>
                        <select
                          value={slot.unitId}
                          onChange={(e) => {
                            soundEngine.playClick();
                            const nextUnitId = e.target.value;
                            const nextUnit = playableUnits.find((u) => u.id === nextUnitId);
                            const patch: Partial<TeamSlotConfig> = {
                              unitId: nextUnitId,
                              useTransformation: false,
                            };
                            if (nextUnit?.displayName === 'Guts (Berserk)') {
                              const berserkTop = topAccessories.find((a) =>
                                a.setName?.toLowerCase().includes('berserker'),
                              );
                              const berserkBot = bottomAccessories.find((a) =>
                                a.setName?.toLowerCase().includes('berserker'),
                              );
                              patch.accessoryTopId = berserkTop?.id || '';
                              patch.accessoryBottomId = berserkBot?.id || '';
                              patch.topMainStat = 'dmg';
                              patch.bottomMainStat = 'cdr';
                              patch.topSubStat = 'abilityCd';
                              patch.bottomSubStat = 'dotDmg';
                            }
                            updateSlot(slot.id, patch);
                          }}
                          className="mt-1 w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-white/15 text-xs font-bold text-white"
                        >
                          {playableUnits.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.displayName} ("{u.alias}") — {u.rarity} · {formatCompact(u.effectiveCritDps)} DPS
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <button
                      onClick={() => removeSlot(slot.id)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                      title={t('Quitar slot', 'Remove slot')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Core Modifiers */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                    <label className="space-y-1">
                      <span className="text-slate-400">{t('Estrellas', 'Stars')}</span>
                      <select
                        value={slot.starLevel}
                        onChange={(e) => {
                          soundEngine.playClick();
                          updateSlot(slot.id, { starLevel: parseInt(e.target.value, 10) });
                        }}
                        className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-slate-100"
                      >
                        {calibration.starMultipliers.map((mult, st) => (
                          <option key={st} value={st}>
                            {getStarLabelLocalized(st, lang)} ({mult.toFixed(2)}x)
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="text-slate-400">{t('Mutación', 'Mutation')}</span>
                      <select
                        value={slot.mutationId}
                        onChange={(e) => {
                          soundEngine.playClick();
                          updateSlot(slot.id, { mutationId: e.target.value });
                        }}
                        className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-slate-100"
                      >
                        {calibration.mutations.map((m) => (
                          <option key={m.id} value={m.id}>
                            {getMutationName(m, lang)} (x{m.dmgMult.toFixed(1)})
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="text-slate-400">{t('Rasgo 1', 'Trait 1')}</span>
                      <select
                        value={slot.trait1Id}
                        onChange={(e) => {
                          soundEngine.playClick();
                          updateSlot(slot.id, { trait1Id: e.target.value });
                        }}
                        className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-slate-100"
                      >
                        {calibration.traits.map((tr) => (
                          <option key={tr.id} value={tr.id}>
                            {getTraitName(tr, lang)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="text-slate-400">{t('Rasgo 2 (Doble)', 'Trait 2 (Double)')}</span>
                      <select
                        value={slot.trait2Id}
                        onChange={(e) => {
                          soundEngine.playClick();
                          updateSlot(slot.id, { trait2Id: e.target.value });
                        }}
                        className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-slate-100"
                      >
                        {calibration.traits.map((tr) => (
                          <option key={tr.id} value={tr.id}>
                            {tr.id === 'none' ? t('Ninguno', 'None') : getTraitName(tr, lang)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Unit Upgrades + Accessory Stars */}
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <label className="space-y-1">
                      <span className="text-slate-400">{t('Mejora DMG (0–5%)', 'DMG Upgrade (0–5%)')}</span>
                      <input
                        type="number"
                        min={0}
                        max={5}
                        step={1}
                        value={Math.round((slot.unitUpgradeDmgPct ?? 0.05) * 100)}
                        onChange={(e) =>
                          updateSlot(slot.id, {
                            unitUpgradeDmgPct: Math.min(5, Math.max(0, parseFloat(e.target.value) || 0)) / 100,
                          })
                        }
                        className="w-full px-2 py-1 rounded-lg bg-slate-950 border border-white/10 text-white font-mono"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">{t('Mejora Crit (0–15%)', 'Crit Upgrade (0–15%)')}</span>
                      <input
                        type="number"
                        min={0}
                        max={15}
                        step={1}
                        value={Math.round((slot.unitUpgradeCritPct ?? 0.15) * 100)}
                        onChange={(e) =>
                          updateSlot(slot.id, {
                            unitUpgradeCritPct: Math.min(15, Math.max(0, parseFloat(e.target.value) || 0)) / 100,
                          })
                        }
                        className="w-full px-2 py-1 rounded-lg bg-slate-950 border border-white/10 text-white font-mono"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400">{t('Estrellas Acc.', 'Acc. Stars')}</span>
                      <select
                        disabled={slot.useExclusiveAccessory && hasExclusive}
                        value={slot.accessoryStars}
                        onChange={(e) => {
                          soundEngine.playClick();
                          updateSlot(slot.id, { accessoryStars: parseInt(e.target.value, 10) as 1 | 2 | 3 });
                        }}
                        className="w-full px-2 py-1 rounded-lg bg-slate-950 border border-white/10 text-slate-100 disabled:opacity-40"
                      >
                        <option value={1}>1★ (5%)</option>
                        <option value={2}>2★ (10%)</option>
                        <option value={3}>3★ (15%)</option>
                      </select>
                    </label>
                  </div>

                  {/* Top & Bottom Accessories */}
                  {!(slot.useExclusiveAccessory && hasExclusive) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2 rounded-xl bg-slate-950/60 border border-white/5 space-y-1.5">
                        {isGutsBerserk ? (
                          <div className="px-2 py-1 rounded bg-rose-500/15 border border-rose-400/35 text-rose-200 font-semibold">
                            Top: Berserker Helmet ({t('Bloqueado', 'Locked')})
                          </div>
                        ) : (
                          <select
                            value={slot.accessoryTopId}
                            onChange={(e) => {
                              soundEngine.playClick();
                              updateSlot(slot.id, { accessoryTopId: e.target.value });
                            }}
                            className="w-full px-2 py-1 rounded bg-slate-900 border border-white/10 text-slate-100"
                          >
                            <option value="">Top: {t('Ninguno', 'None')}</option>
                            {topAccessories.map((a) => (
                              <option key={a.id} value={a.id}>
                                Top: {a.name} ({a.setName})
                              </option>
                            ))}
                          </select>
                        )}
                        {(isGutsBerserk || slot.accessoryTopId) && (
                          <div className="grid grid-cols-2 gap-1">
                            <select
                              value={slot.topMainStat || 'dmg'}
                              onChange={(e) =>
                                updateSlot(slot.id, { topMainStat: e.target.value as AccessoryMainStat })
                              }
                              className="px-1.5 py-1 rounded bg-slate-950 border border-white/10 text-[10px] text-cyan-200"
                            >
                              <option value="dmg">Main: DMG</option>
                              <option value="critDmg">Main: Crit DMG</option>
                              <option value="cdr">Main: SPA CDR</option>
                            </select>
                            <select
                              value={slot.topSubStat || 'critChance'}
                              onChange={(e) =>
                                updateSlot(slot.id, { topSubStat: e.target.value as AccessorySubStat })
                              }
                              className="px-1.5 py-1 rounded bg-slate-950 border border-white/10 text-[10px] text-amber-200"
                            >
                              <option value="critChance">Sub: Crit %</option>
                              <option value="abilityCd">Sub: Ability CD</option>
                              <option value="dotDmg">Sub: DOT DMG</option>
                            </select>
                          </div>
                        )}
                      </div>

                      <div className="p-2 rounded-xl bg-slate-950/60 border border-white/5 space-y-1.5">
                        {isGutsBerserk ? (
                          <div className="px-2 py-1 rounded bg-rose-500/15 border border-rose-400/35 text-rose-200 font-semibold">
                            Bot: Berserker Armor ({t('Bloqueado', 'Locked')})
                          </div>
                        ) : (
                          <select
                            value={slot.accessoryBottomId}
                            onChange={(e) => {
                              soundEngine.playClick();
                              updateSlot(slot.id, { accessoryBottomId: e.target.value });
                            }}
                            className="w-full px-2 py-1 rounded bg-slate-900 border border-white/10 text-slate-100"
                          >
                            <option value="">Bottom: {t('Ninguno', 'None')}</option>
                            {bottomAccessories.map((a) => (
                              <option key={a.id} value={a.id}>
                                Bot: {a.name} ({a.setName})
                              </option>
                            ))}
                          </select>
                        )}
                        {(isGutsBerserk || slot.accessoryBottomId) && (
                          <div className="grid grid-cols-2 gap-1">
                            <select
                              value={slot.bottomMainStat || 'critDmg'}
                              onChange={(e) =>
                                updateSlot(slot.id, { bottomMainStat: e.target.value as AccessoryMainStat })
                              }
                              className="px-1.5 py-1 rounded bg-slate-950 border border-white/10 text-[10px] text-cyan-200"
                            >
                              <option value="dmg">Main: DMG</option>
                              <option value="critDmg">Main: Crit DMG</option>
                              <option value="cdr">Main: SPA CDR</option>
                            </select>
                            <select
                              value={slot.bottomSubStat || 'abilityCd'}
                              onChange={(e) =>
                                updateSlot(slot.id, { bottomSubStat: e.target.value as AccessorySubStat })
                              }
                              className="px-1.5 py-1 rounded bg-slate-950 border border-white/10 text-[10px] text-amber-200"
                            >
                              <option value="critChance">Sub: Crit %</option>
                              <option value="abilityCd">Sub: Ability CD</option>
                              <option value="dotDmg">Sub: DOT DMG</option>
                            </select>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {(hasExclusive || hasTransform) && (
                    <div className="flex flex-wrap gap-3 text-xs pt-0.5">
                      {hasExclusive && (
                        <label className="inline-flex items-center gap-1.5 text-amber-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={slot.useExclusiveAccessory}
                            onChange={(e) => {
                              soundEngine.playToggle(e.target.checked);
                              updateSlot(slot.id, { useExclusiveAccessory: e.target.checked });
                            }}
                            className="accent-amber-400"
                          />
                          <Shield className="w-3.5 h-3.5" />
                          {t('Usar Reliquia Exclusiva', 'Use Exclusive Relic')}
                        </label>
                      )}
                      {hasTransform && (
                        <label className="inline-flex items-center gap-1.5 text-violet-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={slot.useTransformation}
                            onChange={(e) => {
                              soundEngine.playToggle(e.target.checked);
                              updateSlot(slot.id, { useTransformation: e.target.checked });
                            }}
                            className="accent-violet-400"
                          />
                          <Zap className="w-3.5 h-3.5" />
                          {t('Transformación', 'Transformation')} ({unit?.transformation?.name})
                        </label>
                      )}
                    </div>
                  )}

                  {/* Detailed Slot Telemetry + Cap Alerts */}
                  {res && (
                    <div className="p-3 rounded-xl bg-slate-950/85 border border-white/10 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-400 font-mono">
                          <span>
                            DMG <strong className="text-white">{formatCompact(res.finalDmg)}</strong>
                          </span>
                          <span>
                            SPA <strong className="text-cyan-300">{res.finalSpa.toFixed(2)}s</strong>
                          </span>
                          <span>
                            Crit{' '}
                            <strong
                              className={
                                res.critCap < 1
                                  ? 'text-rose-300'
                                  : 'text-amber-300'
                              }
                            >
                              {Math.round(res.finalCritChance * 100)}%
                              {res.critCap < 1 ? `/${Math.round(res.critCap * 100)}%` : ''}
                            </strong>{' '}
                            (x{res.critMultiplier.toFixed(2)})
                          </span>
                          <span>
                            AbCD <strong className="text-violet-300">{Math.round(res.abilityCdr * 100)}%</strong>
                          </span>
                          {res.bossDmgBonus > 0 && (
                            <span>
                              Boss <strong className="text-rose-300">+{Math.round(res.bossDmgBonus * 100)}%</strong>
                            </span>
                          )}
                        </div>
                        <div className="text-right">
                          <div className="font-black text-cyan-300 text-sm font-mono">
                            {res.nonAttacking
                              ? t('0 DPS (No ataca)', '0 DPS (Non-attacker)')
                              : `${formatCompact(res.effectiveCritDps)} DPS (${sharePct.toFixed(1)}%)`}
                          </div>
                          {!res.nonAttacking && res.bossDmgBonus > 0 && (
                            <div className="text-[10px] font-bold text-rose-300 font-mono">
                              vs Boss: {formatCompact(res.bossDps)}/s
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-fuchsia-500 to-cyan-400"
                          style={{ width: `${Math.min(100, sharePct)}%` }}
                        />
                      </div>

                      {/* Cap / Limit Warning Box */}
                      {res.capAlerts.length > 0 && (
                        <div className="p-2.5 rounded-lg bg-amber-500/12 border border-amber-400/45 text-[11px] text-amber-100 space-y-1">
                          {res.capAlerts.map((alert) => (
                            <div key={alert.code} className="flex items-start gap-1.5">
                              <ShieldAlert className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                              <span>{lang === 'es' ? alert.es : alert.en}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {(res.exclusiveActive ||
                        res.setBonusActive ||
                        res.passiveNotes.length > 0 ||
                        res.scenarioNotes.length > 0) && (
                        <div className="flex flex-wrap gap-1.5 text-[10px]">
                          {(res.exclusiveActive || res.setBonusActive) && (
                            <span
                              className={`px-2 py-0.5 rounded border ${
                                (res.setBonusActive || '').includes('Inactivo') ||
                                (res.setBonusActive || '').includes('Sin efecto')
                                  ? 'bg-amber-500/15 text-amber-200 border-amber-400/35'
                                  : 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                              }`}
                            >
                              {res.exclusiveActive || res.setBonusActive}
                            </span>
                          )}
                          {res.passiveNotes.map((pn, i) => (
                            <span
                              key={`p-${i}`}
                              className="px-2 py-0.5 rounded border bg-violet-500/15 text-violet-200 border-violet-400/30"
                            >
                              {pn}
                            </span>
                          ))}
                          {res.scenarioNotes.map((n, i) => (
                            <span
                              key={i}
                              className={`px-2 py-0.5 rounded border ${
                                n.includes('+')
                                  ? 'bg-cyan-500/15 text-cyan-200 border-cyan-400/30'
                                  : 'bg-rose-500/15 text-rose-200 border-rose-400/30'
                              }`}
                            >
                              {n}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Synergies, Bonds & Team Auras Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="glass-panel rounded-2xl p-4 space-y-2.5">
          <h3 className="text-xs font-black uppercase text-indigo-300 flex items-center gap-1.5">
            <Users className="w-4 h-4" />
            {t('Sinergias de Facción (3+ Únicas)', 'Faction Synergies (3+ Unique)')}
          </h3>
          {currentSummary.synergies.length === 0 ? (
            <p className="text-xs text-slate-500">
              {t(
                'Añade al menos 2 unidades de la misma facción para ver sinergias.',
                'Add at least 2 units from the same faction to track synergies.',
              )}
            </p>
          ) : (
            currentSummary.synergies.map((s) => (
              <div
                key={s.faction}
                className={`p-2.5 rounded-xl border text-xs ${
                  s.active
                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-100'
                    : 'bg-slate-950/70 border-white/10 text-slate-400'
                }`}
              >
                <div className="font-bold">{s.summary}</div>
                <div className="text-[11px] opacity-80 mt-0.5">{s.units.join(' · ')}</div>
              </div>
            ))
          )}
        </div>

        <div className="glass-panel rounded-2xl p-4 space-y-2.5">
          <h3 className="text-xs font-black uppercase text-rose-300 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            {t('Bonds Activos', 'Active Bonds')} ({currentSummary.bonds.length})
          </h3>
          {currentSummary.bonds.length === 0 ? (
            <p className="text-xs text-slate-500">
              {t(
                'Combina parejas con Bond (ej. Rimuru+Diablo, Jin-Woo+Igris/Beru, Rin+Sae, Frieren+Himmel, David+Smasher).',
                'Pair Bond partners (e.g., Rimuru+Diablo, Jin-Woo+Igris/Beru, Rin+Sae, Frieren+Himmel, David+Smasher).',
              )}
            </p>
          ) : (
            currentSummary.bonds.map((b) => (
              <div key={b.pair} className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-400/30 text-xs">
                <div className="font-bold text-rose-200">{b.pair}</div>
                <div className="text-[11px] text-slate-300 mt-0.5">{b.effect}</div>
              </div>
            ))
          )}
        </div>

        <div className="glass-panel rounded-2xl p-4 space-y-2.5">
          <h3 className="text-xs font-black uppercase text-amber-300 flex items-center gap-1.5">
            <Zap className="w-4 h-4" />
            {t('Auras y Buffs de Equipo Aplicados', 'Active Team Auras & Buffs')}
          </h3>
          {currentSummary.teamBuffNotes.length === 0 ? (
            <p className="text-xs text-slate-500">
              {t(
                'Ningún buffer global en el equipo (Miku, Teto, Megumin, Aqua, Kazuma, Ness, Griffith Light, Joker).',
                'No global team buffer active (Miku, Teto, Megumin, Aqua, Kazuma, Ness, Griffith Light, Joker).',
              )}
            </p>
          ) : (
            <ul className="space-y-1.5 text-xs text-amber-100">
              {currentSummary.teamBuffNotes.map((n, i) => (
                <li key={i} className="p-2 rounded-lg bg-amber-500/10 border border-amber-400/25">
                  {n}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
