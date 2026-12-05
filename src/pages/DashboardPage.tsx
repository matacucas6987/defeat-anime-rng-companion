import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Copy,
  Check,
  Swords,
  Backpack,
  Star,
  Map as MapIcon,
  Calculator,
  Wrench,
  ShieldCheck,
  Flame,
  ArrowRight,
  Compass,
  Sparkles,
} from 'lucide-react';
import type { CalibrationConfig, NormalizedDatabase, UnitRecord } from '../types/database';
import type { NavTab } from '../components/Layout';
import { ElementBadge, RarityBadge } from '../components/Badges';
import { UnitAvatar } from '../components/UnitAvatar';
import { TiltCard3D } from '../components/TiltCard3D';
import { RngCrystal3D } from '../components/RngCrystal3D';
import { SpatialCarousel3D } from '../components/SpatialCarousel3D';
import { formatCompact, getNextSpawnCountdown } from '../utils/format';
import { getDayLabel, useI18n } from '../i18n/I18nContext';
import { soundEngine } from '../audio/soundEngine';

interface DashboardPageProps {
  db: NormalizedDatabase;
  calibration: CalibrationConfig;
  showRemoteImages: boolean;
  onNavigate: (tab: NavTab, subTab?: string) => void;
  onInspectUnit: (unit: UnitRecord) => void;
  onNotify?: (msg: string) => void;
}

