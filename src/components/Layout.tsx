import type { ReactNode } from 'react';
import {
  LayoutDashboard,
  Swords,
  Sparkles,
  Map as MapIcon,
  Calculator,
  Dices,
  Scale,
  Upload,
  Wifi,
  WifiOff,
  Image as ImageIcon,
  Database,
  Download,
  Smartphone,
  CheckCircle2,
} from 'lucide-react';
import type { NormalizedDatabase } from '../types/database';

export type NavTab =
  | 'dashboard'
  | 'units'
  | 'traits'
  | 'farming'
  | 'calculator'
  | 'rng'
  | 'trade';

interface LayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  db: NormalizedDatabase;
  isOnline: boolean;
  cachedInIdb: boolean;
  showRemoteImages: boolean;
  onToggleRemoteImages: () => void;
  onOpenImport: () => void;
  canPromptInstall: boolean;
  isAppInstalled: boolean;
  isOfflineFile: boolean;
  onClickInstall: () => void;
  offlineZipAvailable: boolean;
  offlineZipUrl: string;
  offlineZipFilename: string;
  children: ReactNode;
}

const NAV_ITEMS: { id: NavTab; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Inicio & Horarios', shortLabel: 'Inicio', icon: LayoutDashboard },
  { id: 'units', label: 'Unidades & BiS', shortLabel: 'BiS', icon: Swords },
  { id: 'traits', label: 'Mutaciones & Traits', shortLabel: 'Traits', icon: Sparkles },
  { id: 'farming', label: 'Farmeo & Reliquias', shortLabel: 'Farmeo', icon: MapIcon },
  { id: 'calculator', label: 'Calculadora DPS', shortLabel: 'DPS', icon: Calculator },
  { id: 'rng', label: 'Rastreador RNG', shortLabel: 'RNG', icon: Dices },
  { id: 'trade', label: 'Tradeos & Códigos', shortLabel: 'Trade', icon: Scale },
];

export function Layout({
  activeTab,
  onSelectTab,
  db,
  isOnline,
  cachedInIdb,
  showRemoteImages,
  onToggleRemoteImages,
  onOpenImport,
  canPromptInstall,
  isAppInstalled,
  isOfflineFile,
  onClickInstall,
  offlineZipAvailable,
  offlineZipUrl,
  offlineZipFilename,
  children,
}: LayoutProps) {
  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 border-r border-white/10 bg-[#0b0b14]/90 backdrop-blur-md sticky top-0 h-screen">
        <div className="p-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-fuchsia-600 via-indigo-600 to-cyan-500 flex items-center justify-center font-black text-white shadow-lg shadow-fuchsia-600/30">
              DA
            </div>
            <div>
              <div className="text-sm font-black tracking-wide text-white">DEFEAT ANIME RNG</div>
              <div className="text-[11px] text-fuchsia-300 font-semibold">
                {isOfflineFile ? 'Edición Portátil Offline' : 'Companion App · Offline'}
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-gradient-to-r from-fuchsia-600/30 to-indigo-600/20 text-white border border-fuchsia-400/40 shadow-md shadow-fuchsia-950/40'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-white/5 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-fuchsia-300' : 'text-slate-500'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2 text-xs">
          {/* PWA Install & Offline Portable Actions */}
          {!isOfflineFile && (
            <div className="space-y-1.5 pb-1">
              {isAppInstalled ? (
                <div className="w-full flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  App instalada (PWA)
                </div>
              ) : (
                <button
                  onClick={onClickInstall}
                  className={`w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl font-bold transition cursor-pointer ${
                    canPromptInstall
                      ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 shadow-lg shadow-emerald-950/50'
                      : 'bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200'
                  }`}
                  title="Instalar como aplicación en PC o celular (funciona sin internet)"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  Instalar App
                  {canPromptInstall && (
                    <span className="w-2 h-2 rounded-full bg-slate-950 animate-pulse" />
                  )}
                </button>
              )}

              {offlineZipAvailable && (
                <a
                  href={offlineZipUrl}
                  download={offlineZipFilename}
                  className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-white/15 text-slate-200 font-semibold transition"
                  title="Descargar paquete portátil (.zip) para ejecutar sin internet en cualquier dispositivo"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-400" />
                  Descargar versión Offline
                </a>
              )}
            </div>
          )}

          <div className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-slate-900/80 border border-white/5">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              {isOnline ? (
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-amber-400" />
              )}
              {isOnline ? 'En línea' : 'Modo Offline'}
            </span>
            <span
              className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-300 border border-cyan-500/30"
              title="Base guardada localmente en IndexedDB"
            >
              <Database className="w-3 h-3" />
              {cachedInIdb ? 'IDB OK' : 'Local'}
            </span>
          </div>

          <button
            onClick={onToggleRemoteImages}
            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg border text-left transition cursor-pointer ${
              showRemoteImages
                ? 'bg-slate-900/70 border-white/10 text-slate-200'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5" />
              Imágenes Trello
            </span>
            <span className="text-[10px] font-bold uppercase">
              {showRemoteImages ? 'ON' : 'OFFLINE'}
            </span>
          </button>

          <button
            onClick={onOpenImport}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-fuchsia-600/20 hover:bg-fuchsia-600/30 border border-fuchsia-400/40 text-fuchsia-200 font-semibold transition cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Importar Trello JSON
          </button>

          <div className="text-[10px] text-slate-500 px-1 truncate" title={db.meta.sourceLabel}>
            Fuente: {db.meta.sourceLabel}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 lg:pb-0">
        {/* Mobile Header */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between gap-2 px-3 py-2.5 border-b border-white/10 bg-[#0b0b14]/95 backdrop-blur-md">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 shrink-0 rounded-lg bg-gradient-to-br from-fuchsia-600 to-cyan-500 flex items-center justify-center font-black text-xs text-white">
              DA
            </div>
            <div className="min-w-0">
              <div className="text-xs font-black text-white truncate">DEFEAT ANIME RNG</div>
              <div className="text-[10px] text-slate-400 truncate">
                {isOfflineFile ? 'Portátil Offline' : isOnline ? 'Online · Caché IDB' : '100% Offline'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {!isOfflineFile && !isAppInstalled && (
              <button
                onClick={onClickInstall}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  canPromptInstall
                    ? 'bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950'
                    : 'bg-cyan-500/20 border border-cyan-400/40 text-cyan-200'
                }`}
                title="Instalar App"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Instalar</span>
              </button>
            )}
            {!isOfflineFile && offlineZipAvailable && (
              <a
                href={offlineZipUrl}
                download={offlineZipFilename}
                className="p-2 rounded-lg bg-slate-800/90 border border-white/10 text-cyan-300"
                title="Descargar versión Offline (.zip)"
                aria-label="Descargar versión Offline"
              >
                <Download className="w-4 h-4" />
              </a>
            )}
            <button
              onClick={onToggleRemoteImages}
              className="p-2 rounded-lg bg-slate-800/80 text-slate-300"
              title="Alternar imágenes remotas de Trello"
            >
              <ImageIcon className="w-4 h-4" />
            </button>
            <button
              onClick={onOpenImport}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-fuchsia-600/25 border border-fuchsia-400/40 text-fuchsia-200 text-xs font-semibold"
            >
              <Upload className="w-3.5 h-3.5" />
              JSON
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-white/10 bg-[#0b0b14]/95 backdrop-blur-md px-1 py-1.5 grid grid-cols-7 gap-0.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center py-1 rounded-lg text-[10px] font-semibold transition ${
                active ? 'text-fuchsia-300 bg-fuchsia-500/15' : 'text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              <span className="truncate max-w-full">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
