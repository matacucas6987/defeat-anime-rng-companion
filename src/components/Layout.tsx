import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  LayoutDashboard,
  Swords,
  Backpack,
  Calculator,
  Map as MapIcon,
  Wrench,
  Upload,
  Wifi,
  WifiOff,
  Image as ImageIcon,
  Database,
  Download,
  Smartphone,
  CheckCircle2,
  Volume2,
  VolumeX,
  Music,
  RefreshCw,
  Search,
  ChevronRight,
  X,
  Sparkles,
  Zap,
  Package,
  Shield,
  Ticket,
} from 'lucide-react';
import type { NormalizedDatabase } from '../types/database';
import type { UpdateStatus } from '../hooks/useAppUpdater';
import { useI18n } from '../i18n/I18nContext';
import { useGraphics } from '../context/GraphicsContext';
import { soundEngine } from '../audio/soundEngine';
import { CosmicParticlesBg } from './CosmicParticlesBg';

export type NavTab = 'dashboard' | 'units' | 'inventory' | 'calculator' | 'farming' | 'tools';

export interface GlobalSearchHit {
  kind: 'unit' | 'material' | 'accessory' | 'zone' | 'code';
  id: string;
  title: string;
  subtitle: string;
}

interface LayoutProps {
  activeTab: NavTab;
  breadcrumbSub?: string;
  onSelectTab: (tab: NavTab) => void;
  onSelectSearchHit: (hit: GlobalSearchHit) => void;
  db: NormalizedDatabase;
  isOnline: boolean;
  cachedInIdb: boolean;
  showRemoteImages: boolean;
  onToggleRemoteImages: () => void;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  bgmEnabled: boolean;
  bgmPlaying: boolean;
  bgmVolume: number;
  onToggleBgm: () => void;
  onChangeBgmVolume: (vol: number) => void;
  updateStatus: UpdateStatus;
  onCheckUpdates: () => void;
  onOpenImport: () => void;
  canPromptInstall: boolean;
  isAppInstalled: boolean;
  isOfflineFile: boolean;
  onClickInstall: () => void;
  offlineZipAvailable: boolean;
  offlineZipUrl: string;
  offlineZipFilename: string;
  onNotify?: (msg: string) => void;
  children: ReactNode;
}

