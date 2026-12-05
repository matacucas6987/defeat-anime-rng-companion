import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Crown,
  Sparkles,
  Shield,
  AlertTriangle,
  PlusCircle,
  ListChecks,
  ArrowRight,
  ArrowLeft,
  X,
  Star,
  Zap,
  Users,
  ShieldAlert,
  Sliders,
  Flame,
  RotateCcw,
  Save,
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
  UnitRecord,
  UnitRoleTag,
} from '../types/database';
import { DamageTypeBadge, ElementBadge, RarityBadge } from '../components/Badges';
import { UnitAvatar } from '../components/UnitAvatar';
import { TiltCard3D } from '../components/TiltCard3D';
import { CharacterStage3D } from '../components/CharacterStage3D';
import { computeBisForUnit } from '../utils/bisEngine';
import type { BisRecommendation } from '../utils/bisEngine';
import {
  BATTLE_SCENARIOS,
  DEFAULT_SCENARIO,
  calculateSlotDps,
} from '../utils/dpsEngine';
import { formatCompact } from '../utils/format';
import {
  getElementLabel,
  getMutationName,
  getRoleLabel,
  getStarLabelLocalized,
  getTraitName,
  useI18n,
} from '../i18n/I18nContext';
import { soundEngine } from '../audio/soundEngine';

interface UnitsBisPageProps {
  db: NormalizedDatabase;
  calibration: CalibrationConfig;
  showRemoteImages: boolean;
  selectedUnitId: string | null;
  onSelectUnitId: (id: string | null) => void;
  onSendToCalculator: (unit: UnitRecord, customSlot?: TeamSlotConfig) => void;
  onSaveToInventory: (unit: UnitRecord, customSlot: TeamSlotConfig) => void;
  onPlanStars: (unitId: string) => void;
  onCreateEvoChecklist: (unit: UnitRecord) => void;
  onNotify?: (msg: string) => void;
}

const ELEMENTS: ('All' | ElementType)[] = ['All', 'Fire', 'Ice', 'Wind', 'Earth', 'Light', 'Dark'];
const ENEMY_ELEMENTS: ('Neutral' | ElementType)[] = [
  'Neutral',
  'Fire',
  'Ice',
  'Wind',
  'Earth',
  'Light',
  'Dark',
];
const ROLES: ('All' | UnitRoleTag)[] = [
  'All',
  'Boss Killer',
  'AoE / Wave Clear',
  'DoT (Burn/Bleed)',
  'Support / Buff',
  'CC / Freeze / Stun',
  'Summoner',
  'Crit Scaler',
];

const SCENARIO_EN_LABELS: Record<BattleScenarioId, string> = {
  neutral: 'Standard / Infinite Tower / Guild Raid',
  zone13_dungeon: 'Zone 13 — Dungeon (-20% Crit)',
  zone18_invisible_empire: 'Zone 18 — Invisible Empire (-20% Mag)',
  zone21_paradise: 'Zone 21 — Paradise (-20% Phys)',
  world_raid_crusher: 'World Raid — Adam Smasher (Crusher)',
};

function buildBisSlotForUnit(
  unit: UnitRecord,
  bis: BisRecommendation,
): TeamSlotConfig {
  const isCappedCrit =
    unit.displayName === 'Saitama (Serious)' || unit.displayName === 'Guts (Berserk)';
  return {
    id: `lab-${unit.id}`,
    unitId: unit.id,
    starLevel: bis.recommendedStars,
    mutationId: bis.mutationId,
    trait1Id: bis.primaryTraitId,
    trait2Id: bis.secondaryTraitId,
    unitUpgradeDmgPct: 0.05,
    unitUpgradeCritPct: isCappedCrit ? 0 : 0.15,
    accessoryTopId: bis.recommendedTop?.id || '',
    accessoryBottomId: bis.recommendedBottom?.id || '',
    accessoryStars: 3,
    topMainStat: bis.topMainStat,
    bottomMainStat: bis.bottomMainStat,
    topSubStat: bis.topSubStat,
    bottomSubStat: bis.bottomSubStat,
    useExclusiveAccessory: bis.accessoryMode === 'exclusive',
    useTransformation: Boolean(unit.transformation),
  };
}

function buildBaseSlotForUnit(unit: UnitRecord): TeamSlotConfig {
  return {
    id: `lab-${unit.id}`,
    unitId: unit.id,
    starLevel: 0,
    mutationId: 'none',
    trait1Id: 'none',
    trait2Id: 'none',
    unitUpgradeDmgPct: 0,
    unitUpgradeCritPct: 0,
    accessoryTopId: '',
    accessoryBottomId: '',
    accessoryStars: 3,
    topMainStat: 'dmg',
    bottomMainStat: 'critDmg',
    topSubStat: 'critChance',
    bottomSubStat: 'abilityCd',
    useExclusiveAccessory: false,
    useTransformation: false,
  };
}

