import { useMemo, useState } from 'react';
import { Star, Trophy, Sparkles, TrendingUp, Calculator, Layers } from 'lucide-react';
import type {
  CalibrationConfig,
  InventoryUnitEntry,
  NormalizedDatabase,
  TeamSlotConfig,
} from '../types/database';
import { DEFAULT_LIMIT_BREAK_TIERS } from '../data/traitsAndMutations';
import { calculateSlotDps } from '../utils/dpsEngine';
import { computeBisForUnit } from '../utils/bisEngine';
import { formatCompact } from '../utils/format';
import { TiltCard3D } from './TiltCard3D';
import { UnitAvatar } from './UnitAvatar';
import { RarityBadge } from './Badges';
import { getStarLabelLocalized, useI18n } from '../i18n/I18nContext';
import { soundEngine } from '../audio/soundEngine';

interface StarPlannerPanelProps {
  db: NormalizedDatabase;
  calibration: CalibrationConfig;
  inventory: InventoryUnitEntry[];
  showRemoteImages: boolean;
  initialUnitId?: string | null;
}

const RANK_PRESETS = [
  { id: 'top1', labelEs: 'Top 1 (5,000 🏆)', labelEn: 'Top 1 (5,000 🏆)', trophies: 5000 },
  { id: 'top10', labelEs: 'Top 10 (3,500 🏆)', labelEn: 'Top 10 (3,500 🏆)', trophies: 3500 },
  { id: 'top50', labelEs: 'Top 50 (2,500 🏆)', labelEn: 'Top 50 (2,500 🏆)', trophies: 2500 },
  { id: 'top100', labelEs: 'Top 100 (1,500 🏆)', labelEn: 'Top 100 (1,500 🏆)', trophies: 1500 },
  { id: 'top250', labelEs: 'Top 250 (1,000 🏆)', labelEn: 'Top 250 (1,000 🏆)', trophies: 1000 },
];

