import { useEffect, useMemo, useState } from 'react';
import {
  Map as MapIcon,
  Package,
  Shield,
  Skull,
  Sword,
  Search,
  Dices,
  AlertTriangle,
  Store,
  Layers,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  CalibrationConfig,
  EvolutionChecklistEntry,
  InventoryUnitEntry,
  NormalizedDatabase,
  RngTrackerItem,
} from '../types/database';
import { UnitAvatar } from '../components/UnitAvatar';
import { TiltCard3D } from '../components/TiltCard3D';
import { GachaSimulator3D } from '../components/GachaSimulator3D';
import { formatDropRate } from '../utils/format';
import { RngTrackerPage } from './RngTrackerPage';
import { getDayLabel, useI18n } from '../i18n/I18nContext';
import { soundEngine } from '../audio/soundEngine';

export type FarmingSubTab = 'sim3d' | 'zones' | 'raids' | 'accessories' | 'materials' | 'rng' | 'weapons';

interface FarmingGuidePageProps {
  db: NormalizedDatabase;
  calibration: CalibrationConfig;
  showRemoteImages: boolean;
  activeSubTab: FarmingSubTab;
  onChangeSubTab: (tab: FarmingSubTab) => void;
  initialSearch?: string;
  onConsumeInitialSearch?: () => void;
  trackers: RngTrackerItem[];
  checklists: EvolutionChecklistEntry[];
  onUpdateTrackers: (items: RngTrackerItem[]) => void;
  onUpdateChecklists: (entries: EvolutionChecklistEntry[]) => void;
  onTrackDropInRng: (label: string, sourceName: string, dropRatePct: number) => void;
  onSaveToInventory: (entry: InventoryUnitEntry) => void;
  onOpenUnit: (unitId: string) => void;
  onNotify?: (msg: string) => void;
}