export function UnitsBisPage({
  db,
  calibration,
  showRemoteImages,
  selectedUnitId,
  onSelectUnitId,
  onSendToCalculator,
  onSaveToInventory,
  onPlanStars,
  onCreateEvoChecklist,
  onNotify,
}: UnitsBisPageProps) {
  const { lang, t } = useI18n();
  const [query, setQuery] = useState('');
  const [element, setElement] = useState<'All' | ElementType>('All');
  const [rarity, setRarity] = useState('All');
  const [dmgType, setDmgType] = useState<'All' | 'PHYSICAL' | 'MAGICAL'>('All');
  const [role, setRole] = useState<'All' | UnitRoleTag>('All');
  const [obtainFilter, setObtainFilter] = useState<
    'All' | 'Obtainable' | 'Unobtainable' | 'Craftable' | 'ExclusiveAcc' | 'SpecialCap'
  >('All');
  const [sortBy, setSortBy] = useState<'dps' | 'bis' | 'dmg' | 'spa' | 'name'>('dps');
  const [includeArchived, setIncludeArchived] = useState(false);

  // Interactive Lab state for the currently opened unit
  const [labSlot, setLabSlot] = useState<TeamSlotConfig | null>(null);
  const [labScenario, setLabScenario] = useState<BattleScenarioConfig>(DEFAULT_SCENARIO);

  const unitById = useMemo(() => new Map(db.units.map((u) => [u.id, u])), [db.units]);
  const topAccessories = useMemo(() => db.accessories.filter((a) => a.slot === 'Top'), [db.accessories]);
  const bottomAccessories = useMemo(() => db.accessories.filter((a) => a.slot === 'Bottom'), [db.accessories]);

  // Precompute BiS map once per DB/calibration so the entire 171-card 3D grid renders instantaneously
  const bisByUnitId = useMemo(() => {
    const map = new Map<string, BisRecommendation>();
    for (const u of db.units) {
      map.set(u.id, computeBisForUnit(u, db, calibration));
    }
    return map;
  }, [db, calibration]);

  const rarities = useMemo(() => {
    const set = new Set(db.units.map((u) => u.rarity));
    return ['All', ...set];
  }, [db.units]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/berserker/g, 'berserk');
    return db.units
      .filter((u) => {
        if (!includeArchived && u.archived) return false;
        if (element !== 'All' && u.element !== element) return false;
        if (rarity !== 'All' && u.rarity !== rarity) return false;
        if (dmgType !== 'All' && u.damageType !== dmgType) return false;
        if (role !== 'All' && !u.roleTags.includes(role)) return false;
        if (obtainFilter === 'Obtainable' && !u.obtainable) return false;
        if (obtainFilter === 'Unobtainable' && u.obtainable) return false;
        if (obtainFilter === 'Craftable' && !u.obtainMethods.includes('Craftable')) return false;
        if (obtainFilter === 'ExclusiveAcc' && !u.exclusiveAccessoryId) return false;
        if (obtainFilter === 'SpecialCap' && (!u.specialRules || u.specialRules.length === 0)) return false;
        if (q) {
          const hay = [
            u.displayName,
            u.alias,
            u.section,
            u.rarity,
            u.element,
            ...u.factions,
            u.ability || '',
            u.synergyName || '',
            ...u.passives,
          ]
            .join(' ')
            .toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'dps') return b.effectiveCritDps - a.effectiveCritDps;
        if (sortBy === 'bis') {
          const ba = bisByUnitId.get(a.id)?.projectedBisDps || 0;
          const bb = bisByUnitId.get(b.id)?.projectedBisDps || 0;
          return bb - ba;
        }
        if (sortBy === 'dmg') return b.dmg - a.dmg;
        if (sortBy === 'spa') return a.spa - b.spa;
        return a.displayName.localeCompare(b.displayName);
      });
  }, [db.units, bisByUnitId, includeArchived, element, rarity, dmgType, role, obtainFilter, query, sortBy]);

  const selectedUnit = useMemo(
    () => (selectedUnitId ? unitById.get(selectedUnitId) || null : null),
    [selectedUnitId, unitById],
  );

  const selectedBis = useMemo(
    () => (selectedUnit ? bisByUnitId.get(selectedUnit.id) || computeBisForUnit(selectedUnit, db, calibration) : null),
    [selectedUnit, bisByUnitId, db, calibration],
  );

  // Sync interactive Lab state whenever the user opens a unit's dedicated screen
  useEffect(() => {
    if (!selectedUnit || !selectedBis) {
      setLabSlot(null);
      return;
    }
    setLabSlot(buildBisSlotForUnit(selectedUnit, selectedBis));
    setLabScenario(DEFAULT_SCENARIO);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [selectedUnit?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const labResult = useMemo(() => {
    if (!selectedUnit || !labSlot) return null;
    return calculateSlotDps(labSlot, db, calibration, undefined, labScenario);
  }, [selectedUnit, labSlot, db, calibration, labScenario]);

  // Play soft alert sound when user's Lab edits newly trigger a cap alert
  const prevLabAlertRef = useRef<string>('');
  const labAlertSig = labResult ? `${labSlot?.unitId}:${labResult.capAlerts.map((a) => a.code).join(',')}` : '';
  useEffect(() => {
    if (!selectedUnit) {
      prevLabAlertRef.current = '';
      return;
    }
    const prevUnit = prevLabAlertRef.current.split(':')[0];
    if (
      prevLabAlertRef.current &&
      prevUnit === selectedUnit.id &&
      labAlertSig !== prevLabAlertRef.current &&
      labResult &&
      labResult.capAlerts.length > 0
    ) {
      soundEngine.playWarning();
    }
    prevLabAlertRef.current = labAlertSig;
  }, [labAlertSig, labResult, selectedUnit]);

  const updateLab = (patch: Partial<TeamSlotConfig>) => {
    setLabSlot((prev) => (prev ? { ...prev, ...patch } : prev));
  };

  // ==================== DEDICATED FULL-SCREEN CHARACTER MENU ====================
  if (selectedUnit && selectedBis && labSlot) {
    const mutObj = calibration.mutations.find((m) => m.id === selectedBis.mutationId);
    const t1Obj = calibration.traits.find((tr) => tr.id === selectedBis.primaryTraitId);
    const t2Obj = calibration.traits.find((tr) => tr.id === selectedBis.secondaryTraitId);
    const hasExclusive = Boolean(selectedUnit.exclusiveAccessoryId);
    const hasTransform = Boolean(selectedUnit.transformation);
    const isGutsBerserk = selectedUnit.displayName === 'Guts (Berserk)';
    const isLabRainbow = labSlot.starLevel >= 6;
    const labMutObj = calibration.mutations.find((m) => m.id === labSlot.mutationId);

    return (
      <div key={selectedUnit.id} className="space-y-5 animate-unit-enter">
        {/* Top Dedicated Unit Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            onClick={() => {
              soundEngine.playClick();
              onSelectUnitId(null);
            }}
            onMouseEnter={() => soundEngine.playHover()}
            className="btn-spatial-3d inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900/90 hover:bg-fuchsia-500/20 border border-fuchsia-400/45 text-white text-xs font-black shadow-md shadow-fuchsia-950/40 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-cyan-300" />
            {t('Volver a Unidades', 'Back to Units')}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => {
                soundEngine.playRngBurst('high');
                setLabSlot(buildBisSlotForUnit(selectedUnit, selectedBis));
                onNotify?.(
                  t(
                    `Build BiS óptima aplicada a ${selectedUnit.displayName}`,
                    `Optimal BiS build applied to ${selectedUnit.displayName}`,
                  ),
                );
              }}
              className="btn-anime-amber btn-spatial-3d inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-white text-xs font-black cursor-pointer"
            >
              <Zap className="w-4 h-4" />
              {t('Aplicar Build BiS Óptima', 'Apply Optimal BiS Build')}
            </button>

            <button
              onClick={() => onSaveToInventory(selectedUnit, labSlot)}
              className="btn-anime-emerald btn-spatial-3d inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-white text-xs font-black cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {t('💾 Guardar en Mi Inventario', '💾 Save to My Inventory')}
            </button>

            <button
              onClick={() => onSendToCalculator(selectedUnit, labSlot)}
              className="btn-anime-primary btn-spatial-3d inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-white text-xs font-black cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              {t('Enviar al Equipo (6 Slots)', 'Send to Team (6 Slots)')}
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                onPlanStars(selectedUnit.id);
              }}
              className="btn-spatial-3d inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/40 text-amber-200 text-xs font-bold cursor-pointer"
            >
              <Star className="w-3.5 h-3.5" />
              {t('Estrellas', 'Stars')}
            </button>

            {selectedUnit.evolutionMaterials.length > 0 && (
              <button
                onClick={() => onCreateEvoChecklist(selectedUnit)}
                className="btn-spatial-3d inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 text-xs font-bold cursor-pointer"
              >
                <ListChecks className="w-4 h-4" />
                {t('Evolución', 'Evo')}
              </button>
            )}
          </div>
        </div>

        {/* Dedicated 3D Interactive Character Stage + Hero Identity & Live Stats */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Interactive Three.js 3D Character Summoning Pedestal */}
          <div className="xl:col-span-5">
            <CharacterStage3D
              unit={selectedUnit}
              starLevel={labSlot.starLevel}
              mutationId={labSlot.mutationId}
              mutationLabel={labMutObj ? getMutationName(labMutObj, lang) : undefined}
              showRemoteImages={showRemoteImages}
              isTransformed={Boolean(labSlot.useTransformation && selectedUnit.transformation)}
              className="h-[380px] sm:h-[430px] xl:h-[455px]"
            />
          </div>

          {/* Dedicated Character Hero Info + Live DPS Readout + Special Rules */}
          <TiltCard3D
            rarity={isLabRainbow ? 'Rainbow' : selectedUnit.rarity}
            maxTilt={4}
            className="xl:col-span-7 glass-panel rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-5"
          >
            <div className="flex flex-col gap-5 relative z-0">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <div className="relative">
                  <UnitAvatar
                    key={selectedUnit.id}
                    name={selectedUnit.displayName}
                    imageUrl={selectedUnit.imageUrl}
                    element={selectedUnit.element}
                    showRemoteImages={showRemoteImages}
                    size="lg"
                  />
                  {isLabRainbow && (
                    <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-2 py-0.5 rounded-full text-[10px] font-black rainbow-shimmer text-slate-950 shadow-lg">
                      {getStarLabelLocalized(labSlot.starLevel, lang)}
                    </span>
                  )}
                </div>

                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                      {selectedUnit.displayName}
                    </h1>
                    <span className="text-sm font-semibold text-fuchsia-300/90">"{selectedUnit.alias}"</span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <RarityBadge rarity={selectedUnit.rarity} />
                    <ElementBadge element={selectedUnit.element} />
                    <DamageTypeBadge type={selectedUnit.damageType} />
                    {selectedUnit.obtainMethods.map((m) => (
                      <span
                        key={m}
                        className={`px-2 py-0.5 text-[11px] font-bold rounded-md border ${
                          m === 'Unobtainable'
                            ? 'bg-rose-500/20 text-rose-200 border-rose-400/50'
                            : 'bg-slate-900/90 text-slate-200 border-white/15'
                        }`}
                      >
                        {m}
                      </span>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {selectedUnit.factions.map((f) => (
                      <span
                        key={f}
                        className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-200 border border-indigo-400/35 font-bold"
                      >
                        {f}
                      </span>
                    ))}
                    {selectedUnit.roleTags.map((rt) => (
                      <span
                        key={rt}
                        className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-200 border border-cyan-400/35 font-bold"
                      >
                        {getRoleLabel(rt, lang)}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live Lab Headline DPS Readout */}
              {labResult && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-2xl bg-slate-950/85 border border-cyan-400/35">
                    <div className="text-[10px] font-bold uppercase text-cyan-300">
                      {t('DPS Efectivo (Lab)', 'Effective DPS (Lab)')}
                    </div>
                    <div className="text-xl font-black text-white font-mono">
                      {labResult.nonAttacking
                        ? t('0 (No ataca)', '0 (Non-atk)')
                        : `${formatCompact(labResult.effectiveCritDps)}/s`}
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-950/85 border border-rose-400/35">
                    <div className="text-[10px] font-bold uppercase text-rose-300">
                      {t('DPS vs Jefes', 'Boss DPS')}
                    </div>
                    <div className="text-xl font-black text-rose-200 font-mono">
                      {labResult.nonAttacking ? '—' : `${formatCompact(labResult.bossDps)}/s`}
                    </div>
                  </div>

                  <div className="p-3 rounded-2xl bg-slate-950/85 border border-white/10">
                    <div className="text-[10px] font-bold uppercase text-slate-400">
                      {t('Daño / SPA', 'DMG / SPA')}
                    </div>
                    <div className="text-sm font-black text-white font-mono">
                      {formatCompact(labResult.finalDmg)} ·{' '}
                    <span className="text-cyan-300">{labResult.finalSpa.toFixed(2)}s</span>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-950/85 border border-amber-400/30">
                  <div className="text-[10px] font-bold uppercase text-amber-300">
                    {t('Crítico / AbCD', 'Crit / AbCD')}
                  </div>
                  <div className="text-sm font-black font-mono">
                    <span className={labResult.critCap < 1 ? 'text-rose-300' : 'text-amber-300'}>
                      {Math.round(labResult.finalCritChance * 100)}%
                      {labResult.critCap < 1 ? `/${Math.round(labResult.critCap * 100)}%` : ''}
                    </span>{' '}
                    <span className="text-slate-300">(x{labResult.critMultiplier.toFixed(2)})</span>{' '}
                    <span className="text-violet-300">· {Math.round(labResult.abilityCdr * 100)}%</span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Official Special Rules & Caps Banner */}
          {selectedUnit.specialRules && selectedUnit.specialRules.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-rose-500/12 border border-rose-400/45 text-rose-100 text-xs space-y-1.5 relative z-0">
              <div className="text-[11px] font-black uppercase text-rose-300 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4" />
                {t('Reglas Especiales y Topes Oficiales del Personaje', 'Official Character Special Rules & Caps')}
              </div>
              {selectedUnit.specialRules.map((rule, idx) => (
                <div key={idx} className="flex items-start gap-2">
                  <span className="text-rose-400 font-bold">▸</span>
                  <span>{lang === 'es' ? rule.es : rule.en}</span>
                </div>
              ))}
            </div>
          )}

          {selectedUnit.auditWarnings.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/35 text-amber-200 text-xs space-y-1 relative z-0">
              {selectedUnit.auditWarnings.map((w, i) => (
                <div key={i} className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}
          </TiltCard3D>
        </div>

        {/* INTERACTIVE REAL-TIME CHARACTER BUILD LAB */}
        <section className="glass-panel rounded-3xl p-5 border-cyan-400/35 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <Sliders className="w-5 h-5 text-cyan-300" />
                {t('Laboratorio Interactivo del Personaje (Cálculo en Tiempo Real)', 'Interactive Character Lab (Real-Time Simulation)')}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {t(
                  'Modifica estrellas, mutación, rasgos, accesorios, mejoras y enemigo para probar configuraciones al instante.',
                  'Tweak stars, mutation, traits, accessories, upgrades, and enemy element to test builds live.',
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  setLabSlot(buildBaseSlotForUnit(selectedUnit));
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 text-xs font-bold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                {t('Resetear a 0★ Base', 'Reset to 0★ Base')}
              </button>
              <button
                onClick={() => {
                  soundEngine.playRngBurst('high');
                  setLabSlot(buildBisSlotForUnit(selectedUnit, selectedBis));
                }}
                className="btn-anime-amber inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-slate-950 text-xs font-black cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                {t('Cargar BiS', 'Load BiS')}
              </button>
            </div>
          </div>

          {/* Core Controls Row: Stars, Mutation, Trait 1, Trait 2 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-[11px] font-bold text-amber-300 flex items-center gap-1">
                <Star className="w-3.5 h-3.5" />
                {t('Estrellas (0★ – 5★ RB)', 'Stars (0★ – 5★ RB)')}
              </span>
              <select
                value={labSlot.starLevel}
                onChange={(e) => {
                  soundEngine.playClick();
                  updateLab({ starLevel: parseInt(e.target.value, 10) });
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white font-semibold"
              >
                {calibration.starMultipliers.map((mult, st) => (
                  <option key={st} value={st}>
                    {getStarLabelLocalized(st, lang)} ({mult.toFixed(2)}x)
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-bold text-cyan-300">{t('Mutación', 'Mutation')}</span>
              <select
                value={labSlot.mutationId}
                onChange={(e) => {
                  soundEngine.playClick();
                  updateLab({ mutationId: e.target.value });
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white font-semibold"
              >
                {calibration.mutations.map((m) => (
                  <option key={m.id} value={m.id}>
                    {getMutationName(m, lang)} (x{m.dmgMult.toFixed(1)})
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-bold text-fuchsia-300">{t('Rasgo Principal', 'Primary Trait')}</span>
              <select
                value={labSlot.trait1Id}
                onChange={(e) => {
                  soundEngine.playClick();
                  updateLab({ trait1Id: e.target.value });
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white font-semibold"
              >
                {calibration.traits.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {getTraitName(tr, lang)}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-bold text-violet-300">{t('2º Rasgo (Doble Trait)', '2nd Trait (Double)')}</span>
              <select
                value={labSlot.trait2Id}
                onChange={(e) => {
                  soundEngine.playClick();
                  updateLab({ trait2Id: e.target.value });
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white font-semibold"
              >
                {calibration.traits.map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.id === 'none' ? t('Ninguno', 'None') : getTraitName(tr, lang)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Unit Upgrades + Accessory Stars + Scenario */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-300">
                {t('Mejora de Unidad DMG (0–5%)', 'Unit DMG Upgrade (0–5%)')}
              </span>
              <input
                type="number"
                min={0}
                max={5}
                step={1}
                value={Math.round((labSlot.unitUpgradeDmgPct ?? 0.05) * 100)}
                onChange={(e) =>
                  updateLab({
                    unitUpgradeDmgPct: Math.min(5, Math.max(0, parseFloat(e.target.value) || 0)) / 100,
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white font-mono font-bold"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-300">
                {t('Mejora de Crítico (0–15%)', 'Crit Upgrade (0–15%)')}
              </span>
              <input
                type="number"
                min={0}
                max={15}
                step={1}
                value={Math.round((labSlot.unitUpgradeCritPct ?? 0.15) * 100)}
                onChange={(e) =>
                  updateLab({
                    unitUpgradeCritPct: Math.min(15, Math.max(0, parseFloat(e.target.value) || 0)) / 100,
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white font-mono font-bold"
              />
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-slate-300">
                {t('Estrellas de Accesorios (1★–3★)', 'Accessory Stars (1★–3★)')}
              </span>
              <select
                disabled={labSlot.useExclusiveAccessory && hasExclusive}
                value={labSlot.accessoryStars}
                onChange={(e) => {
                  soundEngine.playClick();
                  updateLab({ accessoryStars: parseInt(e.target.value, 10) as 1 | 2 | 3 });
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white font-semibold disabled:opacity-40"
              >
                <option value={1}>1★ (+5%)</option>
                <option value={2}>2★ (+10%)</option>
                <option value={3}>3★ (+15%)</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[11px] font-semibold text-amber-300 flex items-center gap-1">
                <Flame className="w-3.5 h-3.5" />
                {t('Escenario / Gimmick', 'Stage / Gimmick')}
              </span>
              <select
                value={labScenario.scenarioId}
                onChange={(e) => {
                  soundEngine.playClick();
                  setLabScenario({ ...labScenario, scenarioId: e.target.value as BattleScenarioId });
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-amber-400/35 text-white font-semibold"
              >
                {BATTLE_SCENARIOS.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {lang === 'es' ? sc.name : SCENARIO_EN_LABELS[sc.id]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Accessories Top + Bottom & Exclusive / Transform Toggles */}
          <div className="space-y-3">
            {(hasExclusive || hasTransform) && (
              <div className="flex flex-wrap gap-4 text-xs">
                {hasExclusive && (
                  <label className="inline-flex items-center gap-2 text-amber-200 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={labSlot.useExclusiveAccessory}
                      onChange={(e) => {
                        soundEngine.playToggle(e.target.checked);
                        updateLab({ useExclusiveAccessory: e.target.checked });
                      }}
                      className="accent-amber-400"
                    />
                    <Shield className="w-4 h-4" />
                    {t('Equipar Reliquia Exclusiva', 'Equip Exclusive Relic')} ({selectedBis.exclusiveAccessory?.name})
                  </label>
                )}
                {hasTransform && (
                  <label className="inline-flex items-center gap-2 text-violet-200 font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={labSlot.useTransformation}
                      onChange={(e) => {
                        soundEngine.playToggle(e.target.checked);
                        updateLab({ useTransformation: e.target.checked });
                      }}
                      className="accent-violet-400"
                    />
                    <Zap className="w-4 h-4" />
                    {t('Activar Transformación', 'Enable Transformation')} ({selectedUnit.transformation?.name})
                  </label>
                )}
              </div>
            )}

            {!(labSlot.useExclusiveAccessory && hasExclusive) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-950/75 border border-white/10 space-y-2">
                  <div className="text-[11px] font-bold text-emerald-300 uppercase">
                    {t('Accesorio Superior (Top)', 'Top Accessory')}
                  </div>
                  {isGutsBerserk ? (
                    <div className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-400/35 text-rose-200 font-bold">
                      Berserker Helmet ({t('Bloqueado', 'Locked')})
                    </div>
                  ) : (
                    <select
                      value={labSlot.accessoryTopId}
                      onChange={(e) => {
                        soundEngine.playClick();
                        updateLab({ accessoryTopId: e.target.value });
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-slate-100"
                    >
                      <option value="">{t('Ninguno', 'None')}</option>
                      {topAccessories.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.setName})
                        </option>
                      ))}
                    </select>
                  )}
                  {(isGutsBerserk || labSlot.accessoryTopId) && (
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={labSlot.topMainStat}
                        onChange={(e) => updateLab({ topMainStat: e.target.value as AccessoryMainStat })}
                        className="px-2 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-cyan-200"
                      >
                        <option value="dmg">Main: DMG</option>
                        <option value="critDmg">Main: Crit DMG</option>
                        <option value="cdr">Main: SPA CDR</option>
                      </select>
                      <select
                        value={labSlot.topSubStat}
                        onChange={(e) => updateLab({ topSubStat: e.target.value as AccessorySubStat })}
                        className="px-2 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-amber-200"
                      >
                        <option value="critChance">Sub: Crit %</option>
                        <option value="abilityCd">Sub: Ability CD</option>
                        <option value="dotDmg">Sub: DOT DMG</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-slate-950/75 border border-white/10 space-y-2">
                  <div className="text-[11px] font-bold text-emerald-300 uppercase">
                    {t('Accesorio Inferior (Bottom)', 'Bottom Accessory')}
                  </div>
                  {isGutsBerserk ? (
                    <div className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-400/35 text-rose-200 font-bold">
                      Berserker Armor ({t('Bloqueado', 'Locked')})
                    </div>
                  ) : (
                    <select
                      value={labSlot.accessoryBottomId}
                      onChange={(e) => {
                        soundEngine.playClick();
                        updateLab({ accessoryBottomId: e.target.value });
                      }}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-slate-100"
                    >
                      <option value="">{t('Ninguno', 'None')}</option>
                      {bottomAccessories.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({a.setName})
                        </option>
                      ))}
                    </select>
                  )}
                  {(isGutsBerserk || labSlot.accessoryBottomId) && (
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={labSlot.bottomMainStat}
                        onChange={(e) => updateLab({ bottomMainStat: e.target.value as AccessoryMainStat })}
                        className="px-2 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-cyan-200"
                      >
                        <option value="dmg">Main: DMG</option>
                        <option value="critDmg">Main: Crit DMG</option>
                        <option value="cdr">Main: SPA CDR</option>
                      </select>
                      <select
                        value={labSlot.bottomSubStat}
                        onChange={(e) => updateLab({ bottomSubStat: e.target.value as AccessorySubStat })}
                        className="px-2 py-1.5 rounded-lg bg-slate-950 border border-white/10 text-amber-200"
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

            {/* Enemy Element Bar */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] font-bold uppercase text-cyan-300">
                {t('Elemento del Enemigo:', 'Enemy Element:')}
              </span>
              {ENEMY_ELEMENTS.map((el) => (
                <button
                  key={el}
                  onClick={() => {
                    soundEngine.playClick();
                    setLabScenario({ ...labScenario, enemyElement: el });
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    labScenario.enemyElement === el
                      ? 'bg-cyan-500/25 border-cyan-400 text-white shadow-sm shadow-cyan-500/30'
                      : 'bg-slate-950/75 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {getElementLabel(el, lang)}
                </button>
              ))}
            </div>
          </div>

          {/* Live Lab Breakdown + Cap Alerts */}
          {labResult && (
            <div className="p-4 rounded-2xl bg-slate-950/85 border border-white/10 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-center">
                <div className="p-2.5 rounded-xl bg-slate-900/90 border border-white/5">
                  <div className="text-[10px] text-slate-400 uppercase">{t('Daño Normal', 'Normal DMG')}</div>
                  <div className="text-sm font-black text-white font-mono">{formatCompact(labResult.finalDmg)}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/90 border border-white/5">
                  <div className="text-[10px] text-slate-400 uppercase">{t('Golpe Crítico', 'Crit Hit DMG')}</div>
                  <div className="text-sm font-black text-amber-300 font-mono">
                    {labResult.finalCritChance > 0
                      ? formatCompact(labResult.finalDmg * labResult.critMultiplier)
                      : '—'}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/90 border border-white/5">
                  <div className="text-[10px] text-slate-400 uppercase">SPA</div>
                  <div className="text-sm font-black text-cyan-300 font-mono">{labResult.finalSpa.toFixed(2)}s</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/90 border border-white/5">
                  <div className="text-[10px] text-slate-400 uppercase">Crit % / Mult</div>
                  <div className="text-sm font-black text-amber-200 font-mono">
                    {Math.round(labResult.finalCritChance * 100)}% (x{labResult.critMultiplier.toFixed(2)})
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/90 border border-white/5">
                  <div className="text-[10px] text-slate-400 uppercase">{t('DPS Total', 'Total DPS')}</div>
                  <div className="text-sm font-black text-cyan-300 font-mono">
                    {labResult.nonAttacking ? '0' : formatCompact(labResult.effectiveCritDps)}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/90 border border-rose-400/25">
                  <div className="text-[10px] text-rose-300 uppercase">Boss DPS</div>
                  <div className="text-sm font-black text-rose-200 font-mono">
                    {labResult.nonAttacking ? '0' : formatCompact(labResult.bossDps)}
                  </div>
                </div>
              </div>

              {labResult.capAlerts.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-400/45 text-xs text-amber-100 space-y-1">
                  {labResult.capAlerts.map((alert) => (
                    <div key={alert.code} className="flex items-start gap-2">
                      <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                      <span>{lang === 'es' ? alert.es : alert.en}</span>
                    </div>
                  ))}
                </div>
              )}

              {(labResult.exclusiveActive ||
                labResult.setBonusActive ||
                labResult.passiveNotes.length > 0 ||
                labResult.scenarioNotes.length > 0) && (
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {(labResult.exclusiveActive || labResult.setBonusActive) && (
                    <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 font-semibold">
                      {labResult.exclusiveActive || labResult.setBonusActive}
                    </span>
                  )}
                  {labResult.passiveNotes.map((pn, i) => (
                    <span
                      key={`pn-${i}`}
                      className="px-2.5 py-0.5 rounded-lg bg-violet-500/15 border border-violet-400/35 text-violet-200"
                    >
                      {pn}
                    </span>
                  ))}
                  {labResult.scenarioNotes.map((sn, i) => (
                    <span
                      key={`sn-${i}`}
                      className={`px-2.5 py-0.5 rounded-lg border ${
                        sn.includes('+')
                          ? 'bg-cyan-500/15 border-cyan-400/35 text-cyan-200'
                          : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
                      }`}
                    >
                      {sn}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        {/* BEST-IN-SLOT REFERENCE + COMPLETE KIT SIDE-BY-SIDE ON WIDE SCREENS */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Best-in-Slot Summary */}
          <section className="lg:col-span-5 glass-panel rounded-2xl p-5 border-fuchsia-500/35 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-fuchsia-300" />
              <h3 className="text-base font-black text-white">
                {t('Guía Best-in-Slot Recomendada', 'Recommended Best-in-Slot Guide')}
              </h3>
            </div>

            <p className="text-xs text-slate-200 bg-slate-950/70 p-3 rounded-xl border border-white/10 leading-relaxed">
              {lang === 'es' ? selectedBis.playstyleSummary : selectedBis.playstyleSummaryEn}
            </p>

            <div className="space-y-2.5">
              <div className="p-3 rounded-xl bg-slate-950/80 border border-cyan-400/25">
                <div className="text-[10px] font-black uppercase text-cyan-300">
                  1. {t('Mutación Ideal', 'Best Mutation')}
                </div>
                <div className="text-sm font-black text-white">
                  {mutObj ? getMutationName(mutObj, lang) : selectedBis.mutationName}
                </div>
                <div className="text-[11px] text-slate-400">
                  {t('Alternativa:', 'Alternative:')} {selectedBis.altMutationName}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-fuchsia-400/25">
                <div className="text-[10px] font-black uppercase text-fuchsia-300">
                  2. {t('Doble Rasgo Óptimo', 'Optimal Double Trait')}
                </div>
                <div className="text-sm font-black text-white">
                  {t1Obj ? getTraitName(t1Obj, lang) : selectedBis.primaryTraitName}{' '}
                  <span className="text-fuchsia-400">+</span>{' '}
                  {t2Obj ? getTraitName(t2Obj, lang) : selectedBis.secondaryTraitName}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/80 border border-emerald-400/25">
                <div className="text-[10px] font-black uppercase text-emerald-300">
                  3. {t('Reliquia / Set BiS', 'BiS Relic / Set')}
                </div>
                <div className="text-sm font-black text-white">{selectedBis.recommendedSetName}</div>
                {selectedBis.accessoryMode === 'exclusive' && selectedBis.exclusiveAccessory ? (
                  <div className="text-[11px] text-emerald-200 mt-0.5">
                    {selectedBis.exclusiveAccessory.setBonus} · {selectedBis.exclusiveAccessory.obtainNote}
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-400 mt-0.5 space-y-0.5">
                    <div>
                      {selectedBis.recommendedTop?.name} + {selectedBis.recommendedBottom?.name}
                    </div>
                    <div>Main 3★: {selectedBis.recommendedMainRoll}</div>
                    <div>Sub 3★: {selectedBis.recommendedSubRoll}</div>
                  </div>
                )}
              </div>

              <div className="p-3 rounded-xl bg-slate-950/85 border rarity-card-rainbow">
                <div className="text-[10px] font-black uppercase text-amber-300">
                  4. {t('Techo de Estrellas', 'Star Ceiling')}
                </div>
                <div className="text-sm font-black rainbow-text">
                  {t('5★ Doradas (3.30x) → 5★ Rainbow (4.00x)', '5★ Gold (3.30x) → 5★ Rainbow (4.00x)')}
                </div>
                <div className="text-[11px] text-slate-300 mt-0.5">
                  {lang === 'es' ? selectedBis.starReason : selectedBis.starReasonEn}
                </div>
              </div>
            </div>
          </section>

          {/* Complete Character Kit */}
          <section className="lg:col-span-7 glass-panel rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-300" />
              {t('Kit Completo: Habilidades, Pasivas, Sinergias y Evolución', 'Complete Kit: Abilities, Passives, Synergies & Evolution')}
            </h3>

            {selectedUnit.ability && (
              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-white/10">
                <div className="text-[11px] font-bold uppercase text-fuchsia-300 mb-1">
                  {t('Habilidad Activa', 'Active Ability')}
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{selectedUnit.ability}</p>
                {selectedUnit.abilityDetails.length > 0 && (
                  <ul className="mt-2 space-y-1 text-[11px] text-slate-400">
                    {selectedUnit.abilityDetails.map((d, i) => (
                      <li key={i}>• {d}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {selectedUnit.passives.length > 0 && (
              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-white/10 space-y-1.5">
                <div className="text-[11px] font-bold uppercase text-cyan-300">{t('Pasivas', 'Passives')}</div>
                {selectedUnit.passives.map((p, i) => (
                  <p key={i} className="text-xs text-slate-200 leading-relaxed">
                    • {p}
                  </p>
                ))}
              </div>
            )}

            {!selectedUnit.ability && selectedUnit.abilityDetails.length > 0 && (
              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-white/10">
                <div className="text-[11px] font-bold uppercase text-cyan-300 mb-1">
                  {t('Detalles del Kit / Progresión', 'Kit Details / Progression')}
                </div>
                <ul className="space-y-1 text-[11px] text-slate-400">
                  {selectedUnit.abilityDetails.map((d, i) => (
                    <li key={i}>• {d}</li>
                  ))}
                </ul>
              </div>
            )}

            {selectedUnit.threeStarPassive && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/35">
                <div className="text-[11px] font-bold uppercase text-amber-300 mb-1">
                  ★ {t('Pasiva de 3 Estrellas', '3-Star Passive')}
                </div>
                <p className="text-xs text-amber-100 leading-relaxed">{selectedUnit.threeStarPassive}</p>
              </div>
            )}

            {selectedUnit.transformation && (
              <div className="p-3.5 rounded-xl bg-violet-500/10 border border-violet-400/35 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase text-violet-300">
                    {t('Transformación:', 'Transformation:')} {selectedUnit.transformation.name}
                  </span>
                  <span className="text-xs font-black text-white font-mono">
                    {formatCompact(selectedUnit.transformation.dmg)} DMG / {selectedUnit.transformation.spa}s SPA
                  </span>
                </div>
                {selectedUnit.transformation.ability && (
                  <p className="text-xs text-slate-200">
                    <strong className="text-violet-300">{t('Habilidad:', 'Ability:')}</strong>{' '}
                    {selectedUnit.transformation.ability}
                  </p>
                )}
                {selectedUnit.transformation.passives.map((tp, i) => (
                  <p key={i} className="text-xs text-slate-300">
                    • {tp}
                  </p>
                ))}
                {selectedUnit.transformation.threeStarPassive && (
                  <p className="text-xs text-amber-200 pt-1 border-t border-violet-400/20">
                    <strong className="text-amber-300">★ {t('3 Estrellas (Transformado):', '3★ (Transformed):')}</strong>{' '}
                    {selectedUnit.transformation.threeStarPassive}
                  </p>
                )}
              </div>
            )}

            {(selectedUnit.bonds.length > 0 ||
              selectedUnit.synergyName ||
              (selectedUnit.synergies && selectedUnit.synergies.length > 0)) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {selectedUnit.synergies && selectedUnit.synergies.length > 0 ? (
                  <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-400/30 space-y-2">
                    {selectedUnit.synergies.map((syn, i) => (
                      <div key={i} className={i > 0 ? 'pt-2 border-t border-indigo-400/20' : ''}>
                        <div className="text-[11px] font-bold uppercase text-indigo-300 flex items-center gap-1 mb-1">
                          <Users className="w-3.5 h-3.5" />
                          {t('Sinergia', 'Synergy')}
                          {selectedUnit.synergies!.length > 1 ? ` ${i + 1}` : ''}: {syn.name}
                        </div>
                        <p className="text-xs text-slate-200">{syn.effect}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  selectedUnit.synergyName && (
                    <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-400/30">
                      <div className="text-[11px] font-bold uppercase text-indigo-300 flex items-center gap-1 mb-1">
                        <Users className="w-3.5 h-3.5" />
                        {t('Sinergia:', 'Synergy:')} {selectedUnit.synergyName}
                      </div>
                      <p className="text-xs text-slate-200">{selectedUnit.synergyEffect}</p>
                    </div>
                  )
                )}
                {selectedUnit.bonds.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-400/30">
                    <div className="text-[11px] font-bold uppercase text-rose-300 mb-1">Bonds</div>
                    {selectedUnit.bonds.map((b, i) => (
                      <p key={i} className="text-xs text-slate-200 mb-1">
                        • {b}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Evolution Chain */}
            {(selectedUnit.evolvesFromId ||
              selectedUnit.evolvesIntoIds.length > 0 ||
              selectedUnit.evolutionMaterials.length > 0) && (
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30 space-y-2.5">
                <div className="text-[11px] font-bold uppercase text-emerald-300">
                  {t('Cadena de Evolución & Materiales', 'Evolution Chain & Materials')}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  {selectedUnit.evolvesFromId && unitById.get(selectedUnit.evolvesFromId) && (
                    <>
                      <button
                        onClick={() => {
                          soundEngine.playChime();
                          onSelectUnitId(selectedUnit.evolvesFromId!);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-900 border border-white/15 hover:border-emerald-400 text-slate-200 font-semibold cursor-pointer"
                      >
                        {unitById.get(selectedUnit.evolvesFromId)!.displayName}
                      </button>
                      <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
                    </>
                  )}
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/25 border border-emerald-400/50 font-black text-white">
                    {selectedUnit.displayName}
                  </span>
                  {selectedUnit.evolvesIntoIds.map((eid) => {
                    const target = unitById.get(eid);
                    if (!target) return null;
                    return (
                      <span key={eid} className="inline-flex items-center gap-2">
                        <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
                        <button
                          onClick={() => {
                            soundEngine.playChime();
                            onSelectUnitId(eid);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-900 border border-emerald-400/40 hover:bg-emerald-500/20 text-emerald-200 font-bold cursor-pointer"
                        >
                          {target.displayName}
                        </button>
                      </span>
                    );
                  })}
                </div>
                {selectedUnit.evolutionMaterials.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedUnit.evolutionMaterials.map((m, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded bg-slate-950/80 border border-white/10 text-[11px] text-slate-200"
                      >
                        {t('Material:', 'Material:')} <strong>{m.name}</strong>
                      </span>
                    ))}
                  </div>
                )}
                {selectedUnit.evolutionNote && (
                  <p className="text-[11px] text-emerald-200/90">{selectedUnit.evolutionNote}</p>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }

  // ==================== VISUAL 3D ANIME TOWER DEFENSE GRID CATALOG ====================
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <Crown className="w-6 h-6 text-amber-300" />
            {t('Catálogo de Unidades & Mejor Build (BiS)', 'Units Catalog & Best-in-Slot Builds (BiS)')}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {t(
              `${filtered.length} unidades mostradas · Haz clic en cualquier carta 3D para abrir su Menú Exclusivo con Laboratorio Interactivo en vivo.`,
              `${filtered.length} units shown · Click any 3D card to open its Dedicated Character Menu & Interactive Build Lab.`,
            )}
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-slate-400 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => {
              soundEngine.playToggle(e.target.checked);
              setIncludeArchived(e.target.checked);
            }}
            className="rounded accent-fuchsia-500"
          />
          {t('Incluir Admin archivadas (Victor, Lancer)', 'Include archived Admin (Victor, Lancer)')}
        </label>
      </div>

      {/* Filters Bar */}
      <div className="glass-panel rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t(
                'Buscar personaje, apodo, facción o pasiva...',
                'Search character, Roblox alias, faction, or passive...',
              )}
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-950/85 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-fuchsia-400"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={rarity}
            onChange={(e) => {
              soundEngine.playClick();
              setRarity(e.target.value);
            }}
            className="md:col-span-2 px-3 py-2 rounded-xl bg-slate-950/85 border border-white/10 text-xs text-slate-200 focus:outline-none focus:border-fuchsia-400"
          >
            {rarities.map((r) => (
              <option key={r} value={r}>
                {r === 'All' ? t('Todas las rarezas', 'All Rarities') : r}
              </option>
            ))}
          </select>

          <select
            value={role}
            onChange={(e) => {
              soundEngine.playClick();
              setRole(e.target.value as 'All' | UnitRoleTag);
            }}
            className="md:col-span-2 px-3 py-2 rounded-xl bg-slate-950/85 border border-white/10 text-xs text-slate-200 focus:outline-none focus:border-fuchsia-400"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r === 'All' ? t('Todos los roles', 'All Roles') : getRoleLabel(r, lang)}
              </option>
            ))}
          </select>

          <select
            value={obtainFilter}
            onChange={(e) => {
              soundEngine.playClick();
              setObtainFilter(e.target.value as typeof obtainFilter);
            }}
            className="md:col-span-2 px-3 py-2 rounded-xl bg-slate-950/85 border border-white/10 text-xs text-slate-200 focus:outline-none focus:border-fuchsia-400"
          >
            <option value="All">{t('Toda obtención', 'All Sources')}</option>
            <option value="Obtainable">{t('Solo Obtenibles', 'Obtainable Only')}</option>
            <option value="Unobtainable">{t('Solo Limitadas (Unob)', 'Unobtainable Only')}</option>
            <option value="Craftable">{t('Solo Craftables / Evo', 'Craftable / Evo Only')}</option>
            <option value="ExclusiveAcc">{t('Con Reliquia Exclusiva', 'With Exclusive Relic')}</option>
            <option value="SpecialCap">{t('Con Reglas / Topes (CAP)', 'With Special Rules (CAP)')}</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => {
              soundEngine.playClick();
              setSortBy(e.target.value as typeof sortBy);
            }}
            className="md:col-span-2 px-3 py-2 rounded-xl bg-slate-950/85 border border-white/10 text-xs text-slate-200 focus:outline-none focus:border-fuchsia-400"
          >
            <option value="dps">{t('Orden: Mayor DPS Base', 'Sort: Highest Base DPS')}</option>
            <option value="bis">{t('Orden: Mayor DPS BiS', 'Sort: Highest BiS DPS')}</option>
            <option value="dmg">{t('Orden: Mayor Daño', 'Sort: Highest DMG')}</option>
            <option value="spa">{t('Orden: Menor SPA', 'Sort: Lowest SPA')}</option>
            <option value="name">{t('Orden: A-Z', 'Sort: A-Z')}</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {ELEMENTS.map((el) => (
              <button
                key={el}
                onClick={() => {
                  soundEngine.playClick();
                  setElement(el);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                  element === el
                    ? 'bg-fuchsia-500/25 border-fuchsia-400 text-white shadow-sm shadow-fuchsia-500/30'
                    : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                {el === 'All' ? t('Todos Elem.', 'All Elem.') : getElementLabel(el, lang)}
              </button>
            ))}
          </div>

          <div className="flex gap-1.5">
            {(['All', 'PHYSICAL', 'MAGICAL'] as const).map((dt) => (
              <button
                key={dt}
                onClick={() => {
                  soundEngine.playClick();
                  setDmgType(dt);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                  dmgType === dt
                    ? 'bg-cyan-500/25 border-cyan-400 text-white shadow-sm shadow-cyan-500/30'
                    : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                {dt === 'All'
                  ? t('Físico + Mágico', 'Phys + Mag')
                  : dt === 'PHYSICAL'
                    ? t('FÍSICO', 'PHYSICAL')
                    : t('MÁGICO', 'MAGICAL')}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Anime Tower Defense 3D Visual Card Grid (1-2 cols mobile, 3-4 cols desktop) */}
      {filtered.length === 0 ? (
        <div className="glass-panel rounded-2xl p-12 text-center text-sm text-slate-400">
          {t('No se encontraron unidades con esos filtros.', 'No units found matching these filters.')}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((u) => {
            const unitBis = bisByUnitId.get(u.id);
            const hasSpecialCap = Boolean(u.specialRules && u.specialRules.length > 0);
            const isNonAtk = u.displayName === 'Sae' || u.displayName === 'Griffith';

            return (
              <TiltCard3D
                key={u.id}
                rarity={u.rarity}
                maxTilt={7}
                hoverSound
                asButton
                onClick={() => {
                  soundEngine.playChime();
                  onSelectUnitId(u.id);
                }}
                className="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3 cursor-pointer group"
              >
                {/* Top Rarity & Special Tag Row */}
                <div className="flex items-center justify-between gap-1.5 relative z-0">
                  <RarityBadge rarity={u.rarity} />
                  <div className="flex items-center gap-1">
                    {hasSpecialCap && (
                      <span
                        className="inline-flex items-center gap-0.5 text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-200 border border-amber-400/50"
                        title={u.specialRules?.[0]?.[lang]}
                      >
                        <ShieldAlert className="w-2.5 h-2.5" />
                        CAP
                      </span>
                    )}
                    {!u.obtainable && (
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md bg-rose-500/20 text-rose-200 border border-rose-400/45">
                        Unob
                      </span>
                    )}
                    {u.exclusiveAccessoryId && (
                      <span
                        className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-md bg-cyan-500/20 text-cyan-200 border border-cyan-400/45"
                        title={t('Tiene Reliquia Exclusiva', 'Has Exclusive Relic')}
                      >
                        EX
                      </span>
                    )}
                  </div>
                </div>

                {/* Large Centered Portrait + Unit Identity */}
                <div className="flex flex-col items-center text-center gap-2.5 pt-1 relative z-0">
                  <div className="relative">
                    <div className="absolute -inset-2 rounded-2xl bg-gradient-to-br from-fuchsia-500/20 via-transparent to-cyan-400/20 blur-md opacity-70 group-hover:opacity-100 transition" />
                    <div className="relative">
                      <UnitAvatar
                        name={u.displayName}
                        imageUrl={u.imageUrl}
                        element={u.element}
                        showRemoteImages={showRemoteImages}
                        size="xl"
                      />
                    </div>
                  </div>

                  <div className="min-w-0 w-full">
                    <h2 className="font-black text-base text-white truncate group-hover:text-fuchsia-200 transition">
                      {u.displayName}
                    </h2>
                    <div className="text-[11px] text-slate-400 truncate">"{u.alias}"</div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-1">
                    <ElementBadge element={u.element} />
                    <DamageTypeBadge type={u.damageType} />
                  </div>
                </div>

                {/* Base DPS vs BiS DPS Footer */}
                <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-white/10 relative z-0">
                  <div className="p-2 rounded-xl bg-slate-950/80 border border-white/5 text-center">
                    <div className="text-[9px] uppercase text-slate-400 font-bold">
                      {t('DPS Base', 'Base DPS')}
                    </div>
                    <div className="text-xs font-black text-cyan-300 font-mono mt-0.5">
                      {isNonAtk
                        ? t('Soporte', 'Support')
                        : u.effectiveCritDps > 0
                          ? formatCompact(u.effectiveCritDps)
                          : 'N/D'}
                    </div>
                  </div>

                  <div className="p-2 rounded-xl bg-fuchsia-500/10 border border-fuchsia-400/30 text-center">
                    <div className="text-[9px] uppercase font-black rainbow-text">
                      {t('DPS BiS (5★)', 'BiS DPS (5★)')}
                    </div>
                    <div className="text-xs font-black text-fuchsia-100 font-mono mt-0.5">
                      {isNonAtk
                        ? t('Pasador', 'Utility')
                        : unitBis && unitBis.projectedBisDps > 0
                          ? formatCompact(unitBis.projectedBisDps)
                          : 'N/D'}
                    </div>
                  </div>
                </div>
              </TiltCard3D>
            );
          })}
        </div>
      )}
    </div>
  );
}