export function StarPlannerPanel({
  db,
  calibration,
  inventory,
  showRemoteImages,
  initialUnitId,
}: StarPlannerPanelProps) {
  const { lang, t } = useI18n();

  const playableUnits = useMemo(
    () =>
      db.units
        .filter((u) => !u.archived && u.dmg > 0)
        .sort((a, b) => b.effectiveCritDps - a.effectiveCritDps),
    [db.units],
  );

  const [selectedSourceKey, setSelectedSourceKey] = useState<string>(() => {
    if (initialUnitId) {
      const inv = inventory.find((i) => i.unitId === initialUnitId);
      if (inv) return `inv:${inv.id}`;
      return `unit:${initialUnitId}`;
    }
    if (inventory.length > 0) return `inv:${inventory[0].id}`;
    const dante = playableUnits.find((u) => u.displayName === 'Dante') || playableUnits[0];
    return dante ? `unit:${dante.id}` : '';
  });

  const resolvedInvEntry = useMemo(() => {
    if (!selectedSourceKey.startsWith('inv:')) return undefined;
    const id = selectedSourceKey.slice(4);
    return inventory.find((i) => i.id === id);
  }, [selectedSourceKey, inventory]);

  const selectedUnit = useMemo(() => {
    if (resolvedInvEntry) {
      return db.units.find((u) => u.id === resolvedInvEntry.unitId) || playableUnits[0];
    }
    if (selectedSourceKey.startsWith('unit:')) {
      const id = selectedSourceKey.slice(5);
      return db.units.find((u) => u.id === id) || playableUnits[0];
    }
    return playableUnits[0];
  }, [resolvedInvEntry, selectedSourceKey, db.units, playableUnits]);

  const [currentStar, setCurrentStar] = useState<number>(() => resolvedInvEntry?.starLevel ?? 0);
  const [targetStar, setTargetStar] = useState<number>(10); // 5★ Rainbow default
  const [goldCopiesPerStar, setGoldCopiesPerStar] = useState<number>(1);
  const [rainbowCopiesPerStar, setRainbowCopiesPerStar] = useState<number>(2);
  const [goldShardsPerStar, setGoldShardsPerStar] = useState<number>(25);
  const [rainbowShardsPerStar, setRainbowShardsPerStar] = useState<number>(60);

  // Trophy Shop Calculator State
  const championShopItems = useMemo(() => {
    const champs = db.tower.trophyShop.filter((item) => /1000|1,000/i.test(item.cost));
    return champs.length > 0
      ? champs
      : [
          { itemName: 'Dante | "Daniel"', cost: '1000 Trophies', stock: '1' },
          { itemName: 'Jinx | "Powder"', cost: '1000 Trophies', stock: '1' },
          { itemName: 'Cha Hae-In | "Light"', cost: '1000 Trophies', stock: '1' },
          { itemName: 'Himmel | "Hero"', cost: '1000 Trophies', stock: '1' },
          { itemName: 'Unohana | "Retsu"', cost: '1000 Trophies', stock: '1' },
        ];
  }, [db.tower.trophyShop]);

  const [selectedChampName, setSelectedChampName] = useState<string>(
    () => championShopItems[0]?.itemName || 'Dante | "Daniel"',
  );
  const [currentTrophies, setCurrentTrophies] = useState<number>(1500);
  const [trophiesPerRotation, setTrophiesPerRotation] = useState<number>(5000);
  const [trophyCostPerCopy, setTrophyCostPerCopy] = useState<number>(1000);
  const [stockPerRotation, setStockPerRotation] = useState<number>(1);

  // Build baseline slot for projecting exact DPS across all 11 star steps
  const baseSlot = useMemo<TeamSlotConfig | null>(() => {
    if (!selectedUnit) return null;
    if (resolvedInvEntry) return resolvedInvEntry;
    const bis = computeBisForUnit(selectedUnit, db, calibration);
    const isCappedCrit =
      selectedUnit.displayName === 'Saitama (Serious)' || selectedUnit.displayName === 'Guts (Berserk)';
    return {
      id: 'star-plan-sim',
      unitId: selectedUnit.id,
      starLevel: currentStar,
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
      useTransformation: Boolean(selectedUnit.transformation),
    };
  }, [selectedUnit, resolvedInvEntry, db, calibration, currentStar]);

  const tierProjections = useMemo(() => {
    if (!baseSlot) return [];
    return DEFAULT_LIMIT_BREAK_TIERS.map((tier, idx) => {
      const mult = calibration.starMultipliers[idx] ?? tier.totalMultiplier;
      const res = calculateSlotDps({ ...baseSlot, starLevel: idx }, db, calibration);
      return {
        ...tier,
        mult,
        dmg: res?.finalDmg || 0,
        dps: res?.effectiveCritDps || 0,
        bossDps: res?.bossDps || 0,
      };
    });
  }, [baseSlot, calibration, db]);

  const safeTarget = Math.max(currentStar, targetStar);
  const curProj = tierProjections[currentStar];
  const tgtProj = tierProjections[safeTarget];

  const goldStepsNeeded = Math.max(0, Math.min(5, safeTarget) - Math.min(5, currentStar));
  const rainbowStepsNeeded = Math.max(0, Math.max(5, safeTarget) - Math.max(5, currentStar));
  const totalCopiesNeeded =
    goldStepsNeeded * goldCopiesPerStar + rainbowStepsNeeded * rainbowCopiesPerStar;
  const totalShardsNeeded =
    goldStepsNeeded * goldShardsPerStar + rainbowStepsNeeded * rainbowShardsPerStar;

  const dpsGain = curProj && tgtProj ? tgtProj.dps - curProj.dps : 0;
  const dpsGainPct = curProj && curProj.dps > 0 && tgtProj ? ((tgtProj.dps - curProj.dps) / curProj.dps) * 100 : 0;

  // Trophy Shop simulation
  const trophyCopiesTarget = Math.max(1, totalCopiesNeeded || 1);
  const totalTrophiesRequired = trophyCopiesTarget * trophyCostPerCopy;
  const affordableNowByTrophies = Math.floor(currentTrophies / Math.max(1, trophyCostPerCopy));
  const buyableThisRotation = Math.min(stockPerRotation, affordableNowByTrophies, trophyCopiesTarget);

  // Exact rotation simulation accounting for BOTH stock/rotation AND trophy income/rotation
  const trophySim = useMemo(() => {
    let copiesBought = 0;
    let trophies = Math.max(0, currentTrophies);
    let rotations = 0;
    const cost = Math.max(1, trophyCostPerCopy);
    const stock = Math.max(1, stockPerRotation);
    const income = Math.max(0, trophiesPerRotation);

    // Rotation 0 = current open shop before next leaderboard payout
    const firstBuy = Math.min(stock, Math.floor(trophies / cost), trophyCopiesTarget);
    copiesBought += firstBuy;
    trophies -= firstBuy * cost;

    if (copiesBought < trophyCopiesTarget && income === 0 && trophies < cost) {
      return { rotations: Infinity, surplus: trophies, bottleneck: 'trophies' as const };
    }

    while (copiesBought < trophyCopiesTarget && rotations < 500) {
      rotations++;
      trophies += income;
      const buy = Math.min(stock, Math.floor(trophies / cost), trophyCopiesTarget - copiesBought);
      copiesBought += buy;
      trophies -= buy * cost;
    }

    const byStockOnly = Math.max(0, Math.ceil((trophyCopiesTarget - firstBuy) / stock));
    const bottleneck =
      rotations > byStockOnly ? ('trophies' as const) : ('stock' as const);

    return { rotations, surplus: trophies, bottleneck };
  }, [currentTrophies, trophyCostPerCopy, stockPerRotation, trophiesPerRotation, trophyCopiesTarget]);

  const handleSelectSource = (key: string) => {
    soundEngine.playClick();
    setSelectedSourceKey(key);
    if (key.startsWith('inv:')) {
      const inv = inventory.find((i) => i.id === key.slice(4));
      if (inv) {
        setCurrentStar(inv.starLevel);
        setTargetStar(Math.max(inv.starLevel, inv.starLevel < 5 ? 5 : 10));
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Unit Selector & Star Range Controls */}
      <section className="glass-panel rounded-2xl p-5 border-amber-400/30 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {selectedUnit && (
              <UnitAvatar
                name={selectedUnit.displayName}
                imageUrl={selectedUnit.imageUrl}
                element={selectedUnit.element}
                showRemoteImages={showRemoteImages}
                size="md"
              />
            )}
            <div>
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <Star className="w-5 h-5 text-amber-300" />
                {t('Planificador 3D de Estrellas (Limit Break)', '3D Star Limit Break Planner')}
              </h2>
              <p className="text-xs text-slate-400">
                {t(
                  'Visualiza el escalado real de 0★ hasta 5★ Rainbow (1.00x → 4.00x) y calcula copias o Star Shards necesarios.',
                  'Visualize exact scaling from 0★ to 5★ Rainbow (1.00x → 4.00x) and calculate required copies or Star Shards.',
                )}
              </p>
            </div>
          </div>

          {selectedUnit && <RarityBadge rarity={selectedUnit.rarity} />}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
          <label className="md:col-span-4 space-y-1">
            <span className="text-slate-400 font-bold">{t('Unidad a Planificar', 'Unit to Plan')}</span>
            <select
              value={selectedSourceKey}
              onChange={(e) => handleSelectSource(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white font-bold"
            >
              {inventory.length > 0 && (
                <optgroup label={t('★ Mis Unidades (Mi Inventario)', '★ My Units (My Inventory)')}>
                  {inventory.map((inv) => {
                    const u = db.units.find((x) => x.id === inv.unitId);
                    if (!u) return null;
                    return (
                      <option key={inv.id} value={`inv:${inv.id}`}>
                        [INV · {getStarLabelLocalized(inv.starLevel, lang)}] {u.displayName}
                        {inv.nickname ? ` (${inv.nickname})` : ''}
                      </option>
                    );
                  })}
                </optgroup>
              )}
              <optgroup label={t('Catálogo Completo (BiS)', 'Full Catalog (BiS)')}>
                {playableUnits.map((u) => (
                  <option key={u.id} value={`unit:${u.id}`}>
                    {u.displayName} ("{u.alias}") — {u.rarity}
                  </option>
                ))}
              </optgroup>
            </select>
          </label>

          <label className="md:col-span-2 space-y-1">
            <span className="text-slate-400 font-bold">{t('Estrella Actual', 'Current Star')}</span>
            <select
              value={currentStar}
              onChange={(e) => {
                soundEngine.playClick();
                const val = parseInt(e.target.value, 10);
                setCurrentStar(val);
                if (targetStar < val) setTargetStar(val);
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white font-semibold"
            >
              {DEFAULT_LIMIT_BREAK_TIERS.map((tier) => (
                <option key={tier.stars} value={tier.stars}>
                  {getStarLabelLocalized(tier.stars, lang)}
                </option>
              ))}
            </select>
          </label>

          <label className="md:col-span-2 space-y-1">
            <span className="text-amber-300 font-bold">{t('Estrella Meta', 'Target Star')}</span>
            <select
              value={safeTarget}
              onChange={(e) => {
                soundEngine.playChime();
                setTargetStar(parseInt(e.target.value, 10));
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-amber-400/45 text-amber-200 font-bold"
            >
              {DEFAULT_LIMIT_BREAK_TIERS.map((tier) => (
                <option key={tier.stars} value={tier.stars} disabled={tier.stars < currentStar}>
                  {getStarLabelLocalized(tier.stars, lang)}
                </option>
              ))}
            </select>
          </label>

          <label className="md:col-span-2 space-y-1">
            <span className="text-slate-400 font-semibold">{t('Copias (Oro / RB)', 'Copies (Gold / RB)')}</span>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="number"
                min={1}
                max={10}
                value={goldCopiesPerStar}
                onChange={(e) => setGoldCopiesPerStar(Math.max(1, parseInt(e.target.value, 10) || 1))}
                title={t('Copias por estrella dorada', 'Copies per Gold star')}
                className="w-full px-2 py-2 rounded-xl bg-slate-950 border border-amber-400/30 text-amber-200 font-mono text-center"
              />
              <input
                type="number"
                min={1}
                max={10}
                value={rainbowCopiesPerStar}
                onChange={(e) => setRainbowCopiesPerStar(Math.max(1, parseInt(e.target.value, 10) || 1))}
                title={t('Copias por estrella Rainbow', 'Copies per Rainbow star')}
                className="w-full px-2 py-2 rounded-xl bg-slate-950 border border-fuchsia-400/30 text-fuchsia-200 font-mono text-center"
              />
            </div>
          </label>

          <label className="md:col-span-2 space-y-1">
            <span className="text-slate-400 font-semibold">{t('Shards (Oro / RB)', 'Shards (Gold / RB)')}</span>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="number"
                min={1}
                value={goldShardsPerStar}
                onChange={(e) => setGoldShardsPerStar(Math.max(1, parseInt(e.target.value, 10) || 1))}
                title={t('Star Shards por estrella dorada', 'Star Shards per Gold star')}
                className="w-full px-2 py-2 rounded-xl bg-slate-950 border border-cyan-400/30 text-cyan-200 font-mono text-center"
              />
              <input
                type="number"
                min={1}
                value={rainbowShardsPerStar}
                onChange={(e) => setRainbowShardsPerStar(Math.max(1, parseInt(e.target.value, 10) || 1))}
                title={t('Star Shards por estrella Rainbow', 'Star Shards per Rainbow star')}
                className="w-full px-2 py-2 rounded-xl bg-slate-950 border border-fuchsia-400/30 text-fuchsia-200 font-mono text-center"
              />
            </div>
          </label>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-amber-400/30">
            <div className="text-[10px] font-bold uppercase text-amber-300">
              {t('Copias Base Faltantes', 'Base Copies Needed')}
            </div>
            <div className="text-2xl font-black text-white font-mono mt-0.5">{totalCopiesNeeded}</div>
            <div className="text-[10px] text-slate-400">
              {goldStepsNeeded} {t('Oro', 'Gold')} + {rainbowStepsNeeded} RB
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-cyan-400/30">
            <div className="text-[10px] font-bold uppercase text-cyan-300">
              {t('Star Shards Alternativos', 'Alternative Star Shards')}
            </div>
            <div className="text-2xl font-black text-cyan-200 font-mono mt-0.5">
              {totalShardsNeeded.toLocaleString()}
            </div>
            <div className="text-[10px] text-slate-400">
              {t('Costos editables arriba', 'Costs customizable above')}
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-emerald-400/30">
            <div className="text-[10px] font-bold uppercase text-emerald-300 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" />
              {t('Ganancia de DPS', 'Net DPS Gain')}
            </div>
            <div className="text-2xl font-black text-emerald-300 font-mono mt-0.5">
              +{formatCompact(dpsGain)}/s
            </div>
            <div className="text-[10px] text-emerald-200/80 font-mono">
              +{dpsGainPct.toFixed(1)}% ({curProj?.mult.toFixed(2)}x → {tgtProj?.mult.toFixed(2)}x)
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950/85 border rarity-card-rainbow">
            <div className="text-[10px] font-black uppercase rainbow-text">
              {t('DPS en Meta', 'Target Star DPS')}
            </div>
            <div className="text-2xl font-black text-white font-mono mt-0.5">
              {formatCompact(tgtProj?.dps || 0)}/s
            </div>
            <div className="text-[10px] text-rose-300 font-mono">
              Boss: {formatCompact(tgtProj?.bossDps || 0)}/s
            </div>
          </div>
        </div>
      </section>

      {/* INTERACTIVE 3D 11-STAGE STAIRCASE TIMELINE */}
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black uppercase tracking-wider text-fuchsia-200 flex items-center gap-2">
            <Layers className="w-4 h-4 text-fuchsia-300" />
            {t('Escalera 3D de Limit Break (0★ Dorada → 5★ Rainbow)', '3D Limit Break Staircase (0★ Gold → 5★ Rainbow)')}
          </h3>
          <span className="text-[11px] text-slate-400">
            {t('Haz clic en cualquier escalón para fijar tu Estrella Meta', 'Click any step to set your Target Star')}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 xl:grid-cols-11 gap-2.5 items-end pt-2">
          {tierProjections.map((step, idx) => {
            const isCompleted = idx <= currentStar;
            const isInPlan = idx > currentStar && idx <= safeTarget;
            const isTarget = idx === safeTarget;
            const prevDps = idx > 0 ? tierProjections[idx - 1].dps : step.dps;
            const jumpDps = idx > 0 ? step.dps - prevDps : 0;
            const barHeight = 36 + idx * 8; // ascending visual staircase height

            return (
              <TiltCard3D
                key={step.stars}
                rarity={step.kind === 'rainbow' ? 'Rainbow' : isTarget ? 'Cosmic' : isCompleted ? 'Divine' : 'Common'}
                maxTilt={10}
                hoverSound
                asButton
                onClick={() => {
                  soundEngine.playChime();
                  if (idx < currentStar) setCurrentStar(idx);
                  setTargetStar(idx);
                }}
                className={`rounded-2xl border p-2.5 flex flex-col justify-between cursor-pointer transition ${
                  isTarget
                    ? 'bg-fuchsia-600/25 ring-2 ring-cyan-300/70'
                    : isInPlan
                      ? 'bg-indigo-500/15'
                      : isCompleted
                        ? 'bg-emerald-500/12'
                        : 'bg-slate-950/70 opacity-65 hover:opacity-100'
                }`}
              >
                <div className="space-y-1 text-center relative z-0">
                  <div className="flex items-center justify-center gap-1">
                    {idx === 3 && (
                      <span className="text-[9px] px-1 py-0.5 rounded bg-amber-500/30 text-amber-200 font-black">
                        3★
                      </span>
                    )}
                    {isTarget && (
                      <span className="text-[9px] px-1 py-0.5 rounded bg-cyan-400 text-slate-950 font-black">
                        {t('META', 'GOAL')}
                      </span>
                    )}
                    {idx === currentStar && !isTarget && (
                      <span className="text-[9px] px-1 py-0.5 rounded bg-emerald-400 text-slate-950 font-black">
                        {t('HOY', 'NOW')}
                      </span>
                    )}
                  </div>

                  <div className={`text-[11px] font-black leading-tight ${step.kind === 'rainbow' ? 'rainbow-text' : 'text-white'}`}>
                    {step.stars <= 5 ? `${step.stars}★` : `${step.stars - 5}★ RB`}
                  </div>
                  <div className="text-xs font-black font-mono text-amber-300">{step.mult.toFixed(2)}x</div>
                </div>

                {/* 3D Ascending Energy Column */}
                <div className="my-2 flex items-end justify-center relative z-0" style={{ height: '120px' }}>
                  <div
                    className={`w-full rounded-t-xl transition-all duration-300 ${
                      step.kind === 'rainbow'
                        ? 'rainbow-shimmer shadow-lg shadow-fuchsia-500/35'
                        : isInPlan
                          ? 'bg-gradient-to-t from-fuchsia-600 to-cyan-400 shadow-md shadow-cyan-500/30'
                          : isCompleted
                            ? 'bg-gradient-to-t from-emerald-600 to-emerald-300'
                            : 'bg-gradient-to-t from-slate-800 to-slate-600'
                    }`}
                    style={{ height: `${barHeight}px` }}
                  />
                </div>

                <div className="text-center space-y-0.5 relative z-0">
                  <div className="text-[10px] font-black font-mono text-cyan-200">
                    {formatCompact(step.dps)}
                  </div>
                  {jumpDps > 0 && (
                    <div className="text-[9px] font-mono text-emerald-300">+{formatCompact(jumpDps)}</div>
                  )}
                </div>
              </TiltCard3D>
            );
          })}
        </div>
      </section>

      {/* TROPHY SHOP (INFINITE TOWER) CALCULATOR */}
      <section className="glass-panel rounded-2xl p-5 border-amber-400/35 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-300" />
              {t('Calculadora de Tienda de Trofeos (Infinite Tower Champions)', 'Infinite Tower Trophy Shop Calculator')}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {t(
                'Calcula cuántas copias de unidades Champion (ej. Daniel/Dante a 1,000 trofeos, Stock 1/rotación) puedes comprar y cuántas rotaciones tomará tu meta.',
                'Calculate how many Champion copies (e.g., Daniel/Dante at 1,000 Trophies, Stock 1/rotation) you can buy and how many rotations your goal takes.',
              )}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs font-bold">
            <Calculator className="w-3.5 h-3.5" />
            {t(`Meta sincronizada: ${trophyCopiesTarget} copias`, `Synced goal: ${trophyCopiesTarget} copies`)}
          </span>
        </div>

        {/* Leaderboard Rank Quick Presets */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-400 font-semibold mr-1">{t('Rango Estimado:', 'Estimated Rank:')}</span>
          {RANK_PRESETS.map((rp) => (
            <button
              key={rp.id}
              onClick={() => {
                soundEngine.playClick();
                setTrophiesPerRotation(rp.trophies);
              }}
              className={`px-2.5 py-1 rounded-lg font-bold border transition cursor-pointer ${
                trophiesPerRotation === rp.trophies
                  ? 'bg-amber-500/25 border-amber-400 text-amber-100'
                  : 'bg-slate-950/70 border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              {lang === 'es' ? rp.labelEs : rp.labelEn}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <label className="space-y-1">
            <span className="text-slate-400 font-bold">{t('Unidad Champion', 'Champion Unit')}</span>
            <select
              value={selectedChampName}
              onChange={(e) => {
                soundEngine.playClick();
                setSelectedChampName(e.target.value);
              }}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white font-bold"
            >
              {championShopItems.map((ci) => (
                <option key={ci.itemName} value={ci.itemName}>
                  {ci.itemName} ({ci.cost})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-slate-400 font-bold">{t('Tus Trofeos Actuales', 'Current Trophies')}</span>
            <input
              type="number"
              min={0}
              step={100}
              value={currentTrophies}
              onChange={(e) => setCurrentTrophies(Math.max(0, parseInt(e.target.value, 10) || 0))}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white font-mono font-bold"
            />
          </label>

          <label className="space-y-1">
            <span className="text-amber-300 font-bold">{t('Premio por Rotación', 'Reward / Rotation')}</span>
            <input
              type="number"
              min={0}
              step={100}
              value={trophiesPerRotation}
              onChange={(e) => setTrophiesPerRotation(Math.max(0, parseInt(e.target.value, 10) || 0))}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-amber-400/40 text-amber-200 font-mono font-bold"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-400 font-bold">{t('Costo por Copia', 'Cost per Copy')}</span>
            <input
              type="number"
              min={100}
              step={100}
              value={trophyCostPerCopy}
              onChange={(e) => setTrophyCostPerCopy(Math.max(100, parseInt(e.target.value, 10) || 1000))}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white font-mono"
            />
          </label>

          <label className="space-y-1">
            <span className="text-slate-400 font-bold">{t('Stock / Rotación', 'Stock / Rotation')}</span>
            <input
              type="number"
              min={1}
              max={10}
              value={stockPerRotation}
              onChange={(e) => setStockPerRotation(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-white/15 text-white font-mono"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-white/10">
            <div className="text-[10px] uppercase text-slate-400 font-bold">
              {t('Trofeos Totales Necesarios', 'Total Trophies Needed')}
            </div>
            <div className="text-xl font-black font-mono text-amber-300 mt-0.5">
              {totalTrophiesRequired.toLocaleString()} 🏆
            </div>
            <div className="text-[10px] text-slate-400">
              {trophyCopiesTarget} × {trophyCostPerCopy.toLocaleString()} ({selectedChampName.split('|')[0].trim()})
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-white/10">
            <div className="text-[10px] uppercase text-slate-400 font-bold">
              {t('Comprables en esta Rotación', 'Buyable This Rotation')}
            </div>
            <div className="text-xl font-black font-mono text-emerald-300 mt-0.5">
              {buyableThisRotation} {t('copia(s)', 'copy(s)')}
            </div>
            <div className="text-[10px] text-slate-400">
              {t(`Te alcanzan ${affordableNowByTrophies} por saldo (Stock ${stockPerRotation})`, `${affordableNowByTrophies} affordable by balance (Stock ${stockPerRotation})`)}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-fuchsia-500/12 border border-fuchsia-400/40">
            <div className="text-[10px] uppercase text-fuchsia-300 font-black flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              {t('Rotaciones para Completar', 'Rotations to Complete')}
            </div>
            <div className="text-xl font-black font-mono text-white mt-0.5">
              {Number.isFinite(trophySim.rotations)
                ? `${trophySim.rotations} ${t('rotación(es)', 'rotation(s)')}`
                : '∞'}
            </div>
            <div className="text-[10px] text-fuchsia-200">
              {trophySim.bottleneck === 'stock'
                ? t('Limitado por Stock de tienda', 'Bottlenecked by Shop Stock')
                : t('Limitado por ingreso de trofeos', 'Bottlenecked by Trophy income')}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-cyan-400/25">
            <div className="text-[10px] uppercase text-cyan-300 font-bold">
              {t('Trofeos Sobrantes al Terminar', 'Surplus Trophies Left')}
            </div>
            <div className="text-xl font-black font-mono text-cyan-200 mt-0.5">
              {trophySim.surplus.toLocaleString()} 🏆
            </div>
            <div className="text-[10px] text-slate-400">
              {t('Disponibles para otras Champions', 'Available for other Champions')}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
