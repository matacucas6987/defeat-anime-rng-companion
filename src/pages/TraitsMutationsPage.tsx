import { useState } from 'react';
import {
  Sparkles,
  Sliders,
  RotateCcw,
  Star,
  Layers,
  ShieldCheck,
  Trophy,
  CloudLightning,
  Dices,
} from 'lucide-react';
import type { CalibrationConfig, NormalizedDatabase } from '../types/database';
import {
  DEFAULT_CALIBRATION,
  DEFAULT_LIMIT_BREAK_TIERS,
  DOUBLE_TRAIT_COMBOS,
} from '../data/traitsAndMutations';
import { TierBadge } from '../components/Badges';

interface TraitsMutationsPageProps {
  db: NormalizedDatabase;
  calibration: CalibrationConfig;
  onUpdateCalibration: (next: CalibrationConfig) => void;
}

export function TraitsMutationsPage({
  calibration,
  onUpdateCalibration,
}: TraitsMutationsPageProps) {
  const [editMode, setEditMode] = useState(false);
  const [tierSort, setTierSort] = useState<'boss' | 'aoe' | 'spa'>('boss');

  const tierOrder: Record<string, number> = { 'S+': 5, S: 4, A: 3, B: 2, C: 1 };
  const playableTraits = calibration.traits.filter((t) => t.id !== 'none');

  const sortedTraits = [...playableTraits].sort((a, b) => {
    if (tierSort === 'boss')
      return tierOrder[b.bossTier] - tierOrder[a.bossTier] || b.bossDmgBonus - a.bossDmgBonus || b.spaReduction - a.spaReduction;
    if (tierSort === 'aoe')
      return tierOrder[b.aoeTier] - tierOrder[a.aoeTier] || b.spaReduction - a.spaReduction;
    return b.spaReduction - a.spaReduction || b.critChanceBonus - a.critChanceBonus;
  });

  const weatherMutations = calibration.mutations
    .filter((m) => m.sourceGroup === 'Weather')
    .sort((a, b) => b.rank - a.rank);
  const rollMutations = calibration.mutations
    .filter((m) => m.sourceGroup === 'From Rolling')
    .sort((a, b) => b.rank - a.rank);

  const updateMutationField = (
    id: string,
    field: 'dmgMult' | 'attackSpeedMult' | 'critChanceBonus' | 'critDmgMult' | 'abilityCdBonus',
    value: number,
  ) => {
    if (Number.isNaN(value)) return;
    onUpdateCalibration({
      ...calibration,
      mutations: calibration.mutations.map((m) => (m.id === id ? { ...m, [field]: value } : m)),
    });
  };

  const updateTraitField = (
    id: string,
    field: 'spaReduction' | 'critChanceBonus' | 'critDmgBonus' | 'abilityCdReduction' | 'bossDmgBonus',
    value: number,
  ) => {
    if (Number.isNaN(value)) return;
    onUpdateCalibration({
      ...calibration,
      traits: calibration.traits.map((t) => (t.id === id ? { ...t, [field]: value } : t)),
    });
  };

  const updateStarMult = (index: number, value: number) => {
    if (Number.isNaN(value)) return;
    const next = [...calibration.starMultipliers];
    next[index] = value;
    onUpdateCalibration({ ...calibration, starMultipliers: next });
  };

  const renderMutationCard = (m: CalibrationConfig['mutations'][number]) => (
    <div
      key={m.id}
      className="p-4 rounded-xl bg-slate-950/75 border border-white/10 space-y-2.5 relative overflow-hidden"
    >
      <div className="absolute top-0 inset-x-0 h-1" style={{ backgroundColor: m.color }} />
      <div className="flex items-center justify-between gap-2">
        <div className="font-black text-base" style={{ color: m.color }}>
          {m.name}
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/5 text-slate-300 border border-white/10">
          +{Math.round((m.dmgMult - 1) * 100)}% DMG (x{m.dmgMult.toFixed(1)})
        </span>
      </div>

      <p className="text-[11px] text-slate-400 leading-relaxed">{m.description}</p>

      {editMode ? (
        <div className="grid grid-cols-2 gap-1.5 text-[11px] pt-1">
          <label className="space-y-0.5">
            <span className="text-slate-400">DMG Mult</span>
            <input
              type="number"
              step="0.1"
              value={m.dmgMult}
              onChange={(e) => updateMutationField(m.id, 'dmgMult', parseFloat(e.target.value))}
              className="w-full px-1.5 py-1 rounded bg-slate-900 border border-amber-400/40 text-white font-mono"
            />
          </label>
          <label className="space-y-0.5">
            <span className="text-slate-400">ATK Spd Mult</span>
            <input
              type="number"
              step="0.05"
              value={m.attackSpeedMult}
              onChange={(e) => updateMutationField(m.id, 'attackSpeedMult', parseFloat(e.target.value))}
              className="w-full px-1.5 py-1 rounded bg-slate-900 border border-amber-400/40 text-white font-mono"
            />
          </label>
          <label className="space-y-0.5">
            <span className="text-slate-400">Crit +dec</span>
            <input
              type="number"
              step="0.05"
              value={m.critChanceBonus}
              onChange={(e) => updateMutationField(m.id, 'critChanceBonus', parseFloat(e.target.value))}
              className="w-full px-1.5 py-1 rounded bg-slate-900 border border-amber-400/40 text-white font-mono"
            />
          </label>
          <label className="space-y-0.5">
            <span className="text-slate-400">Crit Mult</span>
            <input
              type="number"
              step="0.05"
              value={m.critDmgMult}
              onChange={(e) => updateMutationField(m.id, 'critDmgMult', parseFloat(e.target.value))}
              className="w-full px-1.5 py-1 rounded bg-slate-900 border border-amber-400/40 text-white font-mono"
            />
          </label>
        </div>
      ) : (
        <div className="flex flex-wrap gap-1.5 pt-1 text-[11px] font-mono">
          <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-bold">
            DMG x{m.dmgMult.toFixed(1)}
          </span>
          {m.attackSpeedMult > 1 && (
            <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-400/30">
              ATK Spd x{m.attackSpeedMult.toFixed(2)}
            </span>
          )}
          {m.critChanceBonus > 0 && (
            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/30">
              +{Math.round(m.critChanceBonus * 100)}% Crit
            </span>
          )}
          {m.critDmgMult > 1 && (
            <span className="px-2 py-0.5 rounded bg-fuchsia-500/15 text-fuchsia-200 border border-fuchsia-400/30">
              Crit Final x{m.critDmgMult.toFixed(2)}
            </span>
          )}
          {m.abilityCdBonus > 0 && (
            <span className="px-2 py-0.5 rounded bg-violet-500/20 text-violet-200 border border-violet-400/35">
              -{Math.round(m.abilityCdBonus * 100)}% Ability CD (ignora cap 50%)
            </span>
          )}
          {m.sellValueMult > 1 && (
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
              Sell Value x{m.sellValueMult.toFixed(1)}
            </span>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-amber-300" />
            Enciclopedia Oficial de Mutaciones, Rasgos y Estrellas
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Tablas y fórmulas exactas del parche actual: Weather/Rolling Mutations, 9 Rasgos oficiales, Doble Trait y escala completa Doradas (0★–5★) + Rainbow (1★–5★).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setEditMode((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
              editMode
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-slate-900 border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            {editMode ? 'Finalizar Edición' : 'Ajustar para Futuro Parche'}
          </button>
          {editMode && (
            <button
              onClick={() => onUpdateCalibration(DEFAULT_CALIBRATION)}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restaurar Oficiales
            </button>
          )}
        </div>
      </div>

      {/* Official Formula Banner */}
      <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 text-xs text-emerald-100 flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
        <div className="space-y-1">
          <div>
            <strong>Fórmulas oficiales exactas activas:</strong> Daño multiplicativo · Ventaja elemental{' '}
            <code className="px-1 py-0.5 rounded bg-emerald-950 text-emerald-200">+50%</code> (Fuego &gt; Hielo &gt; Viento &gt; Tierra &gt; Fuego · Luz ⇄ Oscuro) · Crit Multiplier{' '}
            <code className="px-1 py-0.5 rounded bg-emerald-950 text-emerald-200">(1 + 0.25 + Rasgo + Acc + Buffs) × Mult_Mutación</code> · Boss DMG aplicado después de críticos · Ability CDR{' '}
            <code className="px-1 py-0.5 rounded bg-emerald-950 text-emerald-200">min(50%, Rasgo + SubStat) + Mutación</code> (tope total <strong>65%</strong>).
          </div>
        </div>
      </div>

      {/* MUTATIONS SECTION */}
      <section className="glass-panel rounded-2xl p-5 space-y-5">
        <div>
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <CloudLightning className="w-5 h-5 text-cyan-300" />
            Mutaciones de Weather ({weatherMutations.length})
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Los Weathers aparecen cada <code className="px-1 rounded bg-slate-800 text-cyan-200">xx:00, xx:15, xx:30, xx:45</code>. Las 3 mutaciones top otorgan <strong>+200% DMG (x3.0)</strong> con especializaciones distintas (Velocidad, Crítico Final o Ability CD).
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {weatherMutations.map(renderMutationCard)}
        </div>

        <div className="pt-2 border-t border-white/10 space-y-3">
          <h3 className="text-sm font-black text-amber-200 flex items-center gap-2">
            <Dices className="w-4 h-4" />
            Mutaciones From Rolling ({rollMutations.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {rollMutations.map(renderMutationCard)}
          </div>
        </div>
      </section>

      {/* TRAITS TIER LIST (BOSS VS AOE) */}
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-fuchsia-300" />
              Rasgos Oficiales (Traits) — Boss DPS vs. AoE / Infinite
            </h2>
            <p className="text-xs text-slate-400">
              Estadísticas exactas de los 9 rasgos del juego. El SPA se aplica multiplicativamente y el Boss DMG se multiplica después del crítico.
            </p>
          </div>
          <div className="flex gap-1.5 text-xs">
            {[
              { id: 'boss' as const, label: 'Orden: Boss DPS' },
              { id: 'aoe' as const, label: 'Orden: AoE / Infinite' },
              { id: 'spa' as const, label: 'Orden: -SPA%' },
            ].map((s) => (
              <button
                key={s.id}
                onClick={() => setTierSort(s.id)}
                className={`px-2.5 py-1.5 rounded-lg font-semibold border cursor-pointer ${
                  tierSort === s.id
                    ? 'bg-fuchsia-500/25 border-fuchsia-400 text-white'
                    : 'bg-slate-950/60 border-white/10 text-slate-400'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px]">
              <tr>
                <th className="px-3 py-3">Rasgo</th>
                <th className="px-3 py-3 text-center">Boss Tier</th>
                <th className="px-3 py-3 text-center">AoE Tier</th>
                <th className="px-3 py-3">SPA</th>
                <th className="px-3 py-3">Crit Chance</th>
                <th className="px-3 py-3">Crit Damage</th>
                <th className="px-3 py-3">Ability CD</th>
                <th className="px-3 py-3">Boss DMG</th>
                <th className="px-3 py-3">Ideal Para</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {sortedTraits.map((t) => (
                <tr key={t.id} className="hover:bg-white/5">
                  <td className="px-3 py-3">
                    <div className="font-bold text-white">{t.name}</div>
                    <div className="text-[10px] text-fuchsia-300">{t.rarity}</div>
                  </td>
                  <td className="px-3 py-3 text-center">
                    <TierBadge tier={t.bossTier} />
                  </td>
                  <td className="px-3 py-3 text-center">
                    <TierBadge tier={t.aoeTier} />
                  </td>
                  <td className="px-3 py-3 font-mono font-bold text-cyan-300">
                    {editMode ? (
                      <input
                        type="number"
                        step="0.05"
                        value={t.spaReduction}
                        onChange={(e) => updateTraitField(t.id, 'spaReduction', parseFloat(e.target.value))}
                        className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-amber-400/40 text-white"
                      />
                    ) : t.spaReduction > 0 ? (
                      `-${Math.round(t.spaReduction * 100)}%`
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-3 py-3 font-mono font-bold text-amber-300">
                    {editMode ? (
                      <input
                        type="number"
                        step="0.05"
                        value={t.critChanceBonus}
                        onChange={(e) => updateTraitField(t.id, 'critChanceBonus', parseFloat(e.target.value))}
                        className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-amber-400/40 text-white"
                      />
                    ) : t.critChanceBonus > 0 ? (
                      `+${Math.round(t.critChanceBonus * 100)}%`
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-3 py-3 font-mono font-bold text-fuchsia-300">
                    {editMode ? (
                      <input
                        type="number"
                        step="0.05"
                        value={t.critDmgBonus}
                        onChange={(e) => updateTraitField(t.id, 'critDmgBonus', parseFloat(e.target.value))}
                        className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-amber-400/40 text-white"
                      />
                    ) : t.critDmgBonus > 0 ? (
                      `+${Math.round(t.critDmgBonus * 100)}%`
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-3 py-3 font-mono font-bold text-violet-300">
                    {editMode ? (
                      <input
                        type="number"
                        step="0.05"
                        value={t.abilityCdReduction}
                        onChange={(e) => updateTraitField(t.id, 'abilityCdReduction', parseFloat(e.target.value))}
                        className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-amber-400/40 text-white"
                      />
                    ) : t.abilityCdReduction > 0 ? (
                      `-${Math.round(t.abilityCdReduction * 100)}%`
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-3 py-3 font-mono font-bold text-rose-300">
                    {editMode ? (
                      <input
                        type="number"
                        step="0.05"
                        value={t.bossDmgBonus}
                        onChange={(e) => updateTraitField(t.id, 'bossDmgBonus', parseFloat(e.target.value))}
                        className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-amber-400/40 text-white"
                      />
                    ) : t.bossDmgBonus > 0 ? (
                      `+${Math.round(t.bossDmgBonus * 100)}%`
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-3 py-3 text-slate-300 max-w-xs">{t.bestFor}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* DOUBLE TRAIT COMBOS + OFFICIAL 11-TIER STAR SCALING */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-6 glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-cyan-300" />
              Mejores Combos de Doble Trait
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {DOUBLE_TRAIT_COMBOS.map((combo) => {
              const tA = calibration.traits.find((t) => t.id === combo.traitAId);
              const tB = calibration.traits.find((t) => t.id === combo.traitBId);
              const eff = calibration.doubleTraitSecondaryEfficiency;
              const spaFactor =
                tA && tB ? (1 - tA.spaReduction) * (1 - tB.spaReduction * eff) : 1;
              const totalSpaRed = Math.round((1 - spaFactor) * 1000) / 10;
              const totalCrit = tA && tB ? Math.round((tA.critChanceBonus + tB.critChanceBonus * eff) * 100) : 0;
              const totalCritDmg = tA && tB ? Math.round((tA.critDmgBonus + tB.critDmgBonus * eff) * 100) : 0;
              const totalAbCd =
                tA && tB ? Math.min(50, Math.round((tA.abilityCdReduction + tB.abilityCdReduction * eff) * 100)) : 0;
              const totalBoss = tA && tB ? Math.round((tA.bossDmgBonus + tB.bossDmgBonus * eff) * 100) : 0;

              return (
                <div
                  key={combo.id}
                  className="p-3.5 rounded-xl bg-slate-950/75 border border-white/10 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-sm text-white">{combo.name}</div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-200 border border-fuchsia-400/35">
                      {combo.role}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{combo.synergySummary}</p>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono pt-1">
                    {totalSpaRed > 0 && (
                      <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300">
                        -{totalSpaRed}% SPA
                      </span>
                    )}
                    {totalCrit > 0 && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300">
                        +{totalCrit}% Crit
                      </span>
                    )}
                    {totalCritDmg > 0 && (
                      <span className="px-2 py-0.5 rounded bg-fuchsia-500/15 text-fuchsia-200">
                        +{totalCritDmg}% Crit DMG
                      </span>
                    )}
                    {totalAbCd > 0 && (
                      <span className="px-2 py-0.5 rounded bg-violet-500/20 text-violet-200">
                        -{totalAbCd}% Ability CD
                      </span>
                    )}
                    {totalBoss > 0 && (
                      <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-200 font-bold">
                        +{totalBoss}% Boss DMG
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Official 11-tier Gold + Rainbow Star Scaling */}
        <section className="lg:col-span-6 glass-panel rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <Star className="w-5 h-5 text-amber-300" />
              Escalado Oficial de Estrellas (Doradas 0★–5★ y Rainbow 1★–5★)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              +0.46x por cada Estrella Dorada (hasta 3.30x) y +0.14x por cada Estrella Rainbow (hasta 4.00x).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {DEFAULT_LIMIT_BREAK_TIERS.map((tier, idx) => {
              const mult = calibration.starMultipliers[idx] ?? tier.totalMultiplier;
              const maxMult = Math.max(...calibration.starMultipliers, 4.0);
              const widthPct = Math.min(100, (mult / maxMult) * 100);
              return (
                <div
                  key={tier.stars}
                  className={`p-2.5 rounded-xl border ${
                    tier.kind === 'rainbow'
                      ? 'bg-gradient-to-r from-fuchsia-500/15 via-cyan-500/15 to-amber-500/15 border-fuchsia-400/40'
                      : tier.stars === 3
                        ? 'bg-amber-500/10 border-amber-400/35'
                        : 'bg-slate-950/75 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-bold text-white">{tier.label}</span>
                    {editMode ? (
                      <input
                        type="number"
                        step="0.02"
                        value={mult}
                        onChange={(e) => updateStarMult(idx, parseFloat(e.target.value))}
                        className="w-16 px-1 py-0.5 rounded bg-slate-900 border border-amber-400/40 text-amber-200 font-mono text-right"
                      />
                    ) : (
                      <span className="font-mono font-black text-amber-300">{mult.toFixed(2)}x</span>
                    )}
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden mb-1">
                    <div
                      className={`h-full rounded-full ${
                        tier.kind === 'rainbow'
                          ? 'bg-gradient-to-r from-rose-400 via-fuchsia-400 to-cyan-300'
                          : 'bg-gradient-to-r from-amber-500 to-yellow-300'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <div className="text-[10px] text-slate-400">{tier.note}</div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