export function FarmingGuidePage({
  db,
  calibration,
  showRemoteImages,
  activeSubTab,
  onChangeSubTab,
  initialSearch,
  onConsumeInitialSearch,
  trackers,
  checklists,
  onUpdateTrackers,
  onUpdateChecklists,
  onTrackDropInRng,
  onSaveToInventory,
  onOpenUnit,
  onNotify,
}: FarmingGuidePageProps) {
  const { lang, t } = useI18n();
  const [search, setSearch] = useState('');
  const [matCategory, setMatCategory] = useState<string>('All');
  const [worldFilter, setWorldFilter] = useState<'All' | 1 | 2>('All');

  useEffect(() => {
    if (initialSearch) {
      setSearch(initialSearch);
      onConsumeInitialSearch?.();
    }
  }, [initialSearch, onConsumeInitialSearch]);

  const unitById = useMemo(() => new Map(db.units.map((u) => [u.id, u])), [db.units]);
  const matById = useMemo(() => new Map(db.materials.map((m) => [m.id, m])), [db.materials]);
  const accById = useMemo(() => new Map(db.accessories.map((a) => [a.id, a])), [db.accessories]);

  const filteredMaterials = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.materials.filter((m) => {
      if (matCategory !== 'All' && m.category !== matCategory) return false;
      if (q) {
        const hay = [m.name, m.description, ...m.sources.map((s) => s.name)].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [db.materials, matCategory, search]);

  const specialAccessories = useMemo(
    () =>
      db.accessories.filter(
        (a) =>
          a.slot === 'Special' &&
          (!search.trim() ||
            (a.name + a.obtainNote + (a.exclusiveUnitName || '')).toLowerCase().includes(search.toLowerCase())),
      ),
    [db.accessories, search],
  );

  const accessorySets = useMemo(() => {
    const map = new Map<
      string,
      { setName: string; setBonus: string; top?: (typeof db.accessories)[0]; bottom?: (typeof db.accessories)[0] }
    >();
    for (const a of db.accessories) {
      if (a.slot === 'Special') continue;
      const key = a.setName || a.name;
      if (!map.has(key)) map.set(key, { setName: key, setBonus: a.setBonus || '' });
      const entry = map.get(key)!;
      if (a.slot === 'Top') entry.top = a;
      else entry.bottom = a;
    }
    const q = search.trim().toLowerCase();
    return [...map.values()].filter(
      (s) =>
        !q ||
        (s.setName + s.setBonus + (s.top?.name || '') + (s.bottom?.name || '')).toLowerCase().includes(q),
    );
  }, [db.accessories, search]);

  const filteredZones = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.zones
      .filter((z) => {
        if (worldFilter !== 'All' && z.world !== worldFilter) return false;
        if (q) {
          const hay = [z.name, z.unlockRequirement, ...z.drops.map((d) => d.itemName)].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.zoneNumber - a.zoneNumber);
  }, [db.zones, worldFilter, search]);

  const filteredRaids = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.raids
      .filter((r) => !r.archived)
      .filter((r) => {
        if (!q) return true;
        const hay = [r.name, r.group, r.description, ...r.shopItems.map((si) => si.itemName)].join(' ').toLowerCase();
        return hay.includes(q);
      });
  }, [db.raids, search]);

  const subTabs: { id: FarmingSubTab; label: string; icon: typeof MapIcon }[] = [
    { id: 'sim3d', label: t('✨ Simulador 3D (Gacha & Traits)', '✨ 3D Simulator (Gacha & Traits)'), icon: Sparkles },
    { id: 'zones', label: `${t('Zonas', 'Zones')} (${db.zones.length})`, icon: MapIcon },
    { id: 'raids', label: t('Raids, Crusher & Torres', 'Raids, Crusher & Towers'), icon: Skull },
    { id: 'accessories', label: `${t('Accesorios', 'Accessories')} (${db.accessories.length})`, icon: Shield },
    { id: 'materials', label: `${t('Materiales', 'Materials')} (${db.materials.length})`, icon: Package },
    { id: 'rng', label: `${t('Rastreador RNG', 'RNG Tracker')} (${trackers.length})`, icon: Dices },
    { id: 'weapons', label: `${t('Armas', 'Weapons')} (${db.weapons.length})`, icon: Sword },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black text-white flex items-center gap-2">
          <MapIcon className="w-6 h-6 text-emerald-300" />
          {t('Guía de Farmeo, Reliquias & Simulador RNG', 'Farming Guide, Relics & RNG Simulator')}
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          {t(
            'Zonas 1–26, Raids, World Raid Crusher, cartas 3D de Accesorios, Materiales limpios y calculadora de probabilidad acumulada de drops.',
            'Zones 1–26, Raids, World Raid Crusher, 3D Accessory cards, audited Materials, and cumulative drop probability simulator.',
          )}
        </p>
      </div>

      {/* Sub-Tabs + Search */}
      <div className="glass-panel rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {subTabs.map((st) => {
            const Icon = st.icon;
            const active = activeSubTab === st.id;
            return (
              <button
                key={st.id}
                onClick={() => {
                  soundEngine.playClick();
                  onChangeSubTab(st.id);
                }}
                onMouseEnter={() => soundEngine.playHover()}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                  active
                    ? 'btn-anime-emerald text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.65)]'
                    : 'bg-slate-950/70 border-white/10 text-slate-300 hover:text-white hover:border-emerald-400/40'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {st.label}
              </button>
            );
          })}
        </div>

        {activeSubTab !== 'rng' && activeSubTab !== 'sim3d' && (
          <div className="relative lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('Filtrar por nombre, zona o drop...', 'Filter by name, zone, or drop...')}
              className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-950/85 border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* 3D GACHA, WEATHER & TRAIT SHARDS SIMULATOR */}
      {activeSubTab === 'sim3d' && (
        <GachaSimulator3D
          db={db}
          calibration={calibration}
          showRemoteImages={showRemoteImages}
          onSaveToInventory={onSaveToInventory}
          onOpenUnit={onOpenUnit}
          onNotify={onNotify}
        />
      )}

      {/* RNG TRACKER & EVOLUTION CHECKLISTS TAB */}
      {activeSubTab === 'rng' && (
        <RngTrackerPage
          db={db}
          trackers={trackers}
          checklists={checklists}
          onUpdateTrackers={onUpdateTrackers}
          onUpdateChecklists={onUpdateChecklists}
          onNotify={onNotify}
          embedded
        />
      )}

      {/* MATERIALS TAB */}
      {activeSubTab === 'materials' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {['All', 'Crafting Items', 'Essences', 'Miscellaneous Items', 'Potions', 'Currencies'].map((c) => (
              <button
                key={c}
                onClick={() => {
                  soundEngine.playClick();
                  setMatCategory(c);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                  matCategory === c
                    ? 'bg-fuchsia-500/25 border-fuchsia-400 text-white'
                    : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                {c === 'All' ? t('Todas las categorías', 'All Categories') : c}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredMaterials.map((m) => {
              const bestDropSource = m.sources.find((s) => s.dropRatePct && s.dropRatePct > 0);
              return (
                <div key={m.id} className="glass-panel rounded-2xl p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-2.5">
                    <div className="flex items-start gap-3">
                      <UnitAvatar
                        name={m.name}
                        imageUrl={m.imageUrl}
                        showRemoteImages={showRemoteImages}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-sm text-white">{m.name}</div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                            {m.category}
                          </span>
                          {m.merchantPrice && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/30">
                              Merchant: {m.merchantPrice}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed line-clamp-3">{m.description}</p>

                    {m.sources.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-[10px] font-bold uppercase text-emerald-300">
                          {t('Dónde farmear', 'Where to farm')}
                        </div>
                        {m.sources.map((s, idx) => (
                          <div
                            key={idx}
                            className="flex items-center justify-between text-[11px] px-2 py-1 rounded-lg bg-slate-950/70 border border-white/5"
                          >
                            <span className="text-slate-200 truncate">
                              <span className="text-slate-500 mr-1">[{s.type}]</span>
                              {s.name}
                            </span>
                            {s.dropRatePct !== undefined ? (
                              <span className="font-mono font-bold text-emerald-300 shrink-0 ml-2">
                                {formatDropRate(s.dropRatePct)}
                              </span>
                            ) : s.note ? (
                              <span className="text-slate-400 shrink-0 ml-2">{s.note}</span>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    )}

                    {(m.usedForUnitIds.length > 0 || m.usedForAccessoryIds.length > 0) && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {m.usedForUnitIds.map((uid) => {
                          const u = unitById.get(uid);
                          if (!u) return null;
                          return (
                            <button
                              key={uid}
                              onClick={() => onOpenUnit(uid)}
                              className="text-[10px] px-2 py-0.5 rounded-md bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-400/35 text-fuchsia-200 cursor-pointer"
                            >
                              Evo: {u.displayName}
                            </button>
                          );
                        })}
                        {m.usedForAccessoryIds.map((aid) => {
                          const a = accById.get(aid);
                          if (!a) return null;
                          return (
                            <span
                              key={aid}
                              className="text-[10px] px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-400/35 text-cyan-200"
                            >
                              Craft: {a.name}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {bestDropSource && bestDropSource.dropRatePct && (
                    <button
                      onClick={() =>
                        onTrackDropInRng(m.name, bestDropSource.name, bestDropSource.dropRatePct!)
                      }
                      className="btn-anime-primary w-full py-1.5 px-3 rounded-xl text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Dices className="w-3.5 h-3.5" />
                      {t(
                        `Rastrear (${formatDropRate(bestDropSource.dropRatePct)}) en RNG`,
                        `Track (${formatDropRate(bestDropSource.dropRatePct)}) in RNG`,
                      )}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ACCESSORIES TAB (3D Interactive Cards) */}
      {activeSubTab === 'accessories' && (
        <div className="space-y-6">
          <div className="space-y-3">
            <h2 className="text-sm font-black uppercase tracking-wider text-amber-300 flex items-center gap-2">
              <Shield className="w-4 h-4" />
              {t('Reliquias Especiales Exclusivas (Cartas 3D)', 'Exclusive Special Relics (3D Cards)')} ({specialAccessories.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {specialAccessories.map((a) => (
                <TiltCard3D
                  key={a.id}
                  rarity="Divine"
                  hoverSound
                  maxTilt={6}
                  className="glass-panel rounded-2xl p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3 relative z-0">
                    <div className="flex items-center gap-3">
                      <UnitAvatar
                        name={a.name}
                        imageUrl={a.imageUrl}
                        showRemoteImages={showRemoteImages}
                        size="sm"
                      />
                      <div>
                        <div className="font-black text-sm text-white">{a.name}</div>
                        {a.exclusiveUnitName && (
                          <button
                            onClick={() => a.exclusiveUnitId && onOpenUnit(a.exclusiveUnitId)}
                            className="text-xs text-fuchsia-300 hover:underline cursor-pointer"
                          >
                            {t('Exclusivo para:', 'Exclusive to:')} {a.exclusiveUnitName}
                          </button>
                        )}
                      </div>
                    </div>
                    {a.specialDmgBonusPct && (
                      <span className="px-2.5 py-1 rounded-lg bg-amber-500/25 border border-amber-300/55 text-amber-100 text-xs font-black font-mono">
                        +{a.specialDmgBonusPct}% DMG
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 relative z-0">{a.obtainNote}</p>
                  {a.specialEffects.length > 0 && (
                    <ul className="space-y-1 text-xs text-slate-200 bg-slate-950/65 p-3 rounded-xl border border-white/5 relative z-0">
                      {a.specialEffects.map((ef, i) => (
                        <li key={i}>• {ef}</li>
                      ))}
                    </ul>
                  )}
                  {a.craftingMaterialIds.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 relative z-0">
                      {a.craftingMaterialIds.map((mid) => {
                        const mat = matById.get(mid);
                        return (
                          <span
                            key={mid}
                            className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-white/10 text-emerald-300"
                          >
                            {mat?.name || mid}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </TiltCard3D>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-sm font-black uppercase tracking-wider text-cyan-300 flex items-center gap-2">
                <Layers className="w-4 h-4" />
                {t('Sets de Accesorios Top + Bottom (Cartas 3D)', 'Top + Bottom Accessory Sets (3D Cards)')} ({accessorySets.length})
              </h2>
              <span className="text-[11px] text-slate-400">
                1★ = 5% · 2★ = 10% · 3★ = 15% (Main: Crit DMG/CDR/DMG · Sub: Crit/Ability CDR/DOT)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {accessorySets.map((s) => {
                const sample = s.top || s.bottom!;
                return (
                  <TiltCard3D
                    key={s.setName}
                    rarity="Cosmic"
                    hoverSound
                    maxTilt={6}
                    className="glass-panel rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between relative z-0">
                      <h3 className="font-black text-sm text-white">{s.setName}</h3>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-200 border border-cyan-400/35 font-bold">
                        {t('2 Piezas', '2 Pieces')}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-fuchsia-500/12 border border-fuchsia-400/30 text-xs text-fuchsia-100 relative z-0">
                      <strong>Full Set:</strong> {s.setBonus}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs relative z-0">
                      <div className="p-2 rounded-lg bg-slate-950/75 border border-white/5">
                        <div className="text-[10px] text-slate-500 uppercase">Top</div>
                        <div className="font-semibold text-slate-200">{s.top?.name || '—'}</div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-950/75 border border-white/5">
                        <div className="text-[10px] text-slate-500 uppercase">Bottom</div>
                        <div className="font-semibold text-slate-200">{s.bottom?.name || '—'}</div>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-400 relative z-0">{sample.obtainNote}</div>
                    {sample.craftingMaterialIds.length > 0 && (
                      <div className="flex flex-wrap gap-1 relative z-0">
                        {sample.craftingMaterialIds.map((mid) => (
                          <span
                            key={mid}
                            className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-white/10 text-emerald-300"
                          >
                            {matById.get(mid)?.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </TiltCard3D>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ZONES TAB */}
      {activeSubTab === 'zones' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            {(['All', 2, 1] as const).map((w) => (
              <button
                key={String(w)}
                onClick={() => {
                  soundEngine.playClick();
                  setWorldFilter(w);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                  worldFilter === w
                    ? 'bg-emerald-500/25 border-emerald-400 text-white'
                    : 'bg-slate-950/60 border-white/10 text-slate-400'
                }`}
              >
                {w === 'All'
                  ? t(`Todos los Mundos (${db.zones.length})`, `All Worlds (${db.zones.length})`)
                  : `World ${w}`}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredZones.map((z) => (
              <div key={z.id} className="glass-panel glass-panel-hover rounded-2xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-200 border border-indigo-400/35">
                      World {z.world} · {t('Zona', 'Zone')} {z.zoneNumber}
                    </span>
                    <h3 className="font-bold text-sm text-white mt-1.5">{z.name}</h3>
                    <p className="text-[11px] text-slate-400">{z.unlockRequirement}</p>
                  </div>
                </div>

                {z.auditWarnings.length > 0 && (
                  <div className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-lg p-2 flex items-start gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{z.auditWarnings[0]}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  {z.drops.map((d, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-slate-950/75 border border-white/5"
                    >
                      <span className="text-slate-200 font-medium">{d.itemName}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-emerald-300">
                          {formatDropRate(d.dropRatePct)}
                        </span>
                        <button
                          onClick={() => onTrackDropInRng(d.itemName, z.name, d.dropRatePct)}
                          className="p-1 rounded bg-violet-500/25 hover:bg-violet-500/45 text-violet-200 cursor-pointer transition"
                          title={t('Enviar al Rastreador RNG', 'Send to RNG Tracker')}
                        >
                          <Dices className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* RAIDS, CRUSHER, SHOPS & TOWERS TAB */}
      {activeSubTab === 'raids' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredRaids.map((r) => (
              <div key={r.id} className="glass-panel rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-rose-300">{r.group}</span>
                    <h3 className="font-black text-base text-white">{r.name}</h3>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-white/10 font-bold">
                    {r.kind}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{r.description}</p>
                {r.shopItems.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-bold uppercase text-amber-300 flex items-center gap-1">
                      <Store className="w-3.5 h-3.5" />
                      {t('Catálogo de Tienda (Reset cada 7 días)', 'Shop Catalog (Resets every 7 days)')}
                    </div>
                    {r.shopItems.map((si, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-slate-950/75 border border-white/5"
                      >
                        <span className="text-slate-100 font-medium">{si.itemName}</span>
                        <span className="text-amber-300 font-mono text-[11px]">
                          {si.cost} {si.stock ? `· ${si.stock}` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="glass-panel rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-black uppercase text-cyan-300">
                {t('Torre Infinita — Drops por Piso', 'Infinite Tower — Floor Drops')}
              </h3>
              <div className="space-y-1.5">
                {db.tower.unitDrops.map((u, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between text-xs px-3 py-2 rounded-lg bg-slate-950/75 border border-white/5"
                  >
                    <button
                      onClick={() => u.unitId && onOpenUnit(u.unitId)}
                      className="font-bold text-fuchsia-200 hover:underline cursor-pointer"
                    >
                      {u.unitName}
                    </button>
                    <span className="text-cyan-300 font-mono">{u.floors}</span>
                  </div>
                ))}
              </div>
              <div className="text-[10px] font-bold uppercase text-slate-400 pt-2">
                {t('Materiales de Torre', 'Tower Materials')}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {db.tower.materialDrops.map((m, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-950/70 border border-white/5"
                  >
                    <span className="text-slate-200 truncate">{m.materialName}</span>
                    <div className="flex items-center gap-1.5 shrink-0 ml-2">
                      <span className="text-emerald-300 font-mono">
                        {m.dropRatePct !== undefined ? `${m.dropRatePct}%` : m.note}
                      </span>
                      {m.dropRatePct !== undefined && (
                        <button
                          onClick={() => onTrackDropInRng(m.materialName, 'Infinite Tower', m.dropRatePct!)}
                          className="p-0.5 rounded bg-violet-500/20 text-violet-200 cursor-pointer"
                          title={t('Enviar a RNG Tracker', 'Send to RNG Tracker')}
                        >
                          <Dices className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div className="glass-panel rounded-2xl p-5 space-y-2.5">
                <h3 className="text-sm font-black uppercase text-amber-300">
                  {t('Tienda de Trofeos (Unidades Champion)', 'Trophy Shop (Champion Units)')}
                </h3>
                <div className="space-y-1.5">
                  {db.tower.trophyShop.map((tr, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-slate-950/75 border border-white/5"
                    >
                      <span className="text-white font-medium">{tr.itemName}</span>
                      <span className="text-amber-300 font-mono text-[11px]">
                        {tr.cost} {tr.stock ? `(Stock ${tr.stock})` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="glass-panel rounded-2xl p-5 space-y-2.5">
                <h3 className="text-sm font-black uppercase text-emerald-300">
                  {t('Tienda de Gremio & Horario Torres Elementales', 'Guild Shop & Element Tower Schedule')}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {db.tower.guildShop.map((g, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-slate-950/75 border border-white/5"
                    >
                      <span className="text-slate-200">{g.itemName}</span>
                      <span className="text-emerald-300 font-mono">{g.cost}</span>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-2">
                  {db.tower.elementSchedule.map((d) => (
                    <div
                      key={d.day}
                      className="p-2 rounded-lg bg-slate-950/70 border border-white/5 text-center text-[11px]"
                    >
                      <div className="text-slate-400">{getDayLabel(d.day, lang)}</div>
                      <div className="font-bold text-white">{d.element}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WEAPONS TAB */}
      {activeSubTab === 'weapons' && (
        <div className="glass-panel rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">{t('Arma', 'Weapon')}</th>
                  <th className="px-4 py-3">{t('Categoría', 'Tier')}</th>
                  <th className="px-4 py-3">{t('Daño', 'Damage')}</th>
                  <th className="px-4 py-3">{t('Costo / Origen', 'Cost / Source')}</th>
                  <th className="px-4 py-3">{t('Estado', 'Status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {db.weapons
                  .filter((w) => !search.trim() || w.name.toLowerCase().includes(search.toLowerCase()))
                  .map((w) => (
                    <tr key={w.id} className="hover:bg-white/5">
                      <td className="px-4 py-2.5 font-bold text-white">{w.name}</td>
                      <td className="px-4 py-2.5 text-slate-300">{w.tier}</td>
                      <td className="px-4 py-2.5 font-mono font-bold text-cyan-300">{w.damageLabel}</td>
                      <td className="px-4 py-2.5 text-slate-300">{w.cost || w.note || t('Especial', 'Special')}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            w.obtainable
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {w.obtainable ? t('Obtenible', 'Obtainable') : t('Limitada', 'Unobtainable')}
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