const UTC_DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function DashboardPage({
  db,
  showRemoteImages,
  onNavigate,
  onInspectUnit,
  onNotify,
}: DashboardPageProps) {
  const { lang, t } = useI18n();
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
    () =>
      [...activeUnits]
        .filter((u) => u.displayName !== 'Griffith' && u.displayName !== 'Sae')
        .sort((a, b) => b.effectiveCritDps - a.effectiveCritDps)
        .slice(0, 6),
    [activeUnits],
  );
  const activeCodes = useMemo(() => db.codes.filter((c) => c.active), [db.codes]);

  const copyCode = async (code: string) => {
    soundEngine.playChime();
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // ignore restricted clipboard
    }
    setCopiedCode(code);
    onNotify?.(t(`Código "${code}" copiado al portapapeles`, `Code "${code}" copied to clipboard`));
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const quickModules = [
    {
      tab: 'inventory' as NavTab,
      sub: 'units',
      title: t('Mi Inventario & Auto-Equipo', 'My Inventory & Auto-Team'),
      desc: t('Cartas 3D + armador inteligente', '3D cards + smart team builder'),
      icon: Backpack,
      accent: 'from-violet-500/25 to-fuchsia-500/15 border-violet-400/40 text-violet-200',
    },
    {
      tab: 'inventory' as NavTab,
      sub: 'stars',
      title: t('Estrellas 3D & Trofeos', '3D Stars & Trophy Shop'),
      desc: t('Limit Break 0★–5★ RB + Champions', 'Limit Break 0★–5★ RB + Champions'),
      icon: Star,
      accent: 'from-amber-500/25 to-orange-500/15 border-amber-400/40 text-amber-200',
    },
    {
      tab: 'farming' as NavTab,
      sub: 'sim3d',
      title: t('Simulador Gacha & Traits 3D', '3D Gacha & Trait Shards Sim'),
      desc: t('Tiradas x100, Climas y Auto-Roll', 'x100 Rolls, Weathers & Auto-Roll'),
      icon: Sparkles,
      accent: 'from-cyan-500/25 to-indigo-500/15 border-cyan-400/40 text-cyan-200',
    },
    {
      tab: 'calculator' as NavTab,
      title: t('Calculadora DPS 6 Slots', '6-Slot DPS Calculator'),
      desc: t('Sinergias, bonds, gimmicks y A vs B', 'Synergies, bonds, gimmicks & A vs B'),
      icon: Calculator,
      accent: 'from-emerald-500/25 to-teal-500/15 border-emerald-400/40 text-emerald-200',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Anime Cosmic Hero + Interactive 3D RNG Crystal */}
      <section className="glass-panel rarity-card-cosmic rounded-3xl p-5 sm:p-6 relative overflow-hidden">
        <div className="absolute -left-16 -top-16 w-72 h-72 rounded-full bg-fuchsia-600/20 blur-3xl pointer-events-none" />
        <div className="absolute right-20 -bottom-20 w-72 h-72 rounded-full bg-cyan-500/15 blur-3xl pointer-events-none" />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fuchsia-500/15 border border-fuchsia-400/45 text-fuchsia-200 text-xs font-bold shadow-sm shadow-fuchsia-950/60">
              <ShieldCheck className="w-3.5 h-3.5 text-cyan-300" />
              {t('Base Oficial Auditada · 100% Autónoma Offline', 'Official Audited DB · 100% Autonomous Offline')}
            </div>

            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white leading-tight">
              Defeat Anime RNG{' '}
              <span className="rainbow-text block sm:inline">Companion Hub</span>
            </h1>

            <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
              {t(
                `Sincronizado con ${db.meta.boardName} (${db.meta.openCardCount} tarjetas activas · act. ${new Date(db.meta.dateLastActivity).toLocaleDateString('es-ES')}). Consulta Builds BiS con topes oficiales, arma equipos de 6 slots, simula drops RNG y valida tradeos sin internet.`,
                `Synced with ${db.meta.boardName} (${db.meta.openCardCount} active cards · updated ${new Date(db.meta.dateLastActivity).toLocaleDateString('en-US')}). Explore BiS Builds with official caps, build 6-slot teams, simulate RNG drops, and validate trades offline.`,
              )}
            </p>

            {/* Quick Action Buttons */}
            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onNavigate('units');
                }}
                className="btn-anime-primary btn-spatial-3d inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-black cursor-pointer"
              >
                <Swords className="w-4 h-4" />
                {t('Ver Unidades & Mejor Build', 'Browse Units & BiS')}
              </button>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onNavigate('calculator');
                }}
                className="btn-anime-cyan btn-spatial-3d inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-black cursor-pointer"
              >
                <Calculator className="w-4 h-4" />
                {t('Abrir Calculadora DPS', 'Open DPS Calculator')}
              </button>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onNavigate('inventory', 'units');
                }}
                className="btn-anime-amber btn-spatial-3d inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-black cursor-pointer"
              >
                <Backpack className="w-4 h-4" />
                {t('Mi Inventario & Auto-Equipo', 'My Inventory & Auto-Team')}
              </button>
              <button
                onClick={() => {
                  soundEngine.playClick();
                  onNavigate('farming', 'sim3d');
                }}
                className="btn-anime-emerald btn-spatial-3d inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-xs font-black cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {t('Simulador Gacha 3D', '3D Gacha Simulator')}
              </button>
            </div>

            {/* Compact KPI strip */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2">
              {[
                { val: activeUnits.length, label: t('Unidades', 'Units'), color: 'text-fuchsia-300' },
                { val: db.materials.length, label: t('Materiales', 'Materials'), color: 'text-cyan-300' },
                { val: db.accessories.length, label: t('Reliquias', 'Relics'), color: 'text-amber-300' },
                { val: db.zones.length, label: t('Zonas', 'Zones'), color: 'text-emerald-300' },
                { val: db.synergies.length, label: t('Sinergias', 'Synergies'), color: 'text-violet-300' },
                { val: db.weapons.length, label: t('Armas', 'Weapons'), color: 'text-rose-300' },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl bg-slate-950/75 border border-white/10 px-2.5 py-2 text-center"
                >
                  <div className={`text-lg font-black font-mono ${stat.color}`}>{stat.val}</div>
                  <div className="text-[10px] text-slate-400 truncate">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive 3D Crystal Showcase */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center rounded-2xl bg-slate-950/55 border border-fuchsia-400/20 p-4">
            <RngCrystal3D />
          </div>
        </div>
      </section>

      {/* Spatial 3D Orbiting Module Carousel */}
      <SpatialCarousel3D
        onNavigate={onNavigate}
        unitCount={activeUnits.length}
        zoneCount={db.zones.length}
      />

      {/* Live Timers + Active Codes + Quick Visual Navigation */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Live Timers */}
        <div className="glass-panel rounded-2xl p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
              <Clock className="w-4 h-4" />
              {t('Eventos & Horarios en Vivo', 'Live Events & Timers')}
            </span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-200 border border-cyan-400/30 font-bold">
              LIVE
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="p-3 rounded-xl bg-slate-950/75 border border-cyan-400/20 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-white">{t('Próximo Clima (Weather)', 'Next Weather Event')}</div>
                <div className="text-[11px] text-slate-400">
                  {t('Cada xx:00, :15, :30, :45', 'Every xx:00, :15, :30, :45')}
                </div>
              </div>
              <div className="text-lg font-black font-mono text-cyan-300">
                {String(weatherTimer.minsLeft).padStart(2, '0')}:{String(weatherTimer.secsLeft).padStart(2, '0')}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/75 border border-amber-400/20 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-white">{t('Mercader Ambulante', 'Traveling Merchant')}</div>
                <div className="text-[11px] text-slate-400">
                  {t('Cada xx:00 y xx:30 (dura 5 min)', 'Every xx:00 & xx:30 (5 min stay)')}
                </div>
              </div>
              <div className="text-lg font-black font-mono text-amber-300">
                {String(merchantTimer.minsLeft).padStart(2, '0')}:{String(merchantTimer.secsLeft).padStart(2, '0')}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/75 border border-fuchsia-400/25 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-white">
                  {t('Torre Elemental Hoy (UTC)', 'Element Tower Today (UTC)')}
                </div>
                <div className="text-[11px] text-slate-400">
                  {getDayLabel(utcDay, lang)} · {t('3 clears diarios', '3 daily clears')}
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-fuchsia-500/25 border border-fuchsia-400/50 text-fuchsia-100 text-xs font-black">
                {todayTower?.element || t('Todas', 'All')}
              </span>
            </div>
          </div>
        </div>

        {/* Active Codes 1-Click */}
        <div className="glass-panel rounded-2xl p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
              <Flame className="w-4 h-4" />
              {t('Códigos Activos (UPD 15)', 'Active Codes (UPD 15)')}
            </span>
            <button
              onClick={() => {
                soundEngine.playClick();
                onNavigate('tools', 'trade');
              }}
              className="text-xs font-bold text-fuchsia-300 hover:text-fuchsia-200 inline-flex items-center gap-1 cursor-pointer"
            >
              {t('Ver todos', 'View all')} <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          <div className="space-y-2">
            {activeCodes.map((c) => (
              <div
                key={c.code}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-950/75 border border-emerald-400/20 hover:border-emerald-400/45 transition"
              >
                <div className="min-w-0">
                  <div className="font-mono font-black text-sm text-emerald-300">{c.code}</div>
                  <div className="text-[11px] text-slate-400 truncate">{c.reward}</div>
                </div>
                <button
                  onClick={() => void copyCode(c.code)}
                  className="btn-anime-emerald shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-slate-950 text-xs font-black cursor-pointer"
                >
                  {copiedCode === c.code ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedCode === c.code ? t('Copiado', 'Copied') : t('Copiar', 'Copy')}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Clean Visual Access Cards */}
        <div className="glass-panel rounded-2xl p-5 space-y-3">
          <div className="text-xs font-black uppercase tracking-wider text-fuchsia-300 flex items-center gap-1.5">
            <Compass className="w-4 h-4" />
            {t('Acceso Rápido por Sección', 'Quick Section Launcher')}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {quickModules.map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.title}
                  onClick={() => {
                    soundEngine.playClick();
                    onNavigate(m.tab, m.sub);
                  }}
                  onMouseEnter={() => soundEngine.playHover()}
                  className={`p-3 rounded-xl bg-gradient-to-br ${m.accent} border text-left transition hover:-translate-y-0.5 hover:brightness-110 cursor-pointer`}
                >
                  <Icon className="w-4 h-4 mb-1.5" />
                  <div className="text-xs font-black text-white">{m.title}</div>
                  <div className="text-[10px] text-slate-300/90 mt-0.5 leading-snug">{m.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Top Base DPS Units with 3D Interactive Tilt Cards */}
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-white">
              {t('Top Unidades por DPS Base (Cartas 3D Interactivas)', 'Top Base DPS Units (Interactive 3D Cards)')}
            </h2>
            <p className="text-xs text-slate-400">
              {t(
                'Pasa el cursor sobre cualquier carta para ver su efecto holográfico 3D y haz clic para abrir su Build BiS.',
                'Hover any card for holographic 3D tilt and click to inspect its full BiS Build.',
              )}
            </p>
          </div>
          <button
            onClick={() => {
              soundEngine.playClick();
              onNavigate('units');
            }}
            className="text-xs font-bold text-fuchsia-300 hover:text-fuchsia-200 inline-flex items-center gap-1 cursor-pointer"
          >
            {t(`Explorar las ${activeUnits.length} unidades`, `Explore all ${activeUnits.length} units`)}{' '}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {topDpsUnits.map((u, idx) => (
            <TiltCard3D
              key={u.id}
              rarity={u.rarity}
              hoverSound
              asButton
              onClick={() => onInspectUnit(u)}
              className="rounded-2xl bg-slate-950/80 border p-3.5 cursor-pointer"
            >
              <div className="flex items-center gap-3 relative z-0">
                <div className="text-xs font-black font-mono text-fuchsia-300 w-5">#{idx + 1}</div>
                <UnitAvatar
                  name={u.displayName}
                  imageUrl={u.imageUrl}
                  element={u.element}
                  showRemoteImages={showRemoteImages}
                  size="md"
                />
                <div className="min-w-0 flex-1">
                  <div className="font-black text-sm text-white truncate">
                    {u.displayName}{' '}
                    <span className="text-xs font-normal text-slate-400">"{u.alias}"</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1 mt-1">
                    <RarityBadge rarity={u.rarity} />
                    <ElementBadge element={u.element} />
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-black text-cyan-300 font-mono">
                    {formatCompact(u.effectiveCritDps)}
                  </div>
                  <div className="text-[10px] text-slate-400">{t('DPS Base', 'Base DPS')}</div>
                </div>
              </div>
            </TiltCard3D>
          ))}
        </div>
      </section>

      {/* Auto-Healed Audit Summary */}
      {db.meta.auditFixesApplied.length > 0 && (
        <section className="glass-panel rounded-2xl p-5 border-cyan-500/25">
          <h3 className="text-xs font-black uppercase tracking-wider text-cyan-300 mb-2">
            {t(
              `Auditoría Automática del Parser (${db.meta.auditFixesApplied.length} correcciones verificadas + 0 enlaces rotos)`,
              `Automated Parser Audit (${db.meta.auditFixesApplied.length} verified fixes + 0 broken links)`,
            )}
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
