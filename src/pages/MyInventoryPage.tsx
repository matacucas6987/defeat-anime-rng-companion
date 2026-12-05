import { useMemo, useState } from 'react';
import {
  Backpack,
  Plus,
  Sparkles,
  Trash2,
  Edit3,
  Zap,
  Calculator,
  Star,
  Download,
  Search,
  CheckCircle2,
  ShieldAlert,
  X,
  Users,
  Swords,
  Eye,
} from 'lucide-react';
import type {
  AccessoryMainStat,
  AccessorySubStat,
  AutoTeamGoal,
  BattleScenarioId,
  CalibrationConfig,
  ElementType,
  InventoryUnitEntry,
  NormalizedDatabase,
  TeamSlotConfig,
  UnitRecord,
} from '../types/database';
import { BATTLE_SCENARIOS, calculateSlotDps } from '../utils/dpsEngine';
import { buildAutoTeam } from '../utils/autoTeamBuilder';
import type { AutoTeamResult } from '../utils/autoTeamBuilder';
import { computeBisForUnit } from '../utils/bisEngine';
import { formatCompact } from '../utils/format';
import { TiltCard3D } from '../components/TiltCard3D';
import { UnitAvatar } from '../components/UnitAvatar';
import { CharacterStage3D } from '../components/CharacterStage3D';
import { DamageTypeBadge, ElementBadge, RarityBadge } from '../components/Badges';
import { StarPlannerPanel } from '../components/StarPlannerPanel';
import {
  getElementLabel,
  getMutationName,
  getStarLabelLocalized,
  getTraitName,
  useI18n,
} from '../i18n/I18nContext';
import { soundEngine } from '../audio/soundEngine';

export type InventorySubTab = 'units' | 'stars';

interface MyInventoryPageProps {
  db: NormalizedDatabase;
  calibration: CalibrationConfig;
  showRemoteImages: boolean;
  inventory: InventoryUnitEntry[];
  teamA: TeamSlotConfig[];
  activeSubTab: InventorySubTab;
  plannerInitialUnitId?: string | null;
  onChangeSubTab: (tab: InventorySubTab) => void;
  onUpdateInventory: (items: InventoryUnitEntry[]) => void;
  onLoadTeamToCalculator: (slots: TeamSlotConfig[]) => void;
  onSendUnitToCalculator: (unit: UnitRecord, slot: TeamSlotConfig) => void;
  onOpenUnit: (unitId: string) => void;
  onNotify?: (msg: string) => void;
}

const ENEMY_ELEMENTS: ('Neutral' | ElementType)[] = [
  'Neutral',
  'Fire',
  'Ice',
  'Wind',
  'Earth',
  'Light',
  'Dark',
];

