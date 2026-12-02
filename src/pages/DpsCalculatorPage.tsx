import { useMemo, useState } from 'react';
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
  getStarLabel,
} from '../utils/dpsEngine';
import { formatCompact } from '../utils/format';
import { ElementBadge } from '../components/Badges';
import { UnitAvatar } from '../components/UnitAvatar';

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

  const addUnitSlot = () => {
    if (currentSlots.length >= MAX_SLOTS || playableUnits.length === 0) return;
    const nextUnit =
      playableUnits.find((u) => !currentSlots.some((s) => s.unitId === u.id)) || playableUnits[0];
    setCurrentSlots([...currentSlots, createEmptySlot(nextUnit.id)]);
  };

  const updateSlot = (slotId: string, patch: Partial<TeamSlotConfig>) => {
    setCurrentSlots(currentSlots.map((s) => (s.id === slotId ? { ...s, ...patch } : s)));
  };

  const removeSlot = (slotId: string) => {
    setCurrentSlots(currentSlots.filter((s) => s.id !== slotId));
  };

  const loadPreset = (names: string[]) => {
    const picked = names
      .map((name) => playableUnits.find((u) => u.displayName.toLowerCase() === name.toLowerCase()))
      .filter((u): u is (typeof playableUnits)[0] => Boolean(u))
      .slice(0, MAX_SLOTS)
      .map((u) => ({
        ...createEmptySlot(u.id),
        starLevel: 10,
        mutationId: u.roleTags.includes('Summoner') ? 'honored' : 'genius',
        trait1Id: u.roleTags.includes('Boss Killer') ? 'instinct' : 'psychic',
        trait2Id: u.roleTags.includes('Boss Killer') ? 'awakened' : 'instinct',
      }));
    setCurrentSlots(picked);
  };

  const deltaPct =
    summaryA.totalEffectiveDps > 0 && summaryB.totalEffectiveDps > 0
      ? ((summaryB.totalEffectiveDps - summaryA.totalEffectiveDps) / summaryA.totalEffectiveDps) * 100
      : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <Calculator className="w-6 h-6 text-cyan-300" />
            Calculadora de DPS Exacta & Gimmicks de Escenario
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Fórmulas oficiales del juego: Estrellas Doradas/Rainbow (1.00x–4.00x), Mutaciones exactas, Rasgos, Streetkid x1.1, Berserker 0% Crit, Ventaja Elemental (+50%) y Gimmicks de Zonas / World Raid Crusher.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setCompareMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
              compareMode
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : 'bg-slate-900 border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            {compareMode ? 'Ocultar Comparador A vs B' : 'Comparar Equipo A vs B'}
          </button>
          <button
            onClick={() => onChangeTeamB(teamA.map((s) => ({ ...s, id: `${s.id}-b` })))}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            Clonar A → B
          </button>
        </div>
      </div>

      {/* SCENARIO / GIMMICK & ENEMY ELEMENT BAR */}
      <section className="glass-panel rounded-2xl p-4 border-amber-400/25 space-y-3">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-7">
            <label className="text-[11px] font-bold uppercase text-amber-300 flex items-center gap-1.5 mb-1">
              <Flame className="w-3.5 h-3.5" />
              Escenario / Gimmick de Zona o World Raid
            </label>
            <select
              value={scenarioConfig.scenarioId}
              onChange={(e) =>
                setScenarioConfig({
                  ...scenarioConfig,
                  scenarioId: e.target.value as BattleScenarioId,
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-amber-400/35 text-xs font-bold text-white"
            >
              {BATTLE_SCENARIOS.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-5">
            <label className="text-[11px] font-bold uppercase text-cyan-300 block mb-1">
              Elemento del Enemigo (Ventaja: Fuego&gt;Hielo&gt;Viento&gt;Tierra&gt;Fuego · Luz⇄Oscuro)
            </label>
            <div className="flex flex-wrap gap-1">
              {ENEMY_ELEMENTS.map((el) => (
                <button
                  key={el}
                  onClick={() => setScenarioConfig({ ...scenarioConfig, enemyElement: el })}
                  className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    scenarioConfig.enemyElement === el
                      ? 'bg-cyan-500/25 border-cyan-400 text-white'
                      : 'bg-slate-950/70 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {el === 'Neutral' ? 'Neutral' : el}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="text-xs text-amber-100/90 bg-slate-950/60 px-3 py-2 rounded-xl border border-white/5 flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>{currentSummary.scenario.description}</span>
        </div>
      </section>

      {/* Team Selector + Presets */}
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {(['A', 'B'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setActiveTeam(t)}
              className={`px-4 py-2 rounded-xl text-xs font-black border transition cursor-pointer ${
                activeTeam === t
                  ? 'bg-gradient-to-r from-fuchsia-600/35 to-indigo-600/25 border-fuchsia-400 text-white'
                  : 'bg-slate-950/70 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              Editando Equipo {t} ({t === 'A' ? teamA.length : teamB.length}/6)
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-400 mr-1">Presets Meta (5★ Rainbow):</span>
          <button
            onClick={() =>
              loadPreset(['Jin-Woo (Monarch)', 'Igris', 'Beru', 'Tusk', 'Cha Hae-In', 'Kasane Teto'])
            }
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 cursor-pointer"
          >
            Solo Leveling
          </button>
          <button
            onClick={() => loadPreset(['Dante', 'Vergil', 'Joker', '2B', 'Hutao', 'Mina'])}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 cursor-pointer"
          >
            Crossover UPD 15
          </button>
          <button
            onClick={() => loadPreset(['Tanjiro', 'Rengoku', 'Sanemi', 'Uzui', 'Obanai', 'Shinobu'])}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 cursor-pointer"
          >
            Demon Slayer
          </button>
          <button
            onClick={() => loadPreset(['David (Ts)', 'Adam Smasher', 'Lucy', 'Rebecca', 'Sae', 'Rin'])}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 cursor-pointer"
          >
            Cyberpunk + Blue Lock
          </button>
        </div>
      </div>

      {/* Live Totals */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-panel rounded-2xl p-5 border-cyan-400/25">
          <div className="text-xs font-bold uppercase text-cyan-300">
            DPS Total Efectivo (Equipo {activeTeam})
          </div>
          <div className="text-3xl font-black text-white mt-1">
            {formatCompact(currentSummary.totalEffectiveDps)}
            <span className="text-sm font-semibold text-slate-400"> /s</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            DPS sin Crits: {formatCompact(currentSummary.totalRawDps)}/s · Escenario: {currentSummary.scenario.shortLabel}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 border-rose-400/25">
          <div className="text-xs font-bold uppercase text-rose-300">
            DPS Total vs. Bosses (Post-Crítico)
          </div>
          <div className="text-3xl font-black text-rose-200 mt-1">
            {formatCompact(currentSummary.totalBossDps)}
            <span className="text-sm font-semibold text-slate-400"> /s</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            Aplica Despertado (+35%) y Pirate Set (+10%) después del crítico
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 border-fuchsia-400/25">
          <div className="text-xs font-bold uppercase text-fuchsia-300">
            {compareMode ? 'Diferencia Equipo B vs. A' : 'Sinergias & Bonds Activos'}
          </div>
          {compareMode ? (
            <>
              <div
                className={`text-3xl font-black mt-1 ${
                  deltaPct > 0 ? 'text-emerald-300' : deltaPct < 0 ? 'text-rose-300' : 'text-slate-200'
                }`}
              >
                {deltaPct >= 0 ? '+' : ''}
                {deltaPct.toFixed(1)}%
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                A: {formatCompact(summaryA.totalEffectiveDps)}/s · B: {formatCompact(summaryB.totalEffectiveDps)}/s
              </div>
            </>
          ) : (
            <>
              <div className="text-3xl font-black text-fuchsia-200 mt-1">
                {currentSummary.synergies.filter((s) => s.active).length} Sinergias ·{' '}
                {currentSummary.bonds.length} Bonds
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Auras: +{Math.round(currentSummary.teamDmgBonusPct * 100)}% ATK · -
                {Math.round(currentSummary.teamSpaReductionPct * 100)}% SPA · +
                {Math.round(currentSummary.teamCritChanceBonus * 100)}% Crit
              </div>
            </>
          )}
        </div>
      </div>

      {/* Team Slots Editor */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black uppercase tracking-wider text-slate-200">
            Formación Equipo {activeTeam} ({currentSlots.length}/{MAX_SLOTS})
          </h2>
          <button
            disabled={currentSlots.length >= MAX_SLOTS}
            onClick={addUnitSlot}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-indigo-600 hover:from-fuchsia-500 hover:to-indigo-500 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
          >
            <Plus className="w-4 h-4" />
            Añadir Unidad
          </button>
        </div>

        {currentSlots.length === 0 ? (
          <div className="glass-panel rounded-2xl p-10 text-center space-y-3">
            <p className="text-sm text-slate-300">Tu Equipo {activeTeam} está vacío.</p>
            <p className="text-xs text-slate-400">
              Pulsa <strong>Añadir Unidad</strong> o elige uno de los <strong>Presets Meta</strong> arriba.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {currentSlots.map((slot, idx) => {
              const res = currentSummary.slots.find((r) => r.slotId === slot.id);
              const unit = res?.unit;
              const hasExclusive = Boolean(unit?.exclusiveAccessoryId);
              const hasTransform = Boolean(unit?.transformation);
              const sharePct =
                res && currentSummary.totalEffectiveDps > 0
                  ? (res.effectiveCritDps / currentSummary.totalEffectiveDps) * 100
                  : 0;

              return (
                <div key={slot.id} className="glass-panel rounded-2xl p-4 space-y-3">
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
                          <span className="text-[10px] font-bold text-slate-500">SLOT #{idx + 1}</span>
                          {unit && <ElementBadge element={unit.element} />}
                          {res?.threeStarUnlocked && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">
                              3★ Pasiva ON
                            </span>
                          )}
                        </div>
                        <select
                          value={slot.unitId}
                          onChange={(e) => updateSlot(slot.id, { unitId: e.target.value })}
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
                      title="Quitar slot"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Core Modifiers */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                    <label className="space-y-1">
                      <span className="text-slate-400">Estrellas</span>
                      <select
                        value={slot.starLevel}
                        onChange={(e) => updateSlot(slot.id, { starLevel: parseInt(e.target.value, 10) })}
                        className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-slate-100"
                      >
                        {calibration.starMultipliers.map((mult, st) => (
                          <option key={st} value={st}>
                            {getStarLabel(st)} ({mult.toFixed(2)}x)
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="text-slate-400">Mutación</span>
                      <select
                        value={slot.mutationId}
                        onChange={(e) => updateSlot(slot.id, { mutationId: e.target.value })}
                        className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-slate-100"
                      >
                        {calibration.mutations.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} (x{m.dmgMult.toFixed(1)})
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="text-slate-400">Rasgo Principal</span>
                      <select
                        value={slot.trait1Id}
                        onChange={(e) => updateSlot(slot.id, { trait1Id: e.target.value })}
                        className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-slate-100"
                      >
                        {calibration.traits.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1">
                      <span className="text-slate-400">2º Rasgo (Doble)</span>
                      <select
                        value={slot.trait2Id}
                        onChange={(e) => updateSlot(slot.id, { trait2Id: e.target.value })}
                        className="w-full px-2 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-slate-100"
                      >
                        {calibration.traits.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.id === 'none' ? 'Ninguno' : t.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {/* Mejoras de Unidad (0-5% DMG, 0-15% Crit) + Calidad Acc */}
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <label className="space-y-1">
                      <span className="text-slate-400">Mejora Unidad DMG (0–5%)</span>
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
                      <span className="text-slate-400">Mejora Crit (0–15%)</span>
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
                      <span className="text-slate-400">Estrellas Acc.</span>
                      <select
                        disabled={slot.useExclusiveAccessory && hasExclusive}
                        value={slot.accessoryStars}
                        onChange={(e) =>
                          updateSlot(slot.id, { accessoryStars: parseInt(e.target.value, 10) as 1 | 2 | 3 })
                        }
                        className="w-full px-2 py-1 rounded-lg bg-slate-950 border border-white/10 text-slate-100 disabled:opacity-40"
                      >
                        <option value={1}>1★ (5%)</option>
                        <option value={2}>2★ (10%)</option>
                        <option value={3}>3★ (15%)</option>
                      </select>
                    </label>
                  </div>

                  {/* Top & Bottom Accessories + Main/Sub Rolls */}
                  {!(slot.useExclusiveAccessory && hasExclusive) && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2 rounded-xl bg-slate-950/60 border border-white/5 space-y-1.5">
                        <select
                          value={slot.accessoryTopId}
                          onChange={(e) => updateSlot(slot.id, { accessoryTopId: e.target.value })}
                          className="w-full px-2 py-1 rounded bg-slate-900 border border-white/10 text-slate-100"
                        >
                          <option value="">Top: Ninguno</option>
                          {topAccessories.map((a) => (
                            <option key={a.id} value={a.id}>
                              Top: {a.name} ({a.setName})
                            </option>
                          ))}
                        </select>
                        {slot.accessoryTopId && (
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
                        <select
                          value={slot.accessoryBottomId}
                          onChange={(e) => updateSlot(slot.id, { accessoryBottomId: e.target.value })}
                          className="w-full px-2 py-1 rounded bg-slate-900 border border-white/10 text-slate-100"
                        >
                          <option value="">Bottom: Ninguno</option>
                          {bottomAccessories.map((a) => (
                            <option key={a.id} value={a.id}>
                              Bot: {a.name} ({a.setName})
                            </option>
                          ))}
                        </select>
                        {slot.accessoryBottomId && (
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
                            onChange={(e) => updateSlot(slot.id, { useExclusiveAccessory: e.target.checked })}
                            className="accent-amber-400"
                          />
                          <Shield className="w-3.5 h-3.5" />
                          Usar Reliquia Exclusiva
                        </label>
                      )}
                      {hasTransform && (
                        <label className="inline-flex items-center gap-1.5 text-violet-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={slot.useTransformation}
                            onChange={(e) => updateSlot(slot.id, { useTransformation: e.target.checked })}
                            className="accent-violet-400"
                          />
                          <Zap className="w-3.5 h-3.5" />
                          Transformación ({unit?.transformation?.name})
                        </label>
                      )}
                    </div>
                  )}

                  {/* Detailed Slot Telemetry */}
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
                            Crit <strong className="text-amber-300">{Math.round(res.finalCritChance * 100)}%</strong> (x
                            {res.critMultiplier.toFixed(2)})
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
                          <div className="font-black text-cyan-300 text-sm">
                            {formatCompact(res.effectiveCritDps)} DPS ({sharePct.toFixed(1)}%)
                          </div>
                          {res.bossDmgBonus > 0 && (
                            <div className="text-[10px] font-bold text-rose-300">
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

                      {(res.exclusiveActive || res.setBonusActive || res.scenarioNotes.length > 0) && (
                        <div className="flex flex-wrap gap-1.5 text-[10px]">
                          {(res.exclusiveActive || res.setBonusActive) && (
                            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
                              {res.exclusiveActive || res.setBonusActive}
                            </span>
                          )}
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
            Sinergias de Facción (3+ Únicas)
          </h3>
          {currentSummary.synergies.length === 0 ? (
            <p className="text-xs text-slate-500">Añade al menos 2 unidades de la misma facción para ver sinergias.</p>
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
            Bonds Activos ({currentSummary.bonds.length})
          </h3>
          {currentSummary.bonds.length === 0 ? (
            <p className="text-xs text-slate-500">
              Combina parejas con Bond (ej. Rimuru+Diablo, Jin-Woo+Igris/Beru, Rin+Sae, Frieren+Himmel, David+Smasher).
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
            Auras y Buffs de Equipo Aplicados
          </h3>
          {currentSummary.teamBuffNotes.length === 0 ? (
            <p className="text-xs text-slate-500">
              Ningún buffer global en el equipo (Miku, Teto, Megumin, Aqua, Kazuma, Ness, Griffith Light, Joker).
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
