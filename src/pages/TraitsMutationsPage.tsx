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
import {
  getMutationDesc,
  getMutationName,
  getStarLabelLocalized,
  getTraitBestFor,
  getTraitName,
  useI18n,
} from '../i18n/I18nContext';
import { soundEngine } from '../audio/soundEngine';

interface TraitsMutationsPageProps {
  db: NormalizedDatabase;
  calibration: CalibrationConfig;
  onUpdateCalibration: (next: CalibrationConfig) => void;
  embedded?: boolean;
}

export function TraitsMutationsPage({
  calibration,
  onUpdateCalibration,
  embedded = false,
}: TraitsMutationsPageProps) {
  const { lang, t } = useI18n();
  const [editMode, setEditMode] = useState(false);
  const [tierSort, setTierSort] = useState<'boss' | 'aoe' | 'spa'>('boss');

  const tierOrder: Record<string, number> = { 'S+': 5, S: 4, A: 3, B: 2, C: 1 };
  const playableTraits = calibration.traits.filter((tr) => tr.id !== 'none');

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
      traits: calibration.traits.map((tr) => (tr.id === id ? { ...tr, [field]: value } : tr)),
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
      className="p-4 rounded-xl bg-slate-950/75 border border-white/10 space-y-2.5 relative overflow-hidden hover:border-white/25 transition"
    >
      <div className="absolute top-0 inset-x-0 h-1" style={{ backgroundColor: m.color }} />
      <div className="flex items-center justify-between gap-2">
        <div className="font-black text-base" style={{ color: m.color }}>
          {getMutationName(m, lang)}
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white/5 text-slate-300 border border-white/10 font-mono">
          +{Math.round((m.dmgMult - 1) * 100)}% DMG (x{m.dmgMult.toFixed(1)})
        </span>
      </div>

      <p className="text-[11px] text-slate-400 leading-relaxed">{getMutationDesc(m, lang)}</p>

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
          <label className="space-y-0.5 col-span-2">
            <span className="text-slate-400">{t('Ability CD (-dec, ignora cap 50%)', 'Ability CD (-dec, ignores 50% cap)')}</span>
            <input
              type="number"
              step="0.05"
              value={m.abilityCdBonus}
              onChange={(e) => updateMutationField(m.id, 'abilityCdBonus', parseFloat(e.target.value))}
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
              {t('Crit Final', 'Final Crit')} x{m.critDmgMult.toFixed(2)}
            </span>
          )}
          {m.abilityCdBonus > 0 && (
            <span className="px-2 py-0.5 rounded bg-violet-500/20 text-violet-200 border border-violet-400/35">
              -{Math.round(m.abilityCdBonus * 100)}% AbCD ({t('ignora cap 50%', 'ignores 50% cap')})
            </span>
          )}
          {m.sellValueMult > 1 && (
            <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-400/30">
              Sell x{m.sellValueMult.toFixed(1)}
            </span>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        {!embedded ? (
          <div>
            <h1 className="text-2xl font-black text-white flex items-center gap-2">
              <Sparkles className="w-6 h-6 text-amber-300" />
              {t('Enciclopedia Oficial de Mutaciones, Rasgos y Estrellas', 'Official Mutations, Traits & Stars Guide')}
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              {t(
                'Tablas y fórmulas exactas del parche actual: Weather/Rolling, 9 Rasgos, Doble Trait y Doradas/Rainbow.',
                'Exact current-patch tables & formulas: Weather/Rolling, 9 Traits, Double Traits, and Gold/Rainbow Stars.',
              )}
            </p>
          </div>
        ) : (
          <div className="text-xs text-slate-400">
            {t(
              'Puedes ajustar los multiplicadores localmente si llega un nuevo parche de balance.',
              'You can live-tune multipliers locally whenever a new balance patch drops.',
            )}
          </div>
        )}

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => {
              soundEngine.playToggle(!editMode);
              setEditMode((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
              editMode
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-slate-900 border-white/10 text-slate-300 hover:text-white'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            {editMode
              ? t('Finalizar Edición', 'Finish Editing')
              : t('Ajustar para Futuro Parche', 'Calibrate for New Patch')}
          </button>
          {editMode && (
            <button
              onClick={() => {
                soundEngine.playChime();
                onUpdateCalibration(DEFAULT_CALIBRATION);
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t('Restaurar Oficiales', 'Restore Official')}
            </button>
          )}
        </div>
      </div>

      {/* Official Formula Banner */}
      <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 text-xs text-emerald-100 flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
        <div>
          <strong>{t('Fórmulas oficiales exactas activas:', 'Official exact formulas active:')}</strong>{' '}
          {t(
            'Daño multiplicativo · Ventaja elemental +50% (Fuego > Hielo > Viento > Tierra > Fuego · Luz ⇄ Oscuro) · Crit Mult (1 + 0.25 + Rasgo + Acc + Buffs) × Mult_Mutación · Boss DMG tras críticos · Ability CDR min(50%, Rasgo + SubStat) + Mutación (tope 65%).',
            'Multiplicative DMG · Elemental Advantage +50% (Fire > Ice > Wind > Earth > Fire · Light ⇄ Dark) · Crit Mult (1 + 0.25 + Trait + Acc + Buffs) × Mut_Mult · Post-crit Boss DMG · Ability CDR min(50%, Trait + SubStat) + Mutation (cap 65%).',
          )}
        </div>
      </div>

      {/* MUTATIONS SECTION */}
      <section className="glass-panel rounded-2xl p-5 space-y-5">
        <div>
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <CloudLightning className="w-5 h-5 text-cyan-300" />
            {t('Mutaciones de Clima (Weather)', 'Weather Mutations')} ({weatherMutations.length})
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {t(
              'Los Weathers aparecen cada xx:00, :15, :30, :45. Las 3 mutaciones top otorgan +200% DMG (x3.0) con especializaciones únicas.',
              'Weathers spawn every xx:00, :15, :30, :45. Top 3 mutations grant +200% DMG (x3.0) with distinct specializations.',
            )}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {weatherMutations.map(renderMutationCard)}
        </div>

        <div className="pt-2 border-t border-white/10 space-y-3">
          <h3 className="text-sm font-black text-amber-200 flex items-center gap-2">
            <Dices className="w-4 h-4" />
            {t('Mutaciones de Invocación (From Rolling)', 'Rolling Mutations')} ({rollMutations.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {rollMutations.map(renderMutationCard)}
          </div>
        </div>
      </section>

      {/* TRAITS TIER LIST */}
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-fuchsia-300" />
              {t('Rasgos Oficiales (Traits) — Boss DPS vs. AoE', 'Official Traits — Boss DPS vs. AoE')}
            </h2>
            <p className="text-xs text-slate-400">
              {t(
                'Estadísticas exactas de los 9 rasgos. SPA es multiplicativo y Boss DMG se aplica tras el crítico.',
                'Exact stats for all 9 traits. SPA scales multiplicatively and Boss DMG multiplies post-crit.',
              )}
            </p>
          </div>
          <div className="flex gap-1.5 text-xs">
            {[
              { id: 'boss' as const, label: t('Orden: Boss DPS', 'Sort: Boss DPS') },
              { id: 'aoe' as const, label: t('Orden: AoE / Tower', 'Sort: AoE / Tower') },
              { id: 'spa' as const, label: t('Orden: -SPA%', 'Sort: -SPA%') },
            ].map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  soundEngine.playClick();
                  setTierSort(s.id);
                }}
                className={`px-2.5 py-1.5 rounded-lg font-bold border cursor-pointer ${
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
                <th className="px-3 py-3">{t('Rasgo', 'Trait')}</th>
                <th className="px-3 py-3 text-center">Boss Tier</th>
                <th className="px-3 py-3 text-center">AoE Tier</th>
                <th className="px-3 py-3">SPA</th>
                <th className="px-3 py-3">Crit Chance</th>
                <th className="px-3 py-3">Crit DMG</th>
                <th className="px-3 py-3">Ability CD</th>
                <th className="px-3 py-3">Boss DMG</th>
                <th className="px-3 py-3">{t('Ideal Para', 'Best For')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {sortedTraits.map((tr) => (
                <tr key={tr.id} className="hover:bg-white/5">
                  <td className="px-3 py-3">
                    <div className="font-bold text-white">{getTraitName(tr, lang)}</div>
                    <div className="text-[10px] text-fuchsia-300">{tr.rarity}</div>
                  </td>
                  <td className="px-3 py-3 text-center">
                    <TierBadge tier={tr.bossTier} />
                  </td>
                  <td className="px-3 py-3 text-center">
                    <TierBadge tier={tr.aoeTier} />
                  </td>
                  <td className="px-3 py-3 font-mono font-bold text-cyan-300">
                    {editMode ? (
                      <input
                        type="number"
                        step="0.05"
                        value={tr.spaReduction}
                        onChange={(e) => updateTraitField(tr.id, 'spaReduction', parseFloat(e.target.value))}
                        className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-amber-400/40 text-white"
                      />
                    ) : tr.spaReduction > 0 ? (
                      `-${Math.round(tr.spaReduction * 100)}%`
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-3 py-3 font-mono font-bold text-amber-300">
                    {editMode ? (
                      <input
                        type="number"
                        step="0.05"
                        value={tr.critChanceBonus}
                        onChange={(e) => updateTraitField(tr.id, 'critChanceBonus', parseFloat(e.target.value))}
                        className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-amber-400/40 text-white"
                      />
                    ) : tr.critChanceBonus > 0 ? (
                      `+${Math.round(tr.critChanceBonus * 100)}%`
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-3 py-3 font-mono font-bold text-fuchsia-300">
                    {editMode ? (
                      <input
                        type="number"
                        step="0.05"
                        value={tr.critDmgBonus}
                        onChange={(e) => updateTraitField(tr.id, 'critDmgBonus', parseFloat(e.target.value))}
                        className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-amber-400/40 text-white"
                      />
                    ) : tr.critDmgBonus > 0 ? (
                      `+${Math.round(tr.critDmgBonus * 100)}%`
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-3 py-3 font-mono font-bold text-violet-300">
                    {editMode ? (
                      <input
                        type="number"
                        step="0.05"
                        value={tr.abilityCdReduction}
                        onChange={(e) => updateTraitField(tr.id, 'abilityCdReduction', parseFloat(e.target.value))}
                        className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-amber-400/40 text-white"
                      />
                    ) : tr.abilityCdReduction > 0 ? (
                      `-${Math.round(tr.abilityCdReduction * 100)}%`
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-3 py-3 font-mono font-bold text-rose-300">
                    {editMode ? (
                      <input
                        type="number"
                        step="0.05"
                        value={tr.bossDmgBonus}
                        onChange={(e) => updateTraitField(tr.id, 'bossDmgBonus', parseFloat(e.target.value))}
                        className="w-16 px-1.5 py-0.5 rounded bg-slate-900 border border-amber-400/40 text-white"
                      />
                    ) : tr.bossDmgBonus > 0 ? (
                      `+${Math.round(tr.bossDmgBonus * 100)}%`
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-3 py-3 text-slate-300 max-w-xs">{getTraitBestFor(tr, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* DOUBLE TRAIT COMBOS + OFFICIAL 11-TIER STAR SCALING */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-6 glass-panel rounded-2xl p-5 space-y-4">
          <h2 className="text-base font-black text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-cyan-300" />
            {t('Mejores Combos de Doble Trait', 'Best Double Trait Combos')}
          </h2>

          <div className="grid grid-cols-1 gap-3">
            {DOUBLE_TRAIT_COMBOS.map((combo) => {
              const tA = calibration.traits.find((tr) => tr.id === combo.traitAId);
              const tB = calibration.traits.find((tr) => tr.id === combo.traitBId);
              const eff = calibration.doubleTraitSecondaryEfficiency;
              const spaFactor =
                tA && tB ? (1 - tA.spaReduction) * (1 - tB.spaReduction * eff) : 1;
              const totalSpaRed = Math.round((1 - spaFactor) * 1000) / 10;
              const totalCrit = tA && tB ? Math.round((tA.critChanceBonus + tB.critChanceBonus * eff) * 100) : 0;
              const totalCritDmg = tA && tB ? Math.round((tA.critDmgBonus + tB.critDmgBonus * eff) * 100) : 0;
              const totalAbCd =
                tA && tB ? Math.min(50, Math.round((tA.abilityCdReduction + tB.abilityCdReduction * eff) * 100)) : 0;
              const totalBoss = tA && tB ? Math.round((tA.bossDmgBonus + tB.bossDmgBonus * eff) * 100) : 0;

              const comboTitle =
                tA && tB ? `${getTraitName(tA, lang)} + ${getTraitName(tB, lang)}` : combo.name;

              return (
                <div
                  key={combo.id}
                  className="p-3.5 rounded-xl bg-slate-950/75 border border-white/10 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="font-bold text-sm text-white">{comboTitle}</div>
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
              {t('Escalado Oficial de Estrellas (Doradas + Rainbow)', 'Official Star Scaling (Gold + Rainbow)')}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {t(
                '+0.46x por cada Estrella Dorada (hasta 3.30x) y +0.14x por cada Estrella Rainbow (hasta 4.00x).',
                '+0.46x per Gold Star (up to 3.30x) and +0.14x per Rainbow Star (up to 4.00x).',
              )}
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
                      ? 'rarity-card-rainbow bg-slate-950/85'
                      : tier.stars === 3
                        ? 'bg-amber-500/10 border-amber-400/35'
                        : 'bg-slate-950/75 border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className={`font-black ${tier.kind === 'rainbow' ? 'rainbow-text' : 'text-white'}`}>
                      {getStarLabelLocalized(tier.stars, lang)}
                    </span>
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
                          ? 'rainbow-shimmer'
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
