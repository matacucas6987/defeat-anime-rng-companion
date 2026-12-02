import { useMemo, useState } from 'react';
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
} from 'lucide-react';
import type { NormalizedDatabase } from '../types/database';
import { UnitAvatar } from '../components/UnitAvatar';
import { formatDropRate } from '../utils/format';

interface FarmingGuidePageProps {
  db: NormalizedDatabase;
  showRemoteImages: boolean;
  onTrackDropInRng: (label: string, sourceName: string, dropRatePct: number) => void;
  onOpenUnit: (unitId: string) => void;
}

type GuideTab = 'materials' | 'accessories' | 'zones' | 'raids' | 'weapons';

export function FarmingGuidePage({
  db,
  showRemoteImages,
  onTrackDropInRng,
  onOpenUnit,
}: FarmingGuidePageProps) {
  const [tab, setTab] = useState<GuideTab>('materials');
  const [search, setSearch] = useState('');
  const [matCategory, setMatCategory] = useState<string>('All');
  const [worldFilter, setWorldFilter] = useState<'All' | 1 | 2>('All');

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

  // Pair Top + Bottom sets cleanly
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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black text-white flex items-center gap-2">
          <MapIcon className="w-6 h-6 text-emerald-300" />
          Guía de Materiales, Accesorios, Zonas y Raids
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Mapa completo de farmeo con tasas exactas de drop del Trello y botón directo para enviar cualquier drop al Rastreador RNG.
        </p>
      </div>

      {/* Sub-Tabs + Search */}
      <div className="glass-panel rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'materials' as GuideTab, label: `Materiales (${db.materials.length})`, icon: Package },
            { id: 'accessories' as GuideTab, label: `Accesorios (${db.accessories.length})`, icon: Shield },
            { id: 'zones' as GuideTab, label: `Zonas (${db.zones.length})`, icon: MapIcon },
            { id: 'raids' as GuideTab, label: 'Raids, Tiendas & Torres', icon: Skull },
            { id: 'weapons' as GuideTab, label: `Armas (${db.weapons.length})`, icon: Sword },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                  tab === t.id
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                    : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="relative md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por nombre, zona o drop..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950/80 border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
          />
        </div>
      </div>

      {/* MATERIALS TAB */}
      {tab === 'materials' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {['All', 'Crafting Items', 'Essences', 'Miscellaneous Items', 'Potions', 'Currencies'].map((c) => (
              <button
                key={c}
                onClick={() => setMatCategory(c)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                  matCategory === c
                    ? 'bg-fuchsia-500/25 border-fuchsia-400 text-white'
                    : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                {c === 'All' ? 'Todas las categorías' : c}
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
                        <div className="text-[10px] font-bold uppercase text-emerald-300">Dónde farmear</div>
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
                      className="w-full py-1.5 px-3 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/35 text-violet-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Dices className="w-3.5 h-3.5" />
                      Rastrear ({formatDropRate(bestDropSource.dropRatePct)}) en RNG Tracker
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ACCESSORIES TAB */}
      {tab === 'accessories' && (
        <div className="space-y-6">
          {/* Special Character-Exclusive Relics */}
          <div className="space-y-3">
            <h2 className="text-sm font-black uppercase tracking-wider text-amber-300 flex items-center gap-2">
              <Shield className="w-4 h-4" />
              Reliquias Especiales Exclusivas ({specialAccessories.length})
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {specialAccessories.map((a) => (
                <div key={a.id} className="glass-panel rounded-2xl p-4 border-amber-400/25 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <UnitAvatar
                        name={a.name}
                        imageUrl={a.imageUrl}
                        showRemoteImages={showRemoteImages}
                        size="sm"
                      />
                      <div>
                        <div className="font-bold text-sm text-white">{a.name}</div>
                        {a.exclusiveUnitName && (
                          <button
                            onClick={() => a.exclusiveUnitId && onOpenUnit(a.exclusiveUnitId)}
                            className="text-xs text-fuchsia-300 hover:underline cursor-pointer"
                          >
                            Exclusivo para: {a.exclusiveUnitName}
                          </button>
                        )}
                      </div>
                    </div>
                    {a.specialDmgBonusPct && (
                      <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-black">
                        +{a.specialDmgBonusPct}% DMG
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">{a.obtainNote}</p>
                  {a.specialEffects.length > 0 && (
                    <ul className="space-y-1 text-xs text-slate-200 bg-slate-950/65 p-3 rounded-xl border border-white/5">
                      {a.specialEffects.map((ef, i) => (
                        <li key={i}>• {ef}</li>
                      ))}
                    </ul>
                  )}
                  {a.craftingMaterialIds.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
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
                </div>
              ))}
            </div>
          </div>

          {/* Standard Top + Bottom Sets */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-sm font-black uppercase tracking-wider text-cyan-300 flex items-center gap-2">
                <Layers className="w-4 h-4" />
                Sets de Accesorios Top + Bottom ({accessorySets.length} sets)
              </h2>
              <span className="text-[11px] text-slate-400">
                Stats aleatorios por pieza: 1★ = 5% · 2★ = 10% · 3★ = 15% (Main: Crit DMG/CDR/DMG · Sub: Crit/Ability CDR/DOT)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {accessorySets.map((s) => {
                const sample = s.top || s.bottom!;
                return (
                  <div key={s.setName} className="glass-panel rounded-2xl p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-sm text-white">{s.setName}</h3>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-200 border border-cyan-400/30">
                        2 Piezas
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-fuchsia-500/10 border border-fuchsia-400/25 text-xs text-fuchsia-100">
                      <strong>Full Set:</strong> {s.setBonus}
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="p-2 rounded-lg bg-slate-950/70 border border-white/5">
                        <div className="text-[10px] text-slate-500 uppercase">Top</div>
                        <div className="font-semibold text-slate-200">{s.top?.name || '—'}</div>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-950/70 border border-white/5">
                        <div className="text-[10px] text-slate-500 uppercase">Bottom</div>
                        <div className="font-semibold text-slate-200">{s.bottom?.name || '—'}</div>
                      </div>
                    </div>
                    <div className="text-[11px] text-slate-400">{sample.obtainNote}</div>
                    {sample.craftingMaterialIds.length > 0 && (
                      <div className="flex flex-wrap gap-1">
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
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ZONES TAB */}
      {tab === 'zones' && (
        <div className="space-y-4">
          <div className="flex gap-2">
            {(['All', 2, 1] as const).map((w) => (
              <button
                key={String(w)}
                onClick={() => setWorldFilter(w)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                  worldFilter === w
                    ? 'bg-emerald-500/25 border-emerald-400 text-white'
                    : 'bg-slate-950/60 border-white/10 text-slate-400'
                }`}
              >
                {w === 'All' ? 'Todos los Mundos (26)' : `World ${w}`}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredZones.map((z) => (
              <div key={z.id} className="glass-panel rounded-2xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
                      World {z.world} · Zona {z.zoneNumber}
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
                          className="p-1 rounded bg-violet-500/20 hover:bg-violet-500/35 text-violet-200 cursor-pointer"
                          title="Enviar a RNG Tracker"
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

      {/* RAIDS, SHOPS & TOWERS TAB */}
      {tab === 'raids' && (
        <div className="space-y-6">
          {/* Raids & Shops */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {db.raids
              .filter((r) => !r.archived)
              .map((r) => (
                <div key={r.id} className="glass-panel rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-rose-300">{r.group}</span>
                      <h3 className="font-bold text-base text-white">{r.name}</h3>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-white/10">
                      {r.kind}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{r.description}</p>
                  {r.shopItems.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-bold uppercase text-amber-300 flex items-center gap-1">
                        <Store className="w-3.5 h-3.5" />
                        Catálogo de Tienda (Reset cada 7 días)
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

          {/* Infinite Tower + Trophy Shop + Guild Shop + Element Towers */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="glass-panel rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-black uppercase text-cyan-300">Infinite Tower — Drops por Piso</h3>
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
              <div className="text-[10px] font-bold uppercase text-slate-400 pt-2">Materiales de Tower</div>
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
                          title="Enviar a RNG Tracker"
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
                <h3 className="text-sm font-black uppercase text-amber-300">Trophy Shop (Champion Units)</h3>
                <div className="space-y-1.5">
                  {db.tower.trophyShop.map((t, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg bg-slate-950/75 border border-white/5"
                    >
                      <span className="text-white font-medium">{t.itemName}</span>
                      <span className="text-amber-300 font-mono text-[11px]">
                        {t.cost} {t.stock ? `(Stock ${t.stock})` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="glass-panel rounded-2xl p-5 space-y-2.5">
                <h3 className="text-sm font-black uppercase text-emerald-300">
                  Guild Shop & Horario Element Towers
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
                      <div className="text-slate-400">{d.day}</div>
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
      {tab === 'weapons' && (
        <div className="glass-panel rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">Arma</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">Daño</th>
                  <th className="px-4 py-3">Costo / Origen</th>
                  <th className="px-4 py-3">Estado</th>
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
                      <td className="px-4 py-2.5 text-slate-300">{w.cost || w.note || 'Especial'}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            w.obtainable
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {w.obtainable ? 'Obtainable' : 'Unobtainable'}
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