export function Layout({
  activeTab,
  breadcrumbSub,
  onSelectTab,
  onSelectSearchHit,
  db,
  isOnline,
  cachedInIdb,
  showRemoteImages,
  onToggleRemoteImages,
  sfxEnabled,
  onToggleSfx,
  bgmEnabled,
  bgmPlaying,
  bgmVolume,
  onToggleBgm,
  onChangeBgmVolume,
  updateStatus,
  onCheckUpdates,
  onOpenImport,
  canPromptInstall,
  isAppInstalled,
  isOfflineFile,
  onClickInstall,
  offlineZipAvailable,
  offlineZipUrl,
  offlineZipFilename,
  onNotify,
  children,
}: LayoutProps) {
  const { lang, setLang, t } = useI18n();
  const { isUltra, toggleQuality } = useGraphics();
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const navItems = useMemo(
    () => [
      {
        id: 'dashboard' as NavTab,
        label: t('Inicio', 'Home'),
        shortLabel: t('Inicio', 'Home'),
        desc: t('Panel, Eventos y 3D', 'Hub, Timers & 3D'),
        guide: t(
          'Temporizadores en vivo, códigos activos en 1 clic y Cristal RNG 3D.',
          'Live spawn timers, 1-click active codes, and interactive 3D RNG Crystal.',
        ),
        icon: LayoutDashboard,
        accent: 'from-fuchsia-500 to-cyan-400',
      },
      {
        id: 'units' as NavTab,
        label: t('Unidades & BiS', 'Units & BiS'),
        shortLabel: t('Unidades', 'Units'),
        desc: t('Catálogo 3D & Lab Personaje', '3D Grid & Character Lab'),
        guide: t(
          'Explora las 171 unidades en cuadrícula 3D y abre el laboratorio de cada personaje.',
          'Browse 171 units in a 3D grid and open each character’s interactive lab.',
        ),
        icon: Swords,
        accent: 'from-amber-400 to-fuchsia-500',
      },
      {
        id: 'inventory' as NavTab,
        label: t('Mi Inventario', 'My Inventory'),
        shortLabel: t('Inv.', 'Inv.'),
        desc: t('Cartas 3D, Auto-Equipo & Estrellas', '3D Cards, Auto-Team & Stars'),
        guide: t(
          'Guarda tus unidades reales, arma el mejor equipo automático y planifica Estrellas / Trofeos.',
          'Save your owned units, auto-build optimal 6-slot teams, and plan Limit Break Stars & Trophies.',
        ),
        icon: Backpack,
        accent: 'from-violet-400 to-fuchsia-500',
      },
      {
        id: 'calculator' as NavTab,
        label: t('Calculadora DPS', 'DPS Calculator'),
        shortLabel: t('DPS', 'DPS'),
        desc: t('Equipo 6 Slots · A vs B', '6-Slot Team · A vs B'),
        guide: t(
          'Arma tu equipo de 6 slots con sinergias, bonds, escenarios y alertas de tope.',
          'Build a 6-slot team with synergies, bonds, stage gimmicks, and cap alerts.',
        ),
        icon: Calculator,
        accent: 'from-cyan-400 to-indigo-500',
      },
      {
        id: 'farming' as NavTab,
        label: t('Farmeo & Sim 3D', 'Farming & 3D Sim'),
        shortLabel: t('Sim/Farm', 'Sim/Farm'),
        desc: t('Gacha 3D, Traits, Zonas y Raids', '3D Gacha, Traits, Zones & Raids'),
        guide: t(
          'Simulador 3D de Gacha/Weather/Trait Shards, Zonas 1–26, Raids, Reliquias y Rastreador RNG.',
          '3D Gacha/Weather/Trait Shards Simulator, Zones 1–26, Raids, Relics & RNG Drop Tracker.',
        ),
        icon: MapIcon,
        accent: 'from-emerald-400 to-cyan-400',
      },
      {
        id: 'tools' as NavTab,
        label: t('Tradeos & Herramientas', 'Trade & Tools'),
        shortLabel: t('Tradeos', 'Tools'),
        desc: t('Trade, Traits y JSON', 'Trade, Traits & JSON'),
        guide: t(
          'Valida intercambios, consulta Mutaciones/Rasgos/Estrellas, Códigos y sincroniza Trello.',
          'Validate trades, check Mutations/Traits/Stars, redeem Codes, and sync Trello JSON.',
        ),
        icon: Wrench,
        accent: 'from-rose-400 to-amber-400',
      },
    ],
    [t],
  );

  const activeNav = navItems.find((n) => n.id === activeTab) || navItems[0];

  // Global keyboard shortcut Ctrl+K / Cmd+K
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      } else if (e.key === 'Escape') {
        setSearchFocused(false);
        searchInputRef.current?.blur();
      }
    };
    const onDocClick = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDocClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDocClick);
    };
  }, []);

  const searchHits = useMemo<GlobalSearchHit[]>(() => {
    const q = globalQuery.trim().toLowerCase().replace(/berserker/g, 'berserk');
    if (q.length < 2) return [];
    const results: GlobalSearchHit[] = [];

    for (const u of db.units) {
      if (
        u.displayName.toLowerCase().includes(q) ||
        u.alias.toLowerCase().includes(q) ||
        u.factions.some((f) => f.toLowerCase().includes(q))
      ) {
        results.push({
          kind: 'unit',
          id: u.id,
          title: `${u.displayName} ("${u.alias}")`,
          subtitle: `${u.rarity} · ${u.element} · ${u.damageType}`,
        });
      }
      if (results.length >= 6) break;
    }

    for (const m of db.materials) {
      if (m.name.toLowerCase().includes(q)) {
        results.push({
          kind: 'material',
          id: m.id,
          title: m.name,
          subtitle: `${t('Material', 'Material')} · ${m.category}`,
        });
      }
      if (results.length >= 9) break;
    }

    for (const a of db.accessories) {
      if (
        a.name.toLowerCase().includes(q) ||
        (a.setName || '').toLowerCase().includes(q) ||
        (a.exclusiveUnitName || '').toLowerCase().includes(q)
      ) {
        results.push({
          kind: 'accessory',
          id: a.id,
          title: a.name,
          subtitle: `${t('Accesorio', 'Accessory')} · ${a.setName || a.slot}`,
        });
      }
      if (results.length >= 12) break;
    }

    for (const z of db.zones) {
      if (z.name.toLowerCase().includes(q) || `zone ${z.zoneNumber}`.includes(q) || `zona ${z.zoneNumber}`.includes(q)) {
        results.push({
          kind: 'zone',
          id: z.id,
          title: z.name,
          subtitle: `World ${z.world} · ${z.drops.length} drops`,
        });
      }
      if (results.length >= 14) break;
    }

    for (const c of db.codes) {
      if (c.code.toLowerCase().includes(q) || c.reward.toLowerCase().includes(q)) {
        results.push({
          kind: 'code',
          id: c.code,
          title: c.code,
          subtitle: `${c.active ? t('Código Activo', 'Active Code') : t('Histórico', 'Historical')} · ${c.reward}`,
        });
      }
      if (results.length >= 16) break;
    }

    return results;
  }, [globalQuery, db, t]);

  const handleSelectNav = (tab: NavTab) => {
    soundEngine.playClick();
    onSelectTab(tab);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row relative">
      <CosmicParticlesBg />

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 lg:shrink-0 border-r border-fuchsia-500/15 bg-[#090916]/90 backdrop-blur-xl sticky top-0 h-screen z-20">
        <div className="p-5 border-b border-white/10">
          <button
            onClick={() => handleSelectNav('dashboard')}
            className="flex items-center gap-3 text-left w-full group cursor-pointer"
          >
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-fuchsia-600 via-indigo-600 to-cyan-400 flex items-center justify-center font-black text-white shadow-lg shadow-fuchsia-600/40 group-hover:scale-105 transition">
              DA
            </div>
            <div className="min-w-0">
              <div className="text-sm font-black tracking-wide text-white flex items-center gap-1.5">
                DEFEAT ANIME RNG
              </div>
              <div className="text-[11px] font-bold rainbow-text">
                {isOfflineFile
                  ? t('Edición Portátil Offline', 'Portable Offline Edition')
                  : t('Companion Hub · 100% Offline', 'Companion Hub · 100% Offline')}
              </div>
            </div>
          </button>
        </div>

        {/* 5 Clean Visual Sections */}
        <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
          <div className="px-3 pt-1 pb-1 text-[10px] font-bold uppercase tracking-widest text-slate-500">
            {t('Navegación Principal', 'Main Navigation')}
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelectNav(item.id)}
                onMouseEnter={() => soundEngine.playHover()}
                className={`nav-spatial-3d w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-left cursor-pointer group ${
                  active
                    ? 'bg-gradient-to-r from-fuchsia-600/30 via-indigo-600/20 to-cyan-500/10 text-white border border-fuchsia-400/50 shadow-lg shadow-fuchsia-950/50'
                    : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent hover:border-white/10'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition ${
                    active
                      ? `bg-gradient-to-br ${item.accent} text-slate-950 shadow-md`
                      : 'bg-slate-900/90 text-slate-400 group-hover:text-white border border-white/10'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-black leading-tight truncate">{item.label}</div>
                  <div className={`text-[10px] truncate mt-0.5 ${active ? 'text-fuchsia-200' : 'text-slate-500'}`}>
                    {item.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Bottom Status & Actions */}
        <div className="p-4 border-t border-white/10 space-y-2 text-xs">
          {!isOfflineFile && (
            <div className="space-y-1.5 pb-1">
              {isAppInstalled ? (
                <div className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t('App instalada (PWA)', 'App Installed (PWA)')}
                </div>
              ) : (
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onClickInstall();
                  }}
                  className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl font-bold transition cursor-pointer ${
                    canPromptInstall
                      ? 'btn-anime-emerald text-slate-950'
                      : 'bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  {t('Instalar App', 'Install App')}
                </button>
              )}

              {offlineZipAvailable && (
                <a
                  href={offlineZipUrl}
                  download={offlineZipFilename}
                  onClick={() => soundEngine.playChime()}
                  className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-white/15 text-slate-200 font-semibold transition"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-400" />
                  {t('Descargar Offline (.zip)', 'Download Offline (.zip)')}
                </a>
              )}
            </div>
          )}

          <div className="flex items-center justify-between px-2.5 py-2 rounded-xl bg-slate-900/80 border border-white/5">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              {isOnline ? (
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-amber-400" />
              )}
              {isOnline ? t('En línea', 'Online') : t('Modo Offline', 'Offline Mode')}
            </span>
            <span
              className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30"
              title={t('Base guardada en IndexedDB', 'Database cached in IndexedDB')}
            >
              <Database className="w-3 h-3" />
              {cachedInIdb ? 'IDB OK' : 'Local'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => {
                soundEngine.playToggle(!showRemoteImages);
                onToggleRemoteImages();
              }}
              className={`flex items-center justify-center gap-1 px-2 py-2 rounded-xl border text-[11px] font-bold transition cursor-pointer ${
                showRemoteImages
                  ? 'bg-slate-900/80 border-white/10 text-slate-200 hover:border-cyan-400/40'
                  : 'bg-amber-500/15 border-amber-400/40 text-amber-200'
              }`}
              title={t('Alternar imágenes remotas de Trello', 'Toggle remote Trello images')}
            >
              <ImageIcon className="w-3.5 h-3.5 shrink-0" />
              {showRemoteImages ? t('Img ON', 'Img ON') : 'OFFLINE'}
            </button>

            <button
              onClick={() => {
                soundEngine.playClick();
                onOpenImport();
              }}
              className="flex items-center justify-center gap-1 px-2 py-2 rounded-xl bg-fuchsia-600/20 hover:bg-fuchsia-600/35 border border-fuchsia-400/45 text-fuchsia-200 text-[11px] font-bold transition cursor-pointer"
              title={t('Importar nuevo JSON de Trello', 'Import updated Trello JSON')}
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              JSON
            </button>
          </div>

          <div className="text-[10px] text-slate-500 px-1 truncate" title={db.meta.sourceLabel}>
            {t('Fuente:', 'Source:')} {db.meta.sourceLabel}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0 relative z-10">
        {/* Unified Top Header Bar (Desktop single-row + Mobile clean 2-row, zero overlap) */}
        <header className="sticky top-0 z-30 border-b border-fuchsia-500/15 bg-[#090916]/92 backdrop-blur-xl px-3 sm:px-6 py-2">
          <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
            {/* Row 1 on Mobile / Left Breadcrumbs on Desktop */}
            <div className="flex items-center justify-between gap-2 min-w-0 lg:flex-1">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="lg:hidden w-8 h-8 shrink-0 rounded-xl bg-gradient-to-br from-fuchsia-600 to-cyan-400 flex items-center justify-center font-black text-xs text-white shadow-md shadow-fuchsia-700/40">
                  DA
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 text-xs font-bold text-slate-300 min-w-0">
                    <button
                      onClick={() => handleSelectNav('dashboard')}
                      className="text-slate-400 hover:text-fuchsia-300 transition cursor-pointer hidden sm:inline shrink-0"
                    >
                      DAR Hub
                    </button>
                    <ChevronRight className="w-3.5 h-3.5 text-slate-600 hidden sm:inline shrink-0" />
                    <span className="text-white font-black truncate">{activeNav.label}</span>
                    {breadcrumbSub && (
                      <>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-600 shrink-0 hidden xl:inline" />
                        <span className="text-fuchsia-300 truncate hidden xl:inline max-w-[160px]">
                          {breadcrumbSub}
                        </span>
                      </>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400 truncate hidden lg:block max-w-xs xl:max-w-md">
                    {activeNav.guide}
                  </p>
                </div>
              </div>

              {/* Mobile-only Row 1 Right Controls: ES/EN + Update + Install + JSON (fits cleanly at 390px) */}
              <div className="flex lg:hidden items-center gap-1 shrink-0">
                <div
                  className="inline-flex items-center rounded-xl bg-slate-950/90 border border-white/15 p-0.5 shrink-0"
                  role="group"
                  aria-label={t('Selector de idioma móvil', 'Mobile language switcher')}
                >
                  <button
                    onClick={() => {
                      if (lang !== 'es') {
                        soundEngine.playToggle(true);
                        setLang('es');
                      }
                    }}
                    className={`px-1.5 py-1 rounded-lg text-[10px] font-black cursor-pointer ${
                      lang === 'es'
                        ? 'bg-gradient-to-r from-fuchsia-600 to-indigo-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                    title="Español"
                  >
                    ES
                  </button>
                  <button
                    onClick={() => {
                      if (lang !== 'en') {
                        soundEngine.playToggle(true);
                        setLang('en');
                      }
                    }}
                    className={`px-1.5 py-1 rounded-lg text-[10px] font-black cursor-pointer ${
                      lang === 'en'
                        ? 'bg-gradient-to-r from-cyan-600 to-indigo-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                    title="English"
                  >
                    EN
                  </button>
                </div>

                {!isOfflineFile && (
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      onCheckUpdates();
                    }}
                    disabled={updateStatus === 'checking' || updateStatus === 'updating'}
                    className={`relative p-1.5 rounded-lg border shrink-0 disabled:opacity-60 ${
                      updateStatus === 'update-available'
                        ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                        : 'bg-slate-900/90 border-white/15 text-slate-300'
                    }`}
                    title={t('Buscar Actualizaciones', 'Check for Updates')}
                    aria-label={t('Buscar Actualizaciones', 'Check for Updates')}
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        updateStatus === 'checking' || updateStatus === 'updating' ? 'animate-spin text-cyan-300' : ''
                      }`}
                    />
                    {updateStatus === 'update-available' && (
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping absolute -top-0.5 -right-0.5" />
                    )}
                  </button>
                )}

                {!isOfflineFile && !isAppInstalled && (
                  <button
                    onClick={() => {
                      soundEngine.playClick();
                      onClickInstall();
                    }}
                    className="p-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 shrink-0"
                    title={t('Instalar App', 'Install App')}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenImport();
                  }}
                  className="p-1.5 rounded-lg bg-fuchsia-600/25 border border-fuchsia-400/40 text-fuchsia-200 shrink-0"
                  title={t('Importar JSON', 'Import JSON')}
                >
                  <Upload className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Row 2 on Mobile / Right Toolbar on Desktop: Search + ES/EN (desktop) + Music + SFX + Update (desktop) */}
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 lg:shrink-0">
              {/* Global Search */}
              <div ref={searchBoxRef} className="relative flex-1 min-w-0 lg:flex-initial lg:w-44 xl:w-52">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  value={globalQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setGlobalQuery(e.target.value);
                    setSearchFocused(true);
                  }}
                  placeholder={t('Buscar unidad, zona, drop... (Ctrl+K)', 'Search unit, zone, drop... (Ctrl+K)')}
                  aria-label={t('Buscador global rápido', 'Global quick search')}
                  className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-slate-950/90 border border-white/15 focus:border-fuchsia-400/70 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-fuchsia-500/20 transition"
                />
                {globalQuery && (
                  <button
                    onClick={() => setGlobalQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    aria-label={t('Limpiar búsqueda', 'Clear search')}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}

                {searchFocused && globalQuery.trim().length >= 2 && (
                  <div className="absolute right-0 left-0 mt-1.5 rounded-2xl border border-fuchsia-400/35 bg-[#0d0d1d]/98 backdrop-blur-xl shadow-2xl shadow-black/80 overflow-hidden z-50">
                    {searchHits.length === 0 ? (
                      <div className="p-3.5 text-center text-xs text-slate-400">
                        {t('Sin resultados para', 'No results for')} "{globalQuery}"
                      </div>
                    ) : (
                      <div className="max-h-80 overflow-y-auto divide-y divide-white/5">
                        {searchHits.map((hit) => (
                          <button
                            key={`${hit.kind}-${hit.id}`}
                            onClick={() => {
                              soundEngine.playChime();
                              onSelectSearchHit(hit);
                              setGlobalQuery('');
                              setSearchFocused(false);
                            }}
                            onMouseEnter={() => soundEngine.playHover()}
                            className="w-full flex items-center gap-2.5 px-3 py-2.5 hover:bg-fuchsia-500/15 text-left transition cursor-pointer"
                          >
                            <span className="p-1.5 rounded-lg bg-slate-900 border border-white/10 text-fuchsia-300 shrink-0">
                              {hit.kind === 'unit' && <Sparkles className="w-3.5 h-3.5" />}
                              {hit.kind === 'material' && <Package className="w-3.5 h-3.5 text-emerald-300" />}
                              {hit.kind === 'accessory' && <Shield className="w-3.5 h-3.5 text-amber-300" />}
                              {hit.kind === 'zone' && <MapIcon className="w-3.5 h-3.5 text-cyan-300" />}
                              {hit.kind === 'code' && <Ticket className="w-3.5 h-3.5 text-emerald-300" />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-white truncate">{hit.title}</div>
                              <div className="text-[10px] text-slate-400 truncate">{hit.subtitle}</div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Desktop Language Switcher (ES / EN) */}
              <div
                className="hidden lg:inline-flex items-center rounded-xl bg-slate-950/90 border border-white/15 p-0.5 shrink-0"
                role="group"
                aria-label={t('Selector de idioma', 'Language switcher')}
              >
                <button
                  onClick={() => {
                    if (lang !== 'es') {
                      soundEngine.playToggle(true);
                      setLang('es');
                    }
                  }}
                  className={`px-2 py-1 rounded-lg text-[11px] font-black cursor-pointer ${
                    lang === 'es'
                      ? 'bg-gradient-to-r from-fuchsia-600 to-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title="Español"
                >
                  🇪🇸 ES
                </button>
                <button
                  onClick={() => {
                    if (lang !== 'en') {
                      soundEngine.playToggle(true);
                      setLang('en');
                    }
                  }}
                  className={`px-2 py-1 rounded-lg text-[11px] font-black cursor-pointer ${
                    lang === 'en'
                      ? 'bg-gradient-to-r from-cyan-600 to-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                  title="English"
                >
                  🇺🇸 EN
                </button>
              </div>

              {/* 3D Graphics Quality Toggle (Ultra 3D vs Performance/Smooth) */}
              <button
                onClick={() => {
                  const next = toggleQuality();
                  soundEngine.playToggle(next === 'ultra');
                  onNotify?.(
                    next === 'ultra'
                      ? t('✨ Modo Ultra 3D activado (partículas máximas, brillos y sombras).', '✨ Ultra 3D mode enabled (max particles, glow & shadows).')
                      : t('⚡ Modo Rendimiento / Fluido activado (ahorro de batería y 60 FPS en celular).', '⚡ Smooth Performance mode enabled (battery-friendly 60 FPS).'),
                  );
                }}
                className={`btn-spatial-3d inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl border text-xs font-black cursor-pointer shrink-0 ${
                  isUltra
                    ? 'bg-gradient-to-r from-fuchsia-600/25 to-cyan-500/20 border-fuchsia-400/55 text-fuchsia-100'
                    : 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                }`}
                title={
                  isUltra
                    ? t('Calidad Gráfica: Ultra 3D (clic para modo Rendimiento/Fluido)', 'Graphics Quality: Ultra 3D (click for Smooth Performance)')
                    : t('Calidad Gráfica: Rendimiento Fluido (clic para activar Ultra 3D)', 'Graphics Quality: Smooth Performance (click for Ultra 3D)')
                }
                aria-label={isUltra ? t('Cambiar a modo Rendimiento', 'Switch to Performance mode') : t('Cambiar a modo Ultra 3D', 'Switch to Ultra 3D mode')}
              >
                {isUltra ? (
                  <Sparkles className="w-3.5 h-3.5 text-fuchsia-300" />
                ) : (
                  <Zap className="w-3.5 h-3.5 text-emerald-300" />
                )}
                <span className="hidden xl:inline text-[11px]">
                  {isUltra ? t('Ultra 3D', 'Ultra 3D') : t('Fluido', 'Smooth')}
                </span>
              </button>

              {/* Independent Offline Background Music Control + Volume Slider */}
              <div
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-xl border shrink-0 ${
                  bgmEnabled
                    ? 'bg-fuchsia-500/15 border-fuchsia-400/45 text-fuchsia-100'
                    : 'bg-slate-900/90 border-white/10 text-slate-400'
                }`}
              >
                <button
                  onClick={onToggleBgm}
                  className="inline-flex items-center gap-1 text-xs font-bold cursor-pointer hover:text-white"
                  title={
                    bgmEnabled
                      ? t(
                          'Música Anime Offline activa (clic para pausar)',
                          'Offline Anime Music active (click to pause)',
                        )
                      : t(
                          'Música pausada (clic para activar pista Anime/Synthwave offline)',
                          'Music paused (click to play offline Anime/Synthwave BGM)',
                        )
                  }
                  aria-label={bgmEnabled ? t('Pausar música', 'Pause music') : t('Activar música', 'Play music')}
                >
                  <Music className={`w-3.5 h-3.5 ${bgmEnabled ? 'text-fuchsia-300' : 'text-slate-500'}`} />
                  <span className="hidden xl:inline text-[11px]">{t('Música', 'Music')}</span>
                  {bgmEnabled && (
                    <span className="inline-flex items-end gap-[2px] h-3 ml-0.5" aria-hidden="true">
                      <span
                        className={`w-[2px] h-full rounded-full bg-fuchsia-300 ${bgmPlaying ? 'eq-bar' : 'opacity-50 scale-y-50'}`}
                        style={{ animationDelay: '0ms' }}
                      />
                      <span
                        className={`w-[2px] h-full rounded-full bg-cyan-300 ${bgmPlaying ? 'eq-bar' : 'opacity-50 scale-y-75'}`}
                        style={{ animationDelay: '180ms' }}
                      />
                      <span
                        className={`w-[2px] h-full rounded-full bg-amber-300 ${bgmPlaying ? 'eq-bar' : 'opacity-50 scale-y-50'}`}
                        style={{ animationDelay: '340ms' }}
                      />
                    </span>
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round(bgmVolume * 100)}
                  onChange={(e) => onChangeBgmVolume(parseInt(e.target.value, 10) / 100)}
                  aria-label={t('Volumen de música de fondo', 'Background music volume')}
                  title={`${t('Volumen música', 'Music volume')}: ${Math.round(bgmVolume * 100)}%`}
                  className="w-9 sm:w-12 h-1.5 accent-fuchsia-400 cursor-pointer bg-slate-800 rounded-lg"
                />
              </div>

              {/* Audio SFX Toggle */}
              <button
                onClick={onToggleSfx}
                className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer shrink-0 ${
                  sfxEnabled
                    ? 'bg-cyan-500/15 border-cyan-400/45 text-cyan-200 hover:bg-cyan-500/25'
                    : 'bg-slate-900/90 border-white/10 text-slate-500 hover:text-slate-300'
                }`}
                title={
                  sfxEnabled
                    ? t('Sonidos interactivos activados (clic para silenciar)', 'Interactive SFX enabled (click to mute)')
                    : t('Sonidos silenciados (clic para activar)', 'SFX muted (click to enable)')
                }
                aria-label={sfxEnabled ? 'Mute SFX' : 'Enable SFX'}
              >
                {sfxEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span className="hidden xl:inline text-[11px]">{sfxEnabled ? 'SFX' : t('Off', 'Off')}</span>
              </button>

              {/* Desktop Fixed Check for Updates Button */}
              {!isOfflineFile && (
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onCheckUpdates();
                  }}
                  disabled={updateStatus === 'checking' || updateStatus === 'updating'}
                  className={`hidden lg:inline-flex relative items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer shrink-0 disabled:opacity-60 ${
                    updateStatus === 'update-available'
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-slate-900/90 border-white/15 text-slate-300 hover:text-white hover:border-cyan-400/45'
                  }`}
                  title={t('Buscar actualizaciones de la app (seguro offline)', 'Check for app updates (offline-safe)')}
                  aria-label={t('Buscar Actualizaciones', 'Check for Updates')}
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      updateStatus === 'checking' || updateStatus === 'updating' ? 'animate-spin text-cyan-300' : ''
                    }`}
                  />
                  <span className="hidden xl:inline text-[11px]">
                    {updateStatus === 'update-available'
                      ? t('Actualizar', 'Update')
                      : t('Actualizar', 'Check')}
                  </span>
                  {updateStatus === 'update-available' && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping absolute -top-0.5 -right-0.5" />
                  )}
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* Mobile Bottom Nav (Clean 6 Tabs) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-fuchsia-500/20 bg-[#090916]/95 backdrop-blur-xl px-1 py-1.5 grid grid-cols-6 gap-0.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleSelectNav(item.id)}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-bold ${
                active
                  ? 'text-fuchsia-200 bg-fuchsia-500/20 border border-fuchsia-400/40 shadow-sm'
                  : 'text-slate-400 border border-transparent'
              }`}
            >
              <Icon className={`w-4 h-4 mb-0.5 ${active ? 'text-cyan-300' : ''}`} />
              <span className="truncate max-w-full">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
