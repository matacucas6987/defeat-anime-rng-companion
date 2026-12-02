import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Copy,
  Check,
  Swords,
  Sparkles,
  Map as MapIcon,
  Calculator,
  Dices,
  Scale,
  ShieldCheck,
  Flame,
  ArrowRight,
  Compass,
} from 'lucide-react';
import type { CalibrationConfig, NormalizedDatabase, UnitRecord } from '../types/database';
import type { NavTab } from '../components/Layout';
import { ElementBadge, RarityBadge } from '../components/Badges';
import { UnitAvatar } from '../components/UnitAvatar';
import { formatCompact, getNextSpawnCountdown } from '../utils/format';

interface DashboardPageProps {
  db: NormalizedDatabase;
  calibration: CalibrationConfig;
  showRemoteImages: boolean;
  onNavigate: (tab: NavTab) => void;
  onInspectUnit: (unit: UnitRecord) => void;
}

const UTC_DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function DashboardPage({
  db,
  showRemoteImages,
  onNavigate,
  onInspectUnit,
}: DashboardPageProps) {
  const [now, setNow] = useState(() => new Date());
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const weatherTimer = getNextSpawnCountdown(db.schedules.weathersMinutes, now);
  const merchantTimer = getNextSpawnCountdown(db.schedules.merchantMinutes, now);
  const utcDay = UTC_DAY_NAMES[now.getUTCDay()];
  const todayTower = db.tower.elementSchedule.find(
    (d) => d.day.toLowerCase() === utcDay.toLowerCase(),
  );

  const activeUnits = useMemo(() => db.units.filter((u) => !u.archived), [db.units]);
  const topDpsUnits = useMemo(
    () => [...activeUnits].sort((a, b) => b.effectiveCritDps - a.effectiveCritDps).slice(0, 6),
    [activeUnits],
  );
  const activeCodes = useMemo(() => db.codes.filter((c) => c.active), [db.codes]);

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1800);
    } catch {
      setCopiedCode(code);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="glass-panel rounded-2xl p-6 relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-fuchsia-600/15 blur-3xl pointer-events-none" />
        <div className="absolute right-32 -bottom-16 w-48 h-48 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-fuchsia-500/15 border border-fuchsia-400/35 text-fuchsia-200 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              Base de Datos Normalizada · 100% Autónoma Offline
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Defeat Anime RNG <span className="text-transparent bg-clip-text bg-gradient-to-r from-fuchsia-400 to-cyan-300">Companion Hub</span>
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Alimentado directamente desde <span className="text-white font-semibold">{db.meta.boardName}</span>{' '}
              ({db.meta.openCardCount} tarjetas activas · última actualización{' '}
              {new Date(db.meta.dateLastActivity).toLocaleDateString('es-ES')}). Consulta builds BiS, simula equipos con sinergias, rastrea drops RNG y valida tradeos sin internet.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 shrink-0">
            <div className="rounded-xl bg-slate-950/70 border border-white/10 px-4 py-3 text-center">
              <div className="text-xl font-black text-fuchsia-300">{activeUnits.length}</div>
              <div className="text-[11px] text-slate-400">Unidades</div>
            </div>
            <div className="rounded-xl bg-slate-950/70 border border-white/10 px-4 py-3 text-center">
              <div className="text-xl font-black text-cyan-300">{db.materials.length}</div>
              <div className="text-[11px] text-slate-400">Materiales</div>
            </div>
            <div className="rounded-xl bg-slate-950/70 border border-white/10 px-4 py-3 text-center">
              <div className="text-xl font-black text-amber-300">{db.accessories.length}</div>
              <div className="text-[11px] text-slate-400">Reliquias</div>
            </div>
            <div className="rounded-xl bg-slate-950/70 border border-white/10 px-4 py-3 text-center">
              <div className="text-xl font-black text-emerald-300">{db.zones.length}</div>
              <div className="text-[11px] text-slate-400">Zonas</div>
            </div>
            <div className="rounded-xl bg-slate-950/70 border border-white/10 px-4 py-3 text-center">
              <div className="text-xl font-black text-violet-300">{db.synergies.length}</div>
              <div className="text-[11px] text-slate-400">Sinergias</div>
            </div>
            <div className="rounded-xl bg-slate-950/70 border border-white/10 px-4 py-3 text-center">
              <div className="text-xl font-black text-rose-300">{db.weapons.length}</div>
              <div className="text-[11px] text-slate-400">Armas</div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Timers + Active Codes */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="glass-panel rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Clock className="w-4 h-4" />
              Horarios en Vivo
            </span>
            <span className="text-[11px] text-slate-400">Reloj local / UTC</span>
          </div>
          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-slate-950/65 border border-white/10 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-white">Próximo Weather</div>
                <div className="text-[11px] text-slate-400">Cada xx:00, :15, :30, :45</div>
              </div>
              <div className="text-lg font-black font-mono text-cyan-300">
                {String(weatherTimer.minsLeft).padStart(2, '0')}:{String(weatherTimer.secsLeft).padStart(2, '0')}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/65 border border-white/10 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-white">Traveling Merchant</div>
                <div className="text-[11px] text-slate-400">Cada xx:00 y xx:30 (5 min)</div>
              </div>
              <div className="text-lg font-black font-mono text-amber-300">
                {String(merchantTimer.minsLeft).padStart(2, '0')}:{String(merchantTimer.secsLeft).padStart(2, '0')}
              </div>
            </div>
            <div className="p-3 rounded-xl bg-slate-950/65 border border-white/10 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-white">Element Tower Hoy (UTC)</div>
                <div className="text-[11px] text-slate-400">{utcDay} · 3 clears diarios</div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-fuchsia-500/20 border border-fuchsia-400/40 text-fuchsia-200 text-xs font-bold">
                {todayTower?.element || 'Todas'}
              </span>
            </div>
          </div>
        </div>

        {/* Active Codes Quick Card */}
        <div className="glass-panel rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
              <Flame className="w-4 h-4" />
              Códigos Activos (UPD 15)
            </span>
            <button
              onClick={() => onNavigate('trade')}
              className="text-xs text-fuchsia-300 hover:text-fuchsia-200 inline-flex items-center gap-1 cursor-pointer"
            >
              Ver todos <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="space-y-2">
            {activeCodes.map((c) => (
              <div
                key={c.code}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-950/70 border border-white/10"
              >
                <div className="min-w-0">
                  <div className="font-mono font-bold text-sm text-emerald-300">{c.code}</div>
                  <div className="text-[11px] text-slate-400 truncate">{c.reward}</div>
                </div>
                <button
                  onClick={() => void copyCode(c.code)}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 text-xs font-semibold transition cursor-pointer"
                >
                  {copiedCode === c.code ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedCode === c.code ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Quick Module Launcher */}
        <div className="glass-panel rounded-2xl p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-fuchsia-300 flex items-center gap-1.5 mb-3">
            <Compass className="w-4 h-4" />
            Módulos Principales
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { tab: 'units' as NavTab, title: 'Builds BiS', desc: '169 unidades', icon: Swords, accent: 'text-fuchsia-300' },
              { tab: 'traits' as NavTab, title: 'Mutaciones & Traits', desc: 'Tiers + Doble Trait', icon: Sparkles, accent: 'text-amber-300' },
              { tab: 'farming' as NavTab, title: 'Guía de Farmeo', desc: 'Zonas, Raids y Sets', icon: MapIcon, accent: 'text-emerald-300' },
              { tab: 'calculator' as NavTab, title: 'Calculadora DPS', desc: 'Equipo + Sinergias', icon: Calculator, accent: 'text-cyan-300' },
              { tab: 'rng' as NavTab, title: 'Rastreador RNG', desc: '1 - (1 - p)^n', icon: Dices, accent: 'text-violet-300' },
              { tab: 'trade' as NavTab, title: 'Tradeos & Códigos', desc: 'Valor Unobtainable', icon: Scale, accent: 'text-rose-300' },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.tab}
                  onClick={() => onNavigate(m.tab)}
                  className="p-3 rounded-xl bg-slate-950/70 hover:bg-slate-900 border border-white/10 hover:border-fuchsia-400/40 text-left transition cursor-pointer"
                >
                  <Icon className={`w-4 h-4 mb-1.5 ${m.accent}`} />
                  <div className="text-xs font-bold text-white">{m.title}</div>
                  <div className="text-[10px] text-slate-400">{m.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Top DPS Leaderboard from Trello */}
      <section className="glass-panel rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-bold text-white">Top DPS Base (Datos Reales del Trello)</h2>
            <p className="text-xs text-slate-400">
              Haz clic en cualquier unidad para abrir su Build Best-in-Slot y estadísticas completas.
            </p>
          </div>
          <button
            onClick={() => onNavigate('units')}
            className="text-xs font-semibold text-fuchsia-300 hover:text-fuchsia-200 inline-flex items-center gap-1 cursor-pointer"
          >
            Explorar las {activeUnits.length} unidades <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {topDpsUnits.map((u, idx) => (
            <button
              key={u.id}
              onClick={() => onInspectUnit(u)}
              className="glass-panel-hover flex items-center gap-3 p-3.5 rounded-xl bg-slate-950/70 border border-white/10 text-left cursor-pointer"
            >
              <div className="text-xs font-black text-slate-500 w-5">#{idx + 1}</div>
              <UnitAvatar
                name={u.displayName}
                imageUrl={u.imageUrl}
                element={u.element}
                showRemoteImages={showRemoteImages}
                size="md"
              />
              <div className="min-w-0 flex-1">
                <div className="font-bold text-sm text-white truncate">
                  {u.displayName}{' '}
                  <span className="text-xs font-normal text-slate-400">"{u.alias}"</span>
                </div>
                <div className="flex flex-wrap items-center gap-1 mt-1">
                  <RarityBadge rarity={u.rarity} />
                  <ElementBadge element={u.element} />
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-black text-cyan-300">{formatCompact(u.effectiveCritDps)}</div>
                <div className="text-[10px] text-slate-400">DPS Base</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Auto-Healed Trello Audit Summary */}
      {db.meta.auditFixesApplied.length > 0 && (
        <section className="glass-panel rounded-2xl p-5 border-cyan-500/20">
          <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-300 mb-2">
            Saneamiento Automático del Parser ({db.meta.auditFixesApplied.length} correcciones aplicadas al Trello JSON)
          </h3>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-xs text-slate-300">
            {db.meta.auditFixesApplied.map((fix, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="text-cyan-400 font-bold">•</span>
                <span>{fix}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