export function MyInventoryPage({
  db,
  calibration,
  showRemoteImages,
  inventory,
  teamA,
  activeSubTab,
  plannerInitialUnitId,
  onChangeSubTab,
  onUpdateInventory,
  onLoadTeamToCalculator,
  onSendUnitToCalculator,
  onOpenUnit,
  onNotify,
}: MyInventoryPageProps) {
  const { lang, t } = useI18n();
  const [search, setSearch] = useState('');
  const [quickAddUnitId, setQuickAddUnitId] = useState('');
  const [editingEntry, setEditingEntry] = useState<InventoryUnitEntry | null>(null);
  const [inspectedEntryId, setInspectedEntryId] = useState<string | null>(null);
  const [plannerUnitId, setPlannerUnitId] = useState<string | null>(plannerInitialUnitId || null);

  // Auto-Team Builder Controls
  const [goal, setGoal] = useState<AutoTeamGoal>('tower');
  const [enemyElement, setEnemyElement] = useState<ElementType | 'Neutral'>('Neutral');
  const [zoneScenarioId, setZoneScenarioId] = useState<BattleScenarioId>('neutral');
  const [autoResult, setAutoResult] = useState<AutoTeamResult | null>(null);

  const unitById = useMemo(() => new Map(db.units.map((u) => [u.id, u])), [db.units]);
  const playableUnits = useMemo(
    () =>
      db.units
        .filter((u) => !u.archived && u.dmg > 0)
        .sort((a, b) => b.effectiveCritDps - a.effectiveCritDps),
    [db.units],
  );
  const topAccessories = useMemo(() => db.accessories.filter((a) => a.slot === 'Top'), [db.accessories]);
  const bottomAccessories = useMemo(() => db.accessories.filter((a) => a.slot === 'Bottom'), [db.accessories]);

  const filteredInventory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((entry) => {
      const u = unitById.get(entry.unitId);
      if (!u) return false;
      if (!q) return true;
      return [u.displayName, u.alias, u.rarity, u.element, entry.nickname || '', ...u.factions]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [inventory, unitById, search]);

  const handleQuickAdd = () => {
    const targetUnit =
      (quickAddUnitId ? unitById.get(quickAddUnitId) : playableUnits[0]) || playableUnits[0];
    if (!targetUnit) return;
    soundEngine.playChime();
    const bis = computeBisForUnit(targetUnit, db, calibration);
    const now = new Date().toISOString();
    const isCappedCrit =
      targetUnit.displayName === 'Saitama (Serious)' || targetUnit.displayName === 'Guts (Berserk)';
    const entry: InventoryUnitEntry = {
      id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      unitId: targetUnit.id,
      starLevel: 5,
      mutationId: bis.mutationId,
      trait1Id: bis.primaryTraitId,
      trait2Id: 'none',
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
      useTransformation: Boolean(targetUnit.transformation),
      createdAt: now,
      updatedAt: now,
    };
    onUpdateInventory([entry, ...inventory]);
    setEditingEntry(entry);
    setQuickAddUnitId('');
    onNotify?.(
      t(
        `${targetUnit.displayName} añadido a Mi Inventario (puedes ajustar tus stats reales).`,
        `${targetUnit.displayName} added to My Inventory (customize your real stats).`,
      ),
    );
  };

  const handleImportFromTeamA = () => {
    if (teamA.length === 0) return;
    soundEngine.playChime();
    const now = new Date().toISOString();
    const imported: InventoryUnitEntry[] = teamA.map((s, idx) => ({
      ...s,
      id: `inv-imp-${Date.now()}-${idx}`,
      createdAt: now,
      updatedAt: now,
    }));
    onUpdateInventory([...imported, ...inventory]);
    onNotify?.(
      t(
        `${imported.length} unidades importadas desde Equipo A a Mi Inventario.`,
        `${imported.length} units imported from Team A to My Inventory.`,
      ),
    );
  };

  const handleSeedDemoAccount = () => {
    soundEngine.playRngBurst('high');
    const demoNames = [
      'Jin-Woo (Monarch)',
      'Igris',
      'Beru',
      'Saitama (Serious)',
      'Dante',
      'Joker (Phantom)',
      'Cha Hae-In',
      'Kasane Teto',
    ];
    const now = new Date().toISOString();
    const existingUnitIds = new Set(inventory.map((e) => e.unitId));
    const created: InventoryUnitEntry[] = [];
    demoNames.forEach((name, idx) => {
      const u = db.units.find((x) => !x.archived && x.displayName === name);
      if (!u || existingUnitIds.has(u.id)) return;
      const bis = computeBisForUnit(u, db, calibration);
      const isCapped = u.displayName === 'Saitama (Serious)' || u.displayName === 'Guts (Berserk)';
      created.push({
        id: `inv-demo-${Date.now()}-${idx}`,
        unitId: u.id,
        starLevel: idx < 3 ? 8 : 5,
        mutationId: bis.mutationId,
        trait1Id: bis.primaryTraitId,
        trait2Id: idx < 4 ? bis.secondaryTraitId : 'none',
        unitUpgradeDmgPct: 0.05,
        unitUpgradeCritPct: isCapped ? 0 : 0.15,
        accessoryTopId: bis.recommendedTop?.id || '',
        accessoryBottomId: bis.recommendedBottom?.id || '',
        accessoryStars: 3,
        topMainStat: bis.topMainStat,
        bottomMainStat: bis.bottomMainStat,
        topSubStat: bis.topSubStat,
        bottomSubStat: bis.bottomSubStat,
        useExclusiveAccessory: bis.accessoryMode === 'exclusive',
        useTransformation: Boolean(u.transformation),
        createdAt: now,
        updatedAt: now,
      });
    });
    if (created.length === 0) {
      onNotify?.(t('Ya tienes todas las unidades de ejemplo en tu inventario.', 'All sample units are already in your inventory.'));
      return;
    }
    onUpdateInventory([...created, ...inventory]);
    onNotify?.(
      t(
        `¡Cuenta de ejemplo cargada con +${created.length} unidades en Mi Inventario!`,
        `Loaded +${created.length} starter units into My Inventory!`,
      ),
    );
  };

  const runAutoBuilder = () => {
    if (inventory.length === 0) {
      soundEngine.playWarning();
      onNotify?.(
        t(
          'Primero guarda al menos 1 unidad en Mi Inventario para armar el equipo automático.',
          'Add at least 1 unit to My Inventory first to run Auto-Team Builder.',
        ),
      );
      return;
    }
    const res = buildAutoTeam(inventory, db, calibration, {
      goal,
      enemyElement,
      zoneScenarioId,
    });
    if (res) {
      soundEngine.playRngBurst('cosmic');
      setAutoResult(res);
      onNotify?.(
        t(
          `¡Mejor formación generada (${res.slots.length} slots · ${formatCompact(res.summary.totalEffectiveDps)} DPS)!`,
          `Optimal team built (${res.slots.length} slots · ${formatCompact(res.summary.totalEffectiveDps)} DPS)!`,
        ),
      );
    }
  };

  const saveEditingEntry = () => {
    if (!editingEntry) return;
    soundEngine.playChime();
    const updated = { ...editingEntry, updatedAt: new Date().toISOString() };
    onUpdateInventory(inventory.map((item) => (item.id === updated.id ? updated : item)));
    setEditingEntry(null);
    onNotify?.(t('Unidad actualizada en Mi Inventario.', 'Unit updated in My Inventory.'));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <Backpack className="w-6 h-6 text-fuchsia-300" />
            {t('Mi Inventario 3D, Auto-Equipo & Planificador de Estrellas', 'My 3D Inventory, Auto-Team & Star Planner')}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {t(
              'Guarda las unidades reales de tu cuenta Roblox como cartas coleccionables 3D, arma el mejor equipo automático y planifica tus Estrellas / Trofeos.',
              'Save your real Roblox units as 3D collectible cards, auto-build optimal 6-slot teams, and plan Limit Break Stars & Trophies.',
            )}
          </p>
        </div>
      </div>

      {/* Sub-Tab Switcher */}
      <div className="glass-panel rounded-2xl p-3 flex flex-wrap gap-2">
        <button
          onClick={() => {
            soundEngine.playClick();
            onChangeSubTab('units');
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black border cursor-pointer ${
            activeSubTab === 'units'
              ? 'btn-anime-primary text-white'
              : 'bg-slate-950/70 border-white/10 text-slate-300 hover:text-white'
          }`}
        >
          <Backpack className="w-4 h-4" />
          {t(`Mis Unidades 3D & Auto-Equipo (${inventory.length})`, `My 3D Units & Auto-Team (${inventory.length})`)}
        </button>

        <button
          onClick={() => {
            soundEngine.playClick();
            onChangeSubTab('stars');
          }}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black border cursor-pointer ${
            activeSubTab === 'stars'
              ? 'btn-anime-amber text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]'
              : 'bg-slate-950/70 border-white/10 text-slate-300 hover:text-white'
          }`}
        >
          <Star className="w-4 h-4" />
          {t('Planificador de Estrellas 3D & Trophy Shop', '3D Star Planner & Trophy Shop')}
        </button>
      </div>

      {activeSubTab === 'stars' ? (
        <StarPlannerPanel
          db={db}
          calibration={calibration}
          inventory={inventory}
          showRemoteImages={showRemoteImages}
          initialUnitId={plannerUnitId}
        />
      ) : (
        <div className="space-y-6">
          {/* AUTO-TEAM BUILDER SECTION */}
          <section className="glass-panel rarity-card-cosmic rounded-3xl p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-black text-white flex items-center gap-2">
                  <Zap className="w-5 h-5 text-amber-300" />
                  {t('Armador Automático de Mejor Equipo (Auto-Team Builder)', 'Smart Auto-Team Builder')}
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  {t(
                    'Analiza únicamente las unidades guardadas en Mi Inventario para maximizar DPS, ventaja elemental, posicionamiento adyacente, Sinergias y Bonds.',
                    'Analyzes ONLY your saved Inventory units to maximize DPS, elemental advantage, adjacent positioning, Synergies, and Bonds.',
                  )}
                </p>
              </div>

              <button
                onClick={runAutoBuilder}
                className="btn-anime-primary btn-spatial-3d inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-white text-xs font-black cursor-pointer shrink-0"
              >
                <Sparkles className="w-4 h-4" />
                {t('⚡ Armar Mejor Equipo Automático', '⚡ Build Optimal Auto-Team')}
              </button>
            </div>

            {/* Goal + Element + Gimmick Controls */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end text-xs">
              <div className="lg:col-span-5 space-y-1">
                <span className="text-[11px] font-bold uppercase text-fuchsia-300">
                  {t('1. Objetivo del Equipo', '1. Team Goal')}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'tower', es: 'Infinite Tower', en: 'Infinite Tower' },
                      { id: 'crusher', es: 'World Raid Crusher', en: 'World Raid Crusher' },
                      { id: 'boss', es: 'Jefes / Single Target', en: 'Bosses / Single Target' },
                      { id: 'elemental_zone', es: 'Zona Elemental', en: 'Elemental Zone' },
                    ] as const
                  ).map((g) => (
                    <button
                      key={g.id}
                      onClick={() => {
                        soundEngine.playClick();
                        setGoal(g.id);
                      }}
                      className={`px-2.5 py-2 rounded-xl font-bold border transition cursor-pointer ${
                        goal === g.id
                          ? 'bg-fuchsia-500/25 border-fuchsia-400 text-white'
                          : 'bg-slate-950/75 border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {lang === 'es' ? g.es : g.en}
                    </button>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 space-y-1">
                <span className="text-[11px] font-bold uppercase text-cyan-300">
                  {t('2. Elemento del Enemigo', '2. Enemy Element')}
                </span>
                <div className="flex flex-wrap gap-1">
                  {ENEMY_ELEMENTS.map((el) => (
                    <button
                      key={el}
                      onClick={() => {
                        soundEngine.playClick();
                        setEnemyElement(el);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                        enemyElement === el
                          ? 'bg-cyan-500/25 border-cyan-400 text-white'
                          : 'bg-slate-950/75 border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {getElementLabel(el, lang)}
                    </button>
                  ))}
                </div>
              </div>

              {goal === 'elemental_zone' && (
                <div className="lg:col-span-2 space-y-1">
                  <span className="text-[11px] font-bold uppercase text-amber-300">
                    {t('Gimmick', 'Gimmick')}
                  </span>
                  <select
                    value={zoneScenarioId}
                    onChange={(e) => setZoneScenarioId(e.target.value as BattleScenarioId)}
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-amber-400/35 text-xs text-white"
                  >
                    {BATTLE_SCENARIOS.filter((s) => s.id !== 'world_raid_crusher').map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.shortLabel}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* Auto-Team Result Display */}
            {autoResult && (
              <div className="pt-3 border-t border-white/10 space-y-4 animate-unit-enter">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="px-3.5 py-2 rounded-xl bg-slate-950/85 border border-cyan-400/40">
                      <div className="text-[10px] uppercase text-cyan-300 font-bold">
                        {t('DPS Efectivo Equipo', 'Team Effective DPS')}
                      </div>
                      <div className="text-lg font-black text-white font-mono">
                        {formatCompact(autoResult.summary.totalEffectiveDps)}/s
                      </div>
                    </div>
                    <div className="px-3.5 py-2 rounded-xl bg-slate-950/85 border border-rose-400/40">
                      <div className="text-[10px] uppercase text-rose-300 font-bold">
                        {t('DPS vs Jefes', 'Team Boss DPS')}
                      </div>
                      <div className="text-lg font-black text-rose-200 font-mono">
                        {formatCompact(autoResult.summary.totalBossDps)}/s
                      </div>
                    </div>
                    <div className="px-3.5 py-2 rounded-xl bg-slate-950/85 border border-emerald-400/35 text-xs">
                      <div className="font-bold text-emerald-300 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5" />
                        {autoResult.summary.synergies.filter((s) => s.active).length} {t('Sinergias', 'Synergies')} ·{' '}
                        {autoResult.summary.bonds.length} Bonds
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {autoResult.summary.synergies
                          .filter((s) => s.active)
                          .map((s) => s.faction)
                          .join(', ') || t('Basado en máximo DPS de tu cuenta', 'Optimized for max account DPS')}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      soundEngine.playChime();
                      onLoadTeamToCalculator(
                        autoResult.slots.map((s, idx) => ({ ...s, id: `auto-${Date.now()}-${idx}` })),
                      );
                    }}
                    className="btn-anime-emerald inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-slate-950 text-xs font-black cursor-pointer"
                  >
                    <Calculator className="w-4 h-4" />
                    {t('Cargar en Calculadora DPS (Equipo A)', 'Load into DPS Calculator (Team A)')}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {autoResult.summary.slots.map((slotRes, idx) => {
                    const reasonObj = autoResult.unitReasons[idx];
                    const reasons = lang === 'es' ? reasonObj?.reasonsEs || [] : reasonObj?.reasonsEn || [];
                    return (
                      <TiltCard3D
                        key={slotRes.slotId}
                        rarity={slotRes.unit.rarity}
                        maxTilt={5}
                        className="rounded-2xl bg-slate-950/85 border p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center gap-3 relative z-0">
                          <span className="text-xs font-black font-mono text-fuchsia-300">#{idx + 1}</span>
                          <UnitAvatar
                            name={slotRes.unit.displayName}
                            imageUrl={slotRes.unit.imageUrl}
                            element={slotRes.unit.element}
                            showRemoteImages={showRemoteImages}
                            size="sm"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="font-black text-sm text-white truncate">
                              {slotRes.unit.displayName}
                            </div>
                            <div className="text-[11px] font-mono text-cyan-300 font-bold">
                              {slotRes.nonAttacking
                                ? t('Soporte (0 DPS)', 'Support (0 DPS)')
                                : `${formatCompact(slotRes.effectiveCritDps)}/s · Boss ${formatCompact(slotRes.bossDps)}/s`}
                            </div>
                          </div>
                        </div>
                        <ul className="space-y-1 text-[11px] text-emerald-200/95 relative z-0">
                          {reasons.map((r, rIdx) => (
                            <li key={rIdx} className="flex items-start gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                              <span>{r}</span>
                            </li>
                          ))}
                        </ul>
                      </TiltCard3D>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* MY OWNED UNITS INVENTORY MANAGEMENT */}
          <section className="space-y-4">
            <div className="glass-panel rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <select
                  value={quickAddUnitId}
                  onChange={(e) => setQuickAddUnitId(e.target.value)}
                  className="flex-1 min-w-[200px] max-w-xs px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-xs font-bold text-white"
                >
                  <option value="">{t('Elegir unidad para añadir...', 'Pick unit to add...')}</option>
                  {playableUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.displayName} ("{u.alias}") — {u.rarity}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleQuickAdd}
                  className="btn-anime-cyan inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-white text-xs font-black cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  {t('Añadir a Mi Inventario', 'Add to My Inventory')}
                </button>
                {teamA.length > 0 && (
                  <button
                    onClick={handleImportFromTeamA}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 text-xs font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-cyan-300" />
                    {t('Importar Equipo A', 'Import Team A')}
                  </button>
                )}
                {inventory.length < 6 && (
                  <button
                    onClick={handleSeedDemoAccount}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-400/40 text-fuchsia-200 text-xs font-bold cursor-pointer"
                    title={t('Añadir unidades de ejemplo para probar el Auto-Team Builder', 'Add starter demo units to test Auto-Team Builder')}
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    {t('Cargar Demo (+8)', 'Load Demo (+8)')}
                  </button>
                )}
              </div>

              <div className="relative lg:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('Filtrar mi inventario...', 'Filter my inventory...')}
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-950/85 border border-white/10 text-xs text-white"
                />
              </div>
            </div>

            {/* Interactive 3D Character Inspector Stage for Saved Inventory Unit */}
            {(() => {
              const inspected =
                (inspectedEntryId ? inventory.find((x) => x.id === inspectedEntryId) : null) || null;
              const inspectedUnit = inspected ? unitById.get(inspected.unitId) : null;
              if (!inspected || !inspectedUnit) return null;
              const inspectedRes = calculateSlotDps(inspected, db, calibration);
              const inspectedMut = calibration.mutations.find((m) => m.id === inspected.mutationId);
              const inspectedT1 = calibration.traits.find((tr) => tr.id === inspected.trait1Id);
              const inspectedT2 =
                inspected.trait2Id && inspected.trait2Id !== 'none'
                  ? calibration.traits.find((tr) => tr.id === inspected.trait2Id)
                  : undefined;

              return (
                <div className="glass-panel rarity-card-cosmic rounded-3xl p-4 sm:p-5 space-y-4 animate-unit-enter">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-fuchsia-300" />
                      <h3 className="text-sm font-black text-white">
                        {t('Visor 3D Interactivo de Mi Unidad:', 'Interactive 3D Unit Showcase:')}{' '}
                        <span className="text-cyan-300">{inspectedUnit.displayName}</span>
                      </h3>
                    </div>
                    <button
                      onClick={() => {
                        soundEngine.playClick();
                        setInspectedEntryId(null);
                      }}
                      className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                      aria-label={t('Cerrar visor 3D', 'Close 3D showcase')}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                    <div className="lg:col-span-6">
                      <CharacterStage3D
                        unit={inspectedUnit}
                        starLevel={inspected.starLevel}
                        mutationId={inspected.mutationId}
                        mutationLabel={inspectedMut ? getMutationName(inspectedMut, lang) : undefined}
                        showRemoteImages={showRemoteImages}
                        isTransformed={Boolean(inspected.useTransformation && inspectedUnit.transformation)}
                        compact
                      />
                    </div>

                    <div className="lg:col-span-6 flex flex-col justify-between gap-4 p-4 rounded-2xl bg-slate-950/75 border border-white/10">
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <RarityBadge rarity={inspectedUnit.rarity} />
                          <ElementBadge element={inspectedUnit.element} />
                          <DamageTypeBadge type={inspectedUnit.damageType} />
                          <span className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-black">
                            {getStarLabelLocalized(inspected.starLevel, lang)}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                          {inspectedMut && inspectedMut.id !== 'none' && (
                            <span
                              className="px-2.5 py-1 rounded-lg border bg-slate-900/90"
                              style={{ borderColor: inspectedMut.color, color: inspectedMut.color }}
                            >
                              {getMutationName(inspectedMut, lang)}
                            </span>
                          )}
                          {inspectedT1 && inspectedT1.id !== 'none' && (
                            <span className="px-2.5 py-1 rounded-lg bg-fuchsia-500/20 border border-fuchsia-400/40 text-fuchsia-200">
                              {getTraitName(inspectedT1, lang)}
                            </span>
                          )}
                          {inspectedT2 && (
                            <span className="px-2.5 py-1 rounded-lg bg-violet-500/20 border border-violet-400/40 text-violet-200">
                              + {getTraitName(inspectedT2, lang)}
                            </span>
                          )}
                        </div>

                        {inspectedRes && (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono">
                            <div className="p-2.5 rounded-xl bg-slate-900/90 border border-cyan-400/30">
                              <div className="text-[10px] uppercase text-cyan-300 font-bold">DPS Efectivo</div>
                              <div className="text-base font-black text-white">
                                {inspectedRes.nonAttacking ? '0' : `${formatCompact(inspectedRes.effectiveCritDps)}/s`}
                              </div>
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-900/90 border border-rose-400/30">
                              <div className="text-[10px] uppercase text-rose-300 font-bold">Boss DPS</div>
                              <div className="text-base font-black text-rose-200">
                                {inspectedRes.nonAttacking ? '—' : `${formatCompact(inspectedRes.bossDps)}/s`}
                              </div>
                            </div>
                            <div className="p-2.5 rounded-xl bg-slate-900/90 border border-white/10">
                              <div className="text-[10px] uppercase text-slate-400 font-bold">Crítico / SPA</div>
                              <div className="text-sm font-black text-amber-200">
                                {Math.round(inspectedRes.finalCritChance * 100)}% · {inspectedRes.finalSpa.toFixed(2)}s
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => {
                            soundEngine.playClick();
                            setEditingEntry(inspected);
                          }}
                          className="btn-spatial-3d inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/15 text-white text-xs font-bold cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          {t('Editar Build Real', 'Edit Real Build')}
                        </button>
                        <button
                          onClick={() => onSendUnitToCalculator(inspectedUnit, inspected)}
                          className="btn-anime-cyan btn-spatial-3d inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-white text-xs font-black cursor-pointer"
                        >
                          <Calculator className="w-3.5 h-3.5" />
                          {t('Enviar a Calculadora', 'Send to Calculator')}
                        </button>
                        <button
                          onClick={() => onOpenUnit(inspectedUnit.id)}
                          className="btn-anime-primary btn-spatial-3d inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-white text-xs font-black cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {t('Abrir Menú BiS', 'Open BiS Menu')}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {filteredInventory.length === 0 ? (
              <div className="glass-panel rounded-2xl p-10 text-center space-y-4">
                <Swords className="w-10 h-10 text-fuchsia-400/70 mx-auto" />
                <div className="space-y-1">
                  <h3 className="text-base font-black text-white">
                    {inventory.length === 0
                      ? t('Tu Inventario 3D aún está vacío', 'Your 3D Inventory is empty')
                      : t('Ninguna unidad coincide con tu filtro', 'No unit matches your filter')}
                  </h3>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    {t(
                      'Añade tus unidades arriba, pulsa "💾 Guardar en Mi Inventario" desde el menú de cualquier personaje, o carga una cuenta de ejemplo para probar el Auto-Team Builder ahora mismo.',
                      'Add units above, click "💾 Save to My Inventory" inside any unit menu, or load a sample account to test Auto-Team Builder right now.',
                    )}
                  </p>
                </div>
                {inventory.length === 0 && (
                  <div className="flex flex-wrap justify-center gap-2">
                    <button
                      onClick={handleSeedDemoAccount}
                      className="btn-anime-primary inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-white text-xs font-black cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      {t('Cargar 8 Unidades de Ejemplo', 'Load 8 Sample Units')}
                    </button>
                    {teamA.length > 0 && (
                      <button
                        onClick={handleImportFromTeamA}
                        className="btn-anime-cyan inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-white text-xs font-black cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                        {t('Importar Equipo A', 'Import Team A')}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredInventory.map((entry) => {
                  const unit = unitById.get(entry.unitId);
                  if (!unit) return null;
                  const res = calculateSlotDps(entry, db, calibration);
                  const mut = calibration.mutations.find((m) => m.id === entry.mutationId);
                  const t1 = calibration.traits.find((tr) => tr.id === entry.trait1Id);
                  const t2 =
                    entry.trait2Id && entry.trait2Id !== 'none'
                      ? calibration.traits.find((tr) => tr.id === entry.trait2Id)
                      : undefined;
                  const isRainbow = entry.starLevel >= 6;

                  return (
                    <TiltCard3D
                      key={entry.id}
                      rarity={isRainbow ? 'Rainbow' : unit.rarity}
                      maxTilt={7}
                      hoverSound
                      className="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-3 relative z-0">
                        <div className="flex items-center justify-between gap-1.5">
                          <RarityBadge rarity={unit.rarity} />
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-md ${
                              isRainbow
                                ? 'rainbow-shimmer text-slate-950'
                                : 'bg-amber-500/20 border border-amber-400/40 text-amber-200'
                            }`}
                          >
                            {getStarLabelLocalized(entry.starLevel, lang)}
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <UnitAvatar
                            name={unit.displayName}
                            imageUrl={unit.imageUrl}
                            element={unit.element}
                            showRemoteImages={showRemoteImages}
                            size="lg"
                          />
                          <div className="min-w-0 flex-1">
                            <button
                              onClick={() => onOpenUnit(unit.id)}
                              className="font-black text-sm text-white hover:text-fuchsia-300 truncate block text-left cursor-pointer"
                            >
                              {unit.displayName}
                            </button>
                            {entry.nickname && (
                              <div className="text-[11px] text-cyan-300 font-semibold truncate">
                                {entry.nickname}
                              </div>
                            )}
                            <div className="flex flex-wrap gap-1 mt-1">
                              <ElementBadge element={unit.element} />
                              <DamageTypeBadge type={unit.damageType} />
                            </div>
                          </div>
                        </div>

                        {/* Equipped Build Pills */}
                        <div className="flex flex-wrap gap-1 text-[10px] font-bold">
                          {mut && mut.id !== 'none' && (
                            <span
                              className="px-2 py-0.5 rounded-md border bg-slate-950/80"
                              style={{ borderColor: mut.color, color: mut.color }}
                            >
                              {getMutationName(mut, lang)}
                            </span>
                          )}
                          {t1 && t1.id !== 'none' && (
                            <span className="px-2 py-0.5 rounded-md bg-fuchsia-500/20 border border-fuchsia-400/40 text-fuchsia-200">
                              {getTraitName(t1, lang)}
                            </span>
                          )}
                          {t2 && (
                            <span className="px-2 py-0.5 rounded-md bg-violet-500/20 border border-violet-400/40 text-violet-200">
                              + {getTraitName(t2, lang)}
                            </span>
                          )}
                        </div>

                        {res && (
                          <div className="grid grid-cols-2 gap-1.5 text-center font-mono">
                            <div className="p-2 rounded-xl bg-slate-950/80 border border-white/5">
                              <div className="text-[9px] uppercase text-slate-400">DPS</div>
                              <div className="text-xs font-black text-cyan-300">
                                {res.nonAttacking ? t('Soporte', 'Support') : formatCompact(res.effectiveCritDps)}
                              </div>
                            </div>
                            <div className="p-2 rounded-xl bg-slate-950/80 border border-white/5">
                              <div className="text-[9px] uppercase text-rose-300">Boss DPS</div>
                              <div className="text-xs font-black text-rose-200">
                                {res.nonAttacking ? '—' : formatCompact(res.bossDps)}
                              </div>
                            </div>
                          </div>
                        )}

                        {res && res.capAlerts.length > 0 && (
                          <div className="text-[10px] px-2 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 flex items-center gap-1">
                            <ShieldAlert className="w-3 h-3 shrink-0" />
                            <span className="truncate">{lang === 'es' ? res.capAlerts[0].es : res.capAlerts[0].en}</span>
                          </div>
                        )}
                      </div>

                      {/* Card Quick Actions */}
                      <div className="grid grid-cols-5 gap-1 pt-2 border-t border-white/10 relative z-0">
                        <button
                          onClick={() => {
                            soundEngine.playChime();
                            setInspectedEntryId(entry.id);
                          }}
                          className="btn-spatial-3d py-1.5 rounded-lg bg-fuchsia-500/20 hover:bg-fuchsia-500/35 border border-fuchsia-400/45 text-fuchsia-200 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                          title={t('Inspeccionar en Escenario 3D', 'Inspect on 3D Stage')}
                          aria-label={t(`Ver ${unit.displayName} en 3D`, `View ${unit.displayName} in 3D`)}
                        >
                          <Eye className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => {
                            soundEngine.playClick();
                            setEditingEntry(entry);
                          }}
                          className="py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-200 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                          title={t('Editar build real', 'Edit real build')}
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => onSendUnitToCalculator(unit, entry)}
                          className="py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/35 text-cyan-200 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                          title={t('Enviar a Calculadora DPS', 'Send to DPS Calculator')}
                        >
                          <Calculator className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => {
                            soundEngine.playClick();
                            setPlannerUnitId(unit.id);
                            onChangeSubTab('stars');
                          }}
                          className="py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/35 text-amber-200 text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                          title={t('Planificar Estrellas', 'Plan Limit Break Stars')}
                        >
                          <Star className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => {
                            soundEngine.playClick();
                            if (inspectedEntryId === entry.id) setInspectedEntryId(null);
                            onUpdateInventory(inventory.filter((x) => x.id !== entry.id));
                          }}
                          className="py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 border border-rose-400/30 text-rose-300 text-[10px] font-bold flex items-center justify-center cursor-pointer"
                          title={t('Eliminar del inventario', 'Delete from inventory')}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </TiltCard3D>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* EDIT OWNED UNIT MODAL */}
      {editingEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setEditingEntry(null)}
        >
          <div
            className="glass-panel w-full max-w-2xl rounded-2xl p-5 border-fuchsia-400/40 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-black text-white">
                {t('Editar Unidad en Mi Inventario:', 'Edit Inventory Unit:')}{' '}
                <span className="text-fuchsia-300">
                  {unitById.get(editingEntry.unitId)?.displayName}
                </span>
              </h3>
              <button
                onClick={() => setEditingEntry(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-400">{t('Etiqueta / Nota opcional', 'Optional Nickname / Note')}</span>
                <input
                  value={editingEntry.nickname || ''}
                  onChange={(e) => setEditingEntry({ ...editingEntry, nickname: e.target.value })}
                  placeholder={t('Ej. Mi Main Boss, Copia #2...', 'e.g. Main Boss Carry, Copy #2...')}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white"
                />
              </label>

              <label className="space-y-1">
                <span className="text-amber-300 font-bold">{t('Estrellas', 'Stars')}</span>
                <select
                  value={editingEntry.starLevel}
                  onChange={(e) =>
                    setEditingEntry({ ...editingEntry, starLevel: parseInt(e.target.value, 10) })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white"
                >
                  {calibration.starMultipliers.map((mult, st) => (
                    <option key={st} value={st}>
                      {getStarLabelLocalized(st, lang)} ({mult.toFixed(2)}x)
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-cyan-300 font-bold">{t('Mutación', 'Mutation')}</span>
                <select
                  value={editingEntry.mutationId}
                  onChange={(e) => setEditingEntry({ ...editingEntry, mutationId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white"
                >
                  {calibration.mutations.map((m) => (
                    <option key={m.id} value={m.id}>
                      {getMutationName(m, lang)} (x{m.dmgMult.toFixed(1)})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-fuchsia-300 font-bold">{t('Rasgo Principal', 'Primary Trait')}</span>
                <select
                  value={editingEntry.trait1Id}
                  onChange={(e) => setEditingEntry({ ...editingEntry, trait1Id: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white"
                >
                  {calibration.traits.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {getTraitName(tr, lang)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-violet-300 font-bold">{t('2º Rasgo (Doble)', '2nd Trait (Double)')}</span>
                <select
                  value={editingEntry.trait2Id}
                  onChange={(e) => setEditingEntry({ ...editingEntry, trait2Id: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white"
                >
                  {calibration.traits.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.id === 'none' ? t('Ninguno', 'None') : getTraitName(tr, lang)}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-slate-400">DMG Up (0–5%)</span>
                  <input
                    type="number"
                    min={0}
                    max={5}
                    value={Math.round((editingEntry.unitUpgradeDmgPct ?? 0.05) * 100)}
                    onChange={(e) =>
                      setEditingEntry({
                        ...editingEntry,
                        unitUpgradeDmgPct: Math.min(5, Math.max(0, parseFloat(e.target.value) || 0)) / 100,
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-white/15 text-white font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400">Crit Up (0–15%)</span>
                  <input
                    type="number"
                    min={0}
                    max={15}
                    value={Math.round((editingEntry.unitUpgradeCritPct ?? 0.15) * 100)}
                    onChange={(e) =>
                      setEditingEntry({
                        ...editingEntry,
                        unitUpgradeCritPct: Math.min(15, Math.max(0, parseFloat(e.target.value) || 0)) / 100,
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-xl bg-slate-950 border border-white/15 text-white font-mono"
                  />
                </label>
              </div>

              <label className="space-y-1">
                <span className="text-emerald-300 font-bold">Top Accessory</span>
                <select
                  value={editingEntry.accessoryTopId}
                  onChange={(e) => setEditingEntry({ ...editingEntry, accessoryTopId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white"
                >
                  <option value="">{t('Ninguno', 'None')}</option>
                  {topAccessories.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.setName})
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-emerald-300 font-bold">Bottom Accessory</span>
                <select
                  value={editingEntry.accessoryBottomId}
                  onChange={(e) => setEditingEntry({ ...editingEntry, accessoryBottomId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white"
                >
                  <option value="">{t('Ninguno', 'None')}</option>
                  {bottomAccessories.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.setName})
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={editingEntry.topMainStat}
                  onChange={(e) =>
                    setEditingEntry({ ...editingEntry, topMainStat: e.target.value as AccessoryMainStat })
                  }
                  className="px-2 py-2 rounded-xl bg-slate-950 border border-white/15 text-cyan-200"
                >
                  <option value="dmg">Top Main: DMG</option>
                  <option value="critDmg">Top Main: Crit DMG</option>
                  <option value="cdr">Top Main: SPA CDR</option>
                </select>
                <select
                  value={editingEntry.topSubStat}
                  onChange={(e) =>
                    setEditingEntry({ ...editingEntry, topSubStat: e.target.value as AccessorySubStat })
                  }
                  className="px-2 py-2 rounded-xl bg-slate-950 border border-white/15 text-amber-200"
                >
                  <option value="critChance">Top Sub: Crit %</option>
                  <option value="abilityCd">Top Sub: AbCD</option>
                  <option value="dotDmg">Top Sub: DOT</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={editingEntry.bottomMainStat}
                  onChange={(e) =>
                    setEditingEntry({ ...editingEntry, bottomMainStat: e.target.value as AccessoryMainStat })
                  }
                  className="px-2 py-2 rounded-xl bg-slate-950 border border-white/15 text-cyan-200"
                >
                  <option value="dmg">Bot Main: DMG</option>
                  <option value="critDmg">Bot Main: Crit DMG</option>
                  <option value="cdr">Bot Main: SPA CDR</option>
                </select>
                <select
                  value={editingEntry.bottomSubStat}
                  onChange={(e) =>
                    setEditingEntry({ ...editingEntry, bottomSubStat: e.target.value as AccessorySubStat })
                  }
                  className="px-2 py-2 rounded-xl bg-slate-950 border border-white/15 text-amber-200"
                >
                  <option value="critChance">Bot Sub: Crit %</option>
                  <option value="abilityCd">Bot Sub: AbCD</option>
                  <option value="dotDmg">Bot Sub: DOT</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
              <button
                onClick={() => setEditingEntry(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
              >
                {t('Cancelar', 'Cancel')}
              </button>
              <button
                onClick={saveEditingEntry}
                className="btn-anime-emerald px-5 py-2 rounded-xl text-slate-950 text-xs font-black cursor-pointer"
              >
                {t('Guardar Cambios', 'Save Changes')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
