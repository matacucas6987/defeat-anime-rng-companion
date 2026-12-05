import { useMemo, useState } from 'react';
import {
  Dices,
  Plus,
  Minus,
  Trash2,
  RotateCcw,
  CheckCircle2,
  ListChecks,
  Sparkles,
  Zap,
} from 'lucide-react';
import type {
  CrusherKillSpeedBonus,
  EvolutionChecklistEntry,
  NormalizedDatabase,
  RngTrackerItem,
} from '../types/database';
import { calcCumulativeRng, formatDropRate, runsForTargetChance } from '../utils/format';
import { useI18n } from '../i18n/I18nContext';
import { soundEngine } from '../audio/soundEngine';

interface RngTrackerPageProps {
  db: NormalizedDatabase;
  trackers: RngTrackerItem[];
  checklists: EvolutionChecklistEntry[];
  onUpdateTrackers: (items: RngTrackerItem[]) => void;
  onUpdateChecklists: (entries: EvolutionChecklistEntry[]) => void;
  onNotify?: (msg: string) => void;
  embedded?: boolean;
}

interface PresetDropOption {
  key: string;
  label: string;
  sourceName: string;
  dropRatePct: number;
}

export function RngTrackerPage({
  db,
  trackers,
  checklists,
  onUpdateTrackers,
  onUpdateChecklists,
  onNotify,
  embedded = false,
}: RngTrackerPageProps) {
  const { t } = useI18n();
  const [selectedPresetKey, setSelectedPresetKey] = useState('');
  const [customLabel, setCustomLabel] = useState('');
  const [customSource, setCustomSource] = useState('');
  const [customRate, setCustomRate] = useState('0.05');
  const [x2Default, setX2Default] = useState(false);
  const [crusherSpeedDefault, setCrusherSpeedDefault] = useState<CrusherKillSpeedBonus>(0);
  const [lastSimMsg, setLastSimMsg] = useState<Record<string, { hit: boolean; text: string }>>({});

  const [selectedEvoUnitId, setSelectedEvoUnitId] = useState('');

  const dropPresets = useMemo<PresetDropOption[]>(() => {
    const out: PresetDropOption[] = [];
    for (const z of db.zones) {
      for (const d of z.drops) {
        out.push({
          key: `zone-${z.id}-${d.itemName}`,
          label: d.itemName,
          sourceName: z.name,
          dropRatePct: d.dropRatePct,
        });
      }
    }
    for (const m of db.tower.materialDrops) {
      if (m.dropRatePct !== undefined) {
        out.push({
          key: `tower-${m.materialName}`,
          label: m.materialName,
          sourceName: `Infinite Tower (${m.note})`,
          dropRatePct: m.dropRatePct,
        });
      }
    }
    for (const m of db.materials) {
      for (const s of m.sources) {
        if (s.type !== 'Zone' && s.dropRatePct !== undefined) {
          out.push({
            key: `mat-${m.id}-${s.name}`,
            label: m.name,
            sourceName: s.name,
            dropRatePct: s.dropRatePct,
          });
        }
      }
    }
    for (const acc of db.accessories) {
      if (/12\.5%/i.test(acc.obtainNote)) {
        out.push({
          key: `acc-${acc.id}`,
          label: acc.name,
          sourceName: 'Night City World Raid (Crusher)',
          dropRatePct: 12.5,
        });
      }
    }
    return out;
  }, [db]);

  const evoUnits = useMemo(
    () =>
      db.units
        .filter((u) => !u.archived && (u.evolutionMaterials.length > 0 || u.evolvesFromId))
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [db.units],
  );

  const addTracker = () => {
    let label = customLabel.trim();
    let sourceName = customSource.trim() || t('Farmeo personalizado', 'Custom farming');
    let dropRatePct = parseFloat(customRate);

    if (selectedPresetKey) {
      const preset = dropPresets.find((p) => p.key === selectedPresetKey);
      if (preset) {
        label = preset.label;
        sourceName = preset.sourceName;
        dropRatePct = preset.dropRatePct;
      }
    }

    if (!label || !Number.isFinite(dropRatePct) || dropRatePct <= 0) return;

    soundEngine.playChime();
    const item: RngTrackerItem = {
      id: `rng-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      sourceName,
      dropRatePct,
      runs: 0,
      x2DropsActive: x2Default,
      crusherSpeedBonusPct: crusherSpeedDefault,
      targetQuantity: 1,
      obtainedCount: 0,
      createdAt: new Date().toISOString(),
    };
    onUpdateTrackers([item, ...trackers]);
    setSelectedPresetKey('');
    setCustomLabel('');
    setCustomSource('');
  };

  const adjustRuns = (id: string, delta: number) => {
    soundEngine.playClick();
    onUpdateTrackers(
      trackers.map((item) => (item.id === id ? { ...item, runs: Math.max(0, item.runs + delta) } : item)),
    );
  };

  const simulateDrop = (item: RngTrackerItem, effRate: number, rolls = 1) => {
    let hits = 0;
    for (let i = 0; i < rolls; i++) {
      if (Math.random() * 100 < effRate) hits++;
    }
    const nextRuns = item.runs + rolls;
    onUpdateTrackers(
      trackers.map((x) =>
        x.id === item.id
          ? { ...x, runs: nextRuns, obtainedCount: x.obtainedCount + hits }
          : x,
      ),
    );
    if (hits > 0) {
      soundEngine.playRngBurst('cosmic');
      const msg = t(
        `¡DROP CONSEGUIDO! +${hits} × ${item.label} en ${rolls} intento(s)!`,
        `DROP HIT! +${hits} × ${item.label} in ${rolls} roll(s)!`,
      );
      setLastSimMsg((prev) => ({ ...prev, [item.id]: { hit: true, text: msg } }));
      onNotify?.(msg);
    } else {
      soundEngine.playClick();
      setLastSimMsg((prev) => ({
        ...prev,
        [item.id]: {
          hit: false,
          text: t(
            `Sin suerte tras +${rolls} intento(s) (total: ${nextRuns})`,
            `No drop after +${rolls} roll(s) (total: ${nextRuns})`,
          ),
        },
      }));
    }
  };

  const addEvoChecklist = () => {
    const unit = evoUnits.find((u) => u.id === selectedEvoUnitId);
    if (!unit) return;
    soundEngine.playChime();
    const baseUnit = unit.evolvesFromId ? db.units.find((u) => u.id === unit.evolvesFromId) : undefined;
    const materials: EvolutionChecklistEntry['materials'] = [];
    if (baseUnit) {
      materials.push({
        name: t(
          `Copias de ${baseUnit.displayName} (misma mutación)`,
          `Copies of ${baseUnit.displayName} (same mutation)`,
        ),
        needed: 2,
        owned: 0,
      });
    }
    for (const m of unit.evolutionMaterials) {
      materials.push({
        name: m.name,
        materialId: m.materialId,
        needed: /essence/i.test(m.name) ? 10 : 1,
        owned: 0,
      });
    }
    if (materials.length === 0) {
      materials.push({
        name: t('Materiales requeridos de evolución', 'Required evolution materials'),
        needed: 1,
        owned: 0,
      });
    }
    const entry: EvolutionChecklistEntry = {
      id: `evo-${Date.now()}`,
      targetUnitId: unit.id,
      targetUnitName: `${unit.displayName} ("${unit.alias}")`,
      materials,
      createdAt: new Date().toISOString(),
    };
    onUpdateChecklists([entry, ...checklists]);
    setSelectedEvoUnitId('');
  };

  return (
    <div className="space-y-6">
      {!embedded && (
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <Dices className="w-6 h-6 text-violet-300" />
            {t('Rastreador de Farmeo RNG & Progreso de Evoluciones', 'RNG Drop Tracker & Evolution Progress')}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {t(
              'Cuenta tus runs/kills, simula drops en vivo y calcula probabilidad acumulada 1 - (1 - p)^n.',
              'Track runs/kills, simulate live drops, and compute cumulative drop probability 1 - (1 - p)^n.',
            )}
          </p>
        </div>
      )}

      {/* Add New RNG Tracker */}
      <section className="glass-panel rounded-2xl p-5 space-y-4 border-violet-400/30">
        <h2 className="text-sm font-black uppercase text-violet-300 flex items-center gap-1.5">
          <Dices className="w-4 h-4" />
          {t('Nuevo Rastreador / Simulador de Drop', 'New RNG Drop Tracker / Simulator')}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
          <div className="md:col-span-5">
            <label className="text-slate-400 block mb-1">
              {t('Elegir drop real del Trello (Zonas / Raids / Tower)', 'Pick official Trello drop (Zones / Raids / Tower)')}
            </label>
            <select
              value={selectedPresetKey}
              onChange={(e) => {
                soundEngine.playClick();
                setSelectedPresetKey(e.target.value);
                const found = dropPresets.find((p) => p.key === e.target.value);
                if (found) {
                  setCustomLabel(found.label);
                  setCustomSource(found.sourceName);
                  setCustomRate(String(found.dropRatePct));
                }
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-slate-100"
            >
              <option value="">
                {t('-- Personalizado o selecciona un drop del Trello --', '-- Custom or pick a Trello drop --')}
              </option>
              {dropPresets.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label} — {p.sourceName} ({formatDropRate(p.dropRatePct)})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label className="text-slate-400 block mb-1">{t('Objetivo (Ítem / Unidad)', 'Target (Item / Unit)')}</label>
            <input
              value={customLabel}
              onChange={(e) => {
                setSelectedPresetKey('');
                setCustomLabel(e.target.value);
              }}
              placeholder={t("Ej. Maine's Arm / Beru", "e.g. Maine's Arm / Beru")}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-white"
            />
          </div>

          <div className="md:col-span-2">
            <label className="text-slate-400 block mb-1">{t('Prob. Drop p (%)', 'Drop Rate p (%)')}</label>
            <input
              type="number"
              step="0.01"
              min="0.0001"
              max="100"
              value={customRate}
              onChange={(e) => {
                setSelectedPresetKey('');
                setCustomRate(e.target.value);
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-white font-mono"
            />
          </div>

          <div className="md:col-span-2 flex flex-col justify-end">
            <button
              onClick={addTracker}
              className="btn-anime-primary w-full py-2 px-3 rounded-xl text-white font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {t('Crear Tracker', 'Create Tracker')}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <label className="inline-flex items-center gap-2 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={x2Default}
              onChange={(e) => {
                soundEngine.playToggle(e.target.checked);
                setX2Default(e.target.checked);
              }}
              className="accent-violet-400"
            />
            Gamepass <strong>x2 Drops</strong> (×2)
          </label>

          <label className="inline-flex items-center gap-2 text-amber-200">
            <span>{t('World Raid Crusher — Bono Velocidad:', 'World Raid Crusher — Kill-Speed Bonus:')}</span>
            <select
              value={crusherSpeedDefault}
              onChange={(e) => {
                soundEngine.playClick();
                setCrusherSpeedDefault(parseInt(e.target.value, 10) as CrusherKillSpeedBonus);
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-950 border border-amber-400/35 text-xs text-amber-100"
            >
              <option value={0}>{t('Sin bono (0%)', 'No bonus (0%)')}</option>
              <option value={5}>&lt; 9 min (+5% drop)</option>
              <option value={10}>&lt; 6 min (+10% drop)</option>
              <option value={25}>&lt; 3 min (+25% drop)</option>
            </select>
          </label>
        </div>
      </section>

      {/* Active Trackers List */}
      <section className="space-y-3">
        {trackers.length === 0 ? (
          <div className="glass-panel rounded-2xl p-8 text-center text-xs text-slate-400">
            {t(
              'Aún no tienes rastreadores activos. Selecciona un drop arriba o envíalo desde Zonas/Materiales.',
              'No active trackers yet. Select a Trello drop above or send one from Zones/Materials.',
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {trackers.map((item) => {
              const speedBonus = item.crusherSpeedBonusPct || 0;
              const effRate = Math.min(
                100,
                item.dropRatePct * (item.x2DropsActive ? 2 : 1) * (1 + speedBonus / 100),
              );
              const cumProb = calcCumulativeRng(effRate, item.runs);
              const dryProb = 1 - cumProb;
              const r50 = runsForTargetChance(effRate, 0.5);
              const r90 = runsForTargetChance(effRate, 0.9);
              const r99 = runsForTargetChance(effRate, 0.99);
              const simState = lastSimMsg[item.id];

              return (
                <div
                  key={item.id}
                  className={`glass-panel rounded-2xl p-5 space-y-4 ${
                    simState?.hit ? 'rarity-card-rainbow' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-black text-base text-white">{item.label}</h3>
                        {item.obtainedCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 text-[10px] font-black">
                            ✓ {item.obtainedCount}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400">
                        {item.sourceName} · Base{' '}
                        <span className="font-mono text-emerald-300">{formatDropRate(item.dropRatePct)}</span>
                        {(item.x2DropsActive || speedBonus > 0) && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold text-[10px]">
                            {t('Efectivo', 'Effective')} → {formatDropRate(effRate)}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      <select
                        value={speedBonus}
                        onChange={(e) => {
                          soundEngine.playClick();
                          onUpdateTrackers(
                            trackers.map((x) =>
                              x.id === item.id
                                ? {
                                    ...x,
                                    crusherSpeedBonusPct: parseInt(e.target.value, 10) as CrusherKillSpeedBonus,
                                  }
                                : x,
                            ),
                          );
                        }}
                        title="World Raid Crusher Kill-Speed Bonus"
                        className={`px-1.5 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                          speedBonus > 0
                            ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                            : 'bg-slate-900 border-white/10 text-slate-400'
                        }`}
                      >
                        <option value={0}>Speed 0%</option>
                        <option value={5}>&lt;9m (+5%)</option>
                        <option value={10}>&lt;6m (+10%)</option>
                        <option value={25}>&lt;3m (+25%)</option>
                      </select>
                      <button
                        onClick={() => {
                          soundEngine.playToggle(!item.x2DropsActive);
                          onUpdateTrackers(
                            trackers.map((x) =>
                              x.id === item.id ? { ...x, x2DropsActive: !x.x2DropsActive } : x,
                            ),
                          );
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                          item.x2DropsActive
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-slate-900 border-white/10 text-slate-400'
                        }`}
                      >
                        x2 Drops
                      </button>
                      <button
                        onClick={() => {
                          soundEngine.playClick();
                          onUpdateTrackers(
                            trackers.map((x) => (x.id === item.id ? { ...x, runs: 0, obtainedCount: 0 } : x)),
                          );
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                        title={t('Reiniciar contador', 'Reset counter')}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          soundEngine.playClick();
                          onUpdateTrackers(trackers.filter((x) => x.id !== item.id));
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        title={t('Eliminar tracker', 'Delete tracker')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Interactive Drop Simulator Bar */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => simulateDrop(item, effRate, 1)}
                      className="btn-anime-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-white text-xs font-black cursor-pointer"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      {t('Simular Drop (x1)', 'Simulate Drop (x1)')}
                    </button>
                    <button
                      onClick={() => simulateDrop(item, effRate, 10)}
                      className="btn-anime-cyan inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-white text-xs font-black cursor-pointer"
                    >
                      <Dices className="w-3.5 h-3.5" />
                      {t('Simular x10', 'Roll x10')}
                    </button>
                    <button
                      onClick={() => simulateDrop(item, effRate, 100)}
                      className="btn-anime-amber inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-slate-950 text-xs font-black cursor-pointer"
                    >
                      x100
                    </button>
                  </div>

                  {simState && (
                    <div
                      className={`text-xs font-bold px-3 py-2 rounded-xl border ${
                        simState.hit
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                          : 'bg-slate-950/75 border-white/10 text-slate-300'
                      }`}
                    >
                      {simState.text}
                    </div>
                  )}

                  {/* Counter Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-950/75 border border-white/10">
                    <div>
                      <div className="text-[10px] uppercase text-slate-400">{t('Intentos / Kills (n)', 'Runs / Kills (n)')}</div>
                      <input
                        type="number"
                        min={0}
                        value={item.runs}
                        onChange={(e) =>
                          onUpdateTrackers(
                            trackers.map((x) =>
                              x.id === item.id ? { ...x, runs: Math.max(0, parseInt(e.target.value, 10) || 0) } : x,
                            ),
                          )
                        }
                        className="w-28 bg-transparent text-2xl font-black font-mono text-white focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        onClick={() => adjustRuns(item.id, -1)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      {[1, 5, 10, 50, 100].map((inc) => (
                        <button
                          key={inc}
                          onClick={() => adjustRuns(item.id, inc)}
                          className="px-2.5 py-1.5 rounded-lg bg-violet-500/20 hover:bg-violet-500/35 border border-violet-400/35 text-violet-100 text-xs font-bold cursor-pointer"
                        >
                          +{inc}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Cumulative Probability Gauge */}
                  <div className="space-y-2">
                    <div className="flex items-end justify-between">
                      <div>
                        <div className="text-[10px] uppercase text-slate-400">
                          {t('Probabilidad Acumulada de obtenerlo', 'Cumulative Drop Chance')}
                        </div>
                        <div className="text-2xl font-black text-emerald-300 font-mono">
                          {(cumProb * 100).toFixed(2)}%
                        </div>
                      </div>
                      <div className="text-right text-[11px] text-slate-400">
                        {t('Prob. de seguir sin drop:', 'Dry streak chance:')}{' '}
                        <span className="font-mono text-rose-300 font-bold">
                          {(dryProb * 100).toFixed(2)}%
                        </span>
                      </div>
                    </div>

                    <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-emerald-400 transition-all duration-200"
                        style={{ width: `${Math.min(100, cumProb * 100)}%` }}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center text-[11px] pt-1">
                      <div className="p-2 rounded-lg bg-slate-950/65 border border-white/5">
                        <div className="text-slate-500">{t('Para 50%', 'For 50%')}</div>
                        <div className="font-mono font-bold text-white">{r50.toLocaleString()} runs</div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-950/65 border border-white/5">
                        <div className="text-slate-500">{t('Para 90%', 'For 90%')}</div>
                        <div className="font-mono font-bold text-amber-300">{r90.toLocaleString()} runs</div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-950/65 border border-white/5">
                        <div className="text-slate-500">{t('Para 99%', 'For 99%')}</div>
                        <div className="font-mono font-bold text-rose-300">{r99.toLocaleString()} runs</div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* EVOLUTION MATERIALS CHECKLIST */}
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <ListChecks className="w-5 h-5 text-emerald-300" />
              {t('Lista de Progreso de Materiales para Evoluciones', 'Evolution Materials Progress Checklist')}
            </h2>
            <p className="text-xs text-slate-400">
              {t(
                'Lleva el inventario offline de los materiales que te faltan para completar tus evoluciones.',
                'Track your offline inventory of materials needed to complete craftable evolutions.',
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={selectedEvoUnitId}
              onChange={(e) => setSelectedEvoUnitId(e.target.value)}
              className="px-3 py-2 rounded-xl bg-slate-950 border border-white/10 text-xs text-slate-100"
            >
              <option value="">{t('Elegir unidad a evolucionar...', 'Choose unit to evolve...')}</option>
              {evoUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName} ("{u.alias}") — {u.rarity}
                </option>
              ))}
            </select>
            <button
              disabled={!selectedEvoUnitId}
              onClick={addEvoChecklist}
              className="btn-anime-emerald px-3.5 py-2 rounded-xl text-slate-950 text-xs font-black cursor-pointer disabled:opacity-40 inline-flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {t('Añadir', 'Add')}
            </button>
          </div>
        </div>

        {checklists.length === 0 ? (
          <div className="p-6 rounded-xl bg-slate-950/60 border border-white/5 text-center text-xs text-slate-400">
            {t(
              'Aún no tienes evoluciones en progreso. Elige una unidad arriba o pulsa Rastrear Evolución en Unidades & BiS.',
              'No evolution checklists yet. Pick a unit above or click Track Evolution in Units & BiS.',
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {checklists.map((cl) => {
              const totalNeeded = cl.materials.reduce((a, m) => a + m.needed, 0);
              const totalOwned = cl.materials.reduce((a, m) => a + Math.min(m.owned, m.needed), 0);
              const pct = totalNeeded > 0 ? Math.round((totalOwned / totalNeeded) * 100) : 0;

              return (
                <div key={cl.id} className="p-4 rounded-xl bg-slate-950/75 border border-white/10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-sm text-white flex items-center gap-2">
                      {pct >= 100 && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                      {cl.targetUnitName}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-emerald-300">{pct}%</span>
                      <button
                        onClick={() => {
                          soundEngine.playClick();
                          onUpdateChecklists(checklists.filter((x) => x.id !== cl.id));
                        }}
                        className="text-slate-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="space-y-2">
                    {cl.materials.map((m, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-2 text-xs p-2 rounded-lg bg-slate-900/80 border border-white/5"
                      >
                        <span className={m.owned >= m.needed ? 'line-through text-emerald-300' : 'text-slate-200'}>
                          {m.name}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0 font-mono">
                          <button
                            onClick={() => {
                              soundEngine.playClick();
                              onUpdateChecklists(
                                checklists.map((x) =>
                                  x.id !== cl.id
                                    ? x
                                    : {
                                        ...x,
                                        materials: x.materials.map((mat, i) =>
                                          i === idx ? { ...mat, owned: Math.max(0, mat.owned - 1) } : mat,
                                        ),
                                      },
                                ),
                              );
                            }}
                            className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 cursor-pointer"
                          >
                            -
                          </button>
                          <span className="text-white">{m.owned} /</span>
                          <input
                            type="number"
                            min={1}
                            value={m.needed}
                            onChange={(e) =>
                              onUpdateChecklists(
                                checklists.map((x) =>
                                  x.id !== cl.id
                                    ? x
                                    : {
                                        ...x,
                                        materials: x.materials.map((mat, i) =>
                                          i === idx
                                            ? { ...mat, needed: Math.max(1, parseInt(e.target.value, 10) || 1) }
                                            : mat,
                                        ),
                                      },
                                ),
                              )
                            }
                            className="w-12 px-1 py-0.5 rounded bg-slate-950 border border-white/10 text-center text-slate-200"
                          />
                          <button
                            onClick={() => {
                              soundEngine.playClick();
                              onUpdateChecklists(
                                checklists.map((x) =>
                                  x.id !== cl.id
                                    ? x
                                    : {
                                        ...x,
                                        materials: x.materials.map((mat, i) =>
                                          i === idx ? { ...mat, owned: mat.owned + 1 } : mat,
                                        ),
                                      },
                                ),
                              );
                            }}
                            className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
