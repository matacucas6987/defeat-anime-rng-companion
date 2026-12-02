import { useMemo, useState } from 'react';
import {
  Search,
  Crown,
  Sparkles,
  Shield,
  AlertTriangle,
  PlusCircle,
  ListChecks,
  ArrowRight,
  X,
  Star,
  Zap,
  Users,
} from 'lucide-react';
import type {
  CalibrationConfig,
  ElementType,
  NormalizedDatabase,
  UnitRecord,
  UnitRoleTag,
} from '../types/database';
import { DamageTypeBadge, ElementBadge, RarityBadge } from '../components/Badges';
import { UnitAvatar } from '../components/UnitAvatar';
import { computeBisForUnit } from '../utils/bisEngine';
import { formatCompact } from '../utils/format';

interface UnitsBisPageProps {
  db: NormalizedDatabase;
  calibration: CalibrationConfig;
  showRemoteImages: boolean;
  selectedUnitId: string | null;
  onSelectUnitId: (id: string | null) => void;
  onSendToCalculator: (unit: UnitRecord) => void;
  onCreateEvoChecklist: (unit: UnitRecord) => void;
}

const ELEMENTS: ('All' | ElementType)[] = ['All', 'Fire', 'Ice', 'Wind', 'Earth', 'Light', 'Dark'];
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

export function UnitsBisPage({
  db,
  calibration,
  showRemoteImages,
  selectedUnitId,
  onSelectUnitId,
  onSendToCalculator,
  onCreateEvoChecklist,
}: UnitsBisPageProps) {
  const [query, setQuery] = useState('');
  const [element, setElement] = useState<'All' | ElementType>('All');
  const [rarity, setRarity] = useState('All');
  const [dmgType, setDmgType] = useState<'All' | 'PHYSICAL' | 'MAGICAL'>('All');
  const [role, setRole] = useState<'All' | UnitRoleTag>('All');
  const [obtainFilter, setObtainFilter] = useState<
    'All' | 'Obtainable' | 'Unobtainable' | 'Craftable' | 'ExclusiveAcc'
  >('All');
  const [sortBy, setSortBy] = useState<'dps' | 'dmg' | 'spa' | 'name'>('dps');
  const [includeArchived, setIncludeArchived] = useState(false);

  const rarities = useMemo(() => {
    const set = new Set(db.units.map((u) => u.rarity));
    return ['All', ...set];
  }, [db.units]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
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
        if (sortBy === 'dmg') return b.dmg - a.dmg;
        if (sortBy === 'spa') return a.spa - b.spa;
        return a.displayName.localeCompare(b.displayName);
      });
  }, [db.units, includeArchived, element, rarity, dmgType, role, obtainFilter, query, sortBy]);

  const selectedUnit = useMemo(
    () => db.units.find((u) => u.id === selectedUnitId) || filtered[0] || null,
    [db.units, selectedUnitId, filtered],
  );

  const bis = useMemo(
    () => (selectedUnit ? computeBisForUnit(selectedUnit, db, calibration) : null),
    [selectedUnit, db, calibration],
  );

  const unitById = useMemo(() => new Map(db.units.map((u) => [u.id, u])), [db.units]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <Crown className="w-6 h-6 text-amber-300" />
            Unidades & Builds "Best-in-Slot"
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Catálogo completo ({filtered.length} mostradas) con configuración BiS automática: Mutación + Doble Trait + Reliquia/Set + Estrellas + Cadena de Evolución.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-slate-400 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
            className="rounded accent-fuchsia-500"
          />
          Incluir unidades Admin archivadas (Victor, Lancer)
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
              placeholder="Buscar personaje, alias, facción o pasiva..."
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-950/80 border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-fuchsia-400"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={rarity}
            onChange={(e) => setRarity(e.target.value)}
            className="md:col-span-2 px-3 py-2 rounded-xl bg-slate-950/80 border border-white/10 text-xs text-slate-200 focus:outline-none focus:border-fuchsia-400"
          >
            {rarities.map((r) => (
              <option key={r} value={r}>
                {r === 'All' ? 'Todas las rarezas' : r}
              </option>
            ))}
          </select>

          <select
            value={role}
            onChange={(e) => setRole(e.target.value as 'All' | UnitRoleTag)}
            className="md:col-span-2 px-3 py-2 rounded-xl bg-slate-950/80 border border-white/10 text-xs text-slate-200 focus:outline-none focus:border-fuchsia-400"
          >
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {r === 'All' ? 'Todos los roles' : r}
              </option>
            ))}
          </select>

          <select
            value={obtainFilter}
            onChange={(e) => setObtainFilter(e.target.value as typeof obtainFilter)}
            className="md:col-span-2 px-3 py-2 rounded-xl bg-slate-950/80 border border-white/10 text-xs text-slate-200 focus:outline-none focus:border-fuchsia-400"
          >
            <option value="All">Toda obtención</option>
            <option value="Obtainable">Solo Obtainable</option>
            <option value="Unobtainable">Solo Unobtainable</option>
            <option value="Craftable">Solo Craftables / Evo</option>
            <option value="ExclusiveAcc">Con Accesorio Exclusivo</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="md:col-span-2 px-3 py-2 rounded-xl bg-slate-950/80 border border-white/10 text-xs text-slate-200 focus:outline-none focus:border-fuchsia-400"
          >
            <option value="dps">Ordenar: Mayor DPS</option>
            <option value="dmg">Ordenar: Mayor DMG</option>
            <option value="spa">Ordenar: Menor SPA</option>
            <option value="name">Ordenar: A-Z</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {ELEMENTS.map((el) => (
              <button
                key={el}
                onClick={() => setElement(el)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  element === el
                    ? 'bg-fuchsia-500/25 border-fuchsia-400 text-white'
                    : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                {el === 'All' ? 'Todos Elem.' : el}
              </button>
            ))}
          </div>

          <div className="flex gap-1.5">
            {(['All', 'PHYSICAL', 'MAGICAL'] as const).map((dt) => (
              <button
                key={dt}
                onClick={() => setDmgType(dt)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  dmgType === dt
                    ? 'bg-cyan-500/25 border-cyan-400 text-white'
                    : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                {dt === 'All' ? 'Phys + Mag' : dt}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Master-Detail Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Unit List */}
        <div className="lg:col-span-5 glass-panel rounded-2xl p-3 max-h-[72vh] overflow-y-auto space-y-2">
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-sm text-slate-400">
              No se encontraron unidades con esos filtros.
            </div>
          ) : (
            filtered.map((u) => {
              const active = selectedUnit?.id === u.id;
              return (
                <button
                  key={u.id}
                  onClick={() => onSelectUnitId(u.id)}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition cursor-pointer ${
                    active
                      ? 'bg-fuchsia-500/15 border-fuchsia-400/50 shadow-md shadow-fuchsia-950/40'
                      : 'bg-slate-950/60 border-white/5 hover:border-white/20 hover:bg-slate-900/70'
                  }`}
                >
                  <UnitAvatar
                    name={u.displayName}
                    imageUrl={u.imageUrl}
                    element={u.element}
                    showRemoteImages={showRemoteImages}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-sm text-white truncate">{u.displayName}</span>
                      <span className="text-[11px] text-slate-400 truncate">"{u.alias}"</span>
                      {!u.obtainable && (
                        <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/35">
                          Unob
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1 mt-1">
                      <RarityBadge rarity={u.rarity} />
                      <ElementBadge element={u.element} />
                      <DamageTypeBadge type={u.damageType} />
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs font-black text-cyan-300">
                      {u.effectiveCritDps > 0 ? formatCompact(u.effectiveCritDps) : 'N/D'}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {formatCompact(u.dmg)} / {u.spa}s
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* BiS Detail Panel */}
        <div className="lg:col-span-7 space-y-4">
          {selectedUnit && bis ? (
            <>
              {/* Header + Actions */}
              <div className="glass-panel rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <UnitAvatar
                      key={selectedUnit.id}
                      name={selectedUnit.displayName}
                      imageUrl={selectedUnit.imageUrl}
                      element={selectedUnit.element}
                      showRemoteImages={showRemoteImages}
                      size="lg"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-black text-white">{selectedUnit.displayName}</h2>
                        <span className="text-sm text-slate-400">"{selectedUnit.alias}"</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-2">
                        <RarityBadge rarity={selectedUnit.rarity} />
                        <ElementBadge element={selectedUnit.element} />
                        <DamageTypeBadge type={selectedUnit.damageType} />
                        {selectedUnit.obtainMethods.map((m) => (
                          <span
                            key={m}
                            className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border ${
                              m === 'Unobtainable'
                                ? 'bg-rose-500/20 text-rose-200 border-rose-500/40'
                                : 'bg-slate-800/80 text-slate-300 border-white/10'
                            }`}
                          >
                            {m}
                          </span>
                        ))}
                      </div>
                      {selectedUnit.factions.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {selectedUnit.factions.map((f) => (
                            <span
                              key={f}
                              className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/15 text-indigo-200 border border-indigo-400/30"
                            >
                              {f}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap sm:flex-col gap-2 shrink-0">
                    <button
                      onClick={() => onSendToCalculator(selectedUnit)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-indigo-600 hover:from-fuchsia-500 hover:to-indigo-500 text-white text-xs font-bold transition cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4" />
                      Probar BiS en DPS Calc
                    </button>
                    {selectedUnit.evolutionMaterials.length > 0 && (
                      <button
                        onClick={() => onCreateEvoChecklist(selectedUnit)}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 text-xs font-semibold transition cursor-pointer"
                      >
                        <ListChecks className="w-4 h-4" />
                        Rastrear Evolución
                      </button>
                    )}
                  </div>
                </div>

                {/* Base Stats Row */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <div className="p-2.5 rounded-xl bg-slate-950/75 border border-white/10">
                    <div className="text-[10px] text-slate-400 uppercase">DMG Base</div>
                    <div className="text-base font-black text-white">
                      {selectedUnit.dmg > 0 ? formatCompact(selectedUnit.dmg) : 'N/D'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950/75 border border-white/10">
                    <div className="text-[10px] text-slate-400 uppercase">SPA</div>
                    <div className="text-base font-black text-white">{selectedUnit.spa}s</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950/75 border border-white/10">
                    <div className="text-[10px] text-slate-400 uppercase">Crit / Crit DMG</div>
                    <div className="text-base font-black text-amber-300">
                      {Math.round(selectedUnit.critChance * 100)}% / +{Math.round(selectedUnit.critDmg * 100)}%
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-950/75 border border-white/10">
                    <div className="text-[10px] text-slate-400 uppercase">DPS Base</div>
                    <div className="text-base font-black text-cyan-300">
                      {selectedUnit.effectiveCritDps > 0 ? formatCompact(selectedUnit.effectiveCritDps) : 'N/D'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-fuchsia-500/10 border border-fuchsia-400/30">
                    <div className="text-[10px] text-fuchsia-300 uppercase">DPS BiS (5★ RB)</div>
                    <div className="text-base font-black text-fuchsia-200">
                      {bis.projectedBisDps > 0 ? formatCompact(bis.projectedBisDps) : 'N/D'}
                    </div>
                  </div>
                </div>

                {selectedUnit.auditWarnings.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/35 text-amber-200 text-xs space-y-1">
                    {selectedUnit.auditWarnings.map((w, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* BEST-IN-SLOT BUILD CARD */}
              <div className="glass-panel rounded-2xl p-5 border-fuchsia-500/30 space-y-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-fuchsia-300" />
                    <h3 className="text-base font-black text-white">
                      Build Best-in-Slot (Poder al 100%)
                    </h3>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedUnit.roleTags.map((rt) => (
                      <span
                        key={rt}
                        className="px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-400/30 text-cyan-200 text-[11px] font-semibold"
                      >
                        {rt}
                      </span>
                    ))}
                  </div>
                </div>

                <p className="text-xs text-slate-300 bg-slate-950/60 p-3 rounded-xl border border-white/5">
                  {bis.playstyleSummary}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Mutation */}
                  <div className="p-3.5 rounded-xl bg-slate-950/75 border border-cyan-400/25">
                    <div className="text-[11px] font-bold uppercase text-cyan-300 mb-1">
                      1. Mutación Ideal
                    </div>
                    <div className="text-base font-black text-white">{bis.mutationName}</div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      Alternativa económica: <span className="text-slate-200">{bis.altMutationName}</span>
                    </div>
                  </div>

                  {/* Double Trait */}
                  <div className="p-3.5 rounded-xl bg-slate-950/75 border border-fuchsia-400/25">
                    <div className="text-[11px] font-bold uppercase text-fuchsia-300 mb-1">
                      2. Trait Óptimo / Combo Doble
                    </div>
                    <div className="text-base font-black text-white">
                      {bis.primaryTraitName}{' '}
                      <span className="text-fuchsia-400">+</span> {bis.secondaryTraitName}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      Prioridad 1º: <span className="text-slate-200">{bis.primaryTraitName}</span> · 2º slot:{' '}
                      <span className="text-slate-200">{bis.secondaryTraitName}</span>
                    </div>
                  </div>

                  {/* Accessory */}
                  <div className="p-3.5 rounded-xl bg-slate-950/75 border border-emerald-400/25">
                    <div className="text-[11px] font-bold uppercase text-emerald-300 mb-1 flex items-center gap-1">
                      <Shield className="w-3.5 h-3.5" />
                      3. Accesorio / Reliquia BiS
                    </div>
                    <div className="text-base font-black text-white">{bis.recommendedSetName}</div>
                    {bis.accessoryMode === 'exclusive' && bis.exclusiveAccessory ? (
                      <div className="text-[11px] text-emerald-200 mt-1">
                        Exclusivo: {bis.exclusiveAccessory.setBonus} · {bis.exclusiveAccessory.obtainNote}
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-400 mt-1 space-y-0.5">
                        <div>
                          Piezas: <span className="text-slate-200">{bis.recommendedTop?.name}</span> +{' '}
                          <span className="text-slate-200">{bis.recommendedBottom?.name}</span>
                        </div>
                        <div>Main 3★: {bis.recommendedMainRoll}</div>
                        <div>Sub 3★: {bis.recommendedSubRoll}</div>
                      </div>
                    )}
                  </div>

                  {/* Stars */}
                  <div className="p-3.5 rounded-xl bg-slate-950/75 border border-amber-400/25">
                    <div className="text-[11px] font-bold uppercase text-amber-300 mb-1 flex items-center gap-1">
                      <Star className="w-3.5 h-3.5" />
                      4. Nivel de Estrellas
                    </div>
                    <div className="text-base font-black text-amber-200">
                      5★ Doradas (3.30x) → 5★ Rainbow (4.00x)
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">{bis.starReason}</div>
                    <div className="text-[11px] text-violet-300 font-mono mt-1">
                      Ability CDR BiS: {Math.round(bis.projectedAbilityCdr * 100)}% · Boss DPS:{' '}
                      {formatCompact(bis.projectedBossDps)}/s
                    </div>
                  </div>
                </div>
              </div>

              {/* Kit: Ability, Passives, 3★, Bonds, Synergy, Transformation, Evolution */}
              <div className="glass-panel rounded-2xl p-5 space-y-4">
                <h3 className="text-sm font-black uppercase tracking-wider text-slate-200 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-300" />
                  Kit Completo del Personaje
                </h3>

                {selectedUnit.ability && (
                  <div className="p-3.5 rounded-xl bg-slate-950/70 border border-white/10">
                    <div className="text-[11px] font-bold uppercase text-fuchsia-300 mb-1">Habilidad Activa</div>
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
                  <div className="p-3.5 rounded-xl bg-slate-950/70 border border-white/10 space-y-1.5">
                    <div className="text-[11px] font-bold uppercase text-cyan-300">Pasivas</div>
                    {selectedUnit.passives.map((p, i) => (
                      <p key={i} className="text-xs text-slate-200 leading-relaxed">
                        • {p}
                      </p>
                    ))}
                  </div>
                )}

                {selectedUnit.threeStarPassive && (
                  <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/30">
                    <div className="text-[11px] font-bold uppercase text-amber-300 mb-1">
                      ★ Pasiva de 3 Estrellas
                    </div>
                    <p className="text-xs text-amber-100 leading-relaxed">{selectedUnit.threeStarPassive}</p>
                  </div>
                )}

                {selectedUnit.transformation && (
                  <div className="p-3.5 rounded-xl bg-violet-500/10 border border-violet-400/35 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-violet-300">
                        Transformación: {selectedUnit.transformation.name}
                      </span>
                      <span className="text-xs font-black text-white">
                        {formatCompact(selectedUnit.transformation.dmg)} DMG / {selectedUnit.transformation.spa}s SPA
                      </span>
                    </div>
                    {selectedUnit.transformation.ability && (
                      <p className="text-xs text-slate-200">
                        <strong className="text-violet-300">Habilidad:</strong> {selectedUnit.transformation.ability}
                      </p>
                    )}
                    {selectedUnit.transformation.passives.map((tp, i) => (
                      <p key={i} className="text-xs text-slate-300">
                        • {tp}
                      </p>
                    ))}
                  </div>
                )}

                {(selectedUnit.bonds.length > 0 || selectedUnit.synergyName) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {selectedUnit.synergyName && (
                      <div className="p-3.5 rounded-xl bg-indigo-500/10 border border-indigo-400/30">
                        <div className="text-[11px] font-bold uppercase text-indigo-300 flex items-center gap-1 mb-1">
                          <Users className="w-3.5 h-3.5" />
                          Sinergia: {selectedUnit.synergyName}
                        </div>
                        <p className="text-xs text-slate-200">{selectedUnit.synergyEffect}</p>
                      </div>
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
                  <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-400/25 space-y-2.5">
                    <div className="text-[11px] font-bold uppercase text-emerald-300">
                      Cadena de Evolución & Materiales
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {selectedUnit.evolvesFromId && unitById.get(selectedUnit.evolvesFromId) && (
                        <>
                          <button
                            onClick={() => onSelectUnitId(selectedUnit.evolvesFromId!)}
                            className="px-2.5 py-1 rounded-lg bg-slate-900 border border-white/15 hover:border-emerald-400 text-slate-200 cursor-pointer"
                          >
                            {unitById.get(selectedUnit.evolvesFromId)!.displayName}
                          </button>
                          <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
                        </>
                      )}
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-500/25 border border-emerald-400/50 font-bold text-white">
                        {selectedUnit.displayName}
                      </span>
                      {selectedUnit.evolvesIntoIds.map((eid) => {
                        const target = unitById.get(eid);
                        if (!target) return null;
                        return (
                          <span key={eid} className="inline-flex items-center gap-2">
                            <ArrowRight className="w-3.5 h-3.5 text-emerald-400" />
                            <button
                              onClick={() => onSelectUnitId(eid)}
                              className="px-2.5 py-1 rounded-lg bg-slate-900 border border-emerald-400/40 hover:bg-emerald-500/20 text-emerald-200 font-semibold cursor-pointer"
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
                            Material: <strong>{m.name}</strong>
                          </span>
                        ))}
                      </div>
                    )}
                    {selectedUnit.evolutionNote && (
                      <p className="text-[11px] text-emerald-200/90">{selectedUnit.evolutionNote}</p>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="glass-panel rounded-2xl p-10 text-center text-slate-400 text-sm">
              Selecciona una unidad de la izquierda para ver su Build Best-in-Slot.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
