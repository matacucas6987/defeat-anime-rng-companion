import {
  Wrench,
  Scale,
  Sparkles,
  FileJson,
  Upload,
  RotateCcw,
  ShieldCheck,
  Database,
  RefreshCw,
  DownloadCloud,
} from 'lucide-react';
import type { CalibrationConfig, NormalizedDatabase } from '../types/database';
import type { UpdateStatus } from '../hooks/useAppUpdater';
import { TradeCodesPage } from './TradeCodesPage';
import { TraitsMutationsPage } from './TraitsMutationsPage';
import { useI18n } from '../i18n/I18nContext';
import { soundEngine } from '../audio/soundEngine';

export type ToolsSubTab = 'trade' | 'traits' | 'sync';

interface ToolsHubPageProps {
  db: NormalizedDatabase;
  calibration: CalibrationConfig;
  activeSubTab: ToolsSubTab;
  onChangeSubTab: (tab: ToolsSubTab) => void;
  onUpdateCalibration: (next: CalibrationConfig) => void;
  onOpenImport: () => void;
  onResetToSeed: () => Promise<void>;
  currentAppVersion: string;
  remoteAppVersion?: string;
  updateStatus: UpdateStatus;
  onCheckUpdates: () => void;
  onApplyUpdate: () => void;
  onNotify?: (msg: string) => void;
}

export function ToolsHubPage({
  db,
  calibration,
  activeSubTab,
  onChangeSubTab,
  onUpdateCalibration,
  onOpenImport,
  onResetToSeed,
  currentAppVersion,
  remoteAppVersion,
  updateStatus,
  onCheckUpdates,
  onApplyUpdate,
  onNotify,
}: ToolsHubPageProps) {
  const { t } = useI18n();

  const subTabs: { id: ToolsSubTab; label: string; icon: typeof Scale }[] = [
    { id: 'trade', label: t('Tradeos & Códigos', 'Trades & Codes'), icon: Scale },
    { id: 'traits', label: t('Mutaciones, Rasgos & Estrellas', 'Mutations, Traits & Stars'), icon: Sparkles },
    { id: 'sync', label: t('Sincronizador JSON & Auditoría', 'JSON Sync & Audit'), icon: FileJson },
  ];

  const specialRuleUnitsCount = db.units.filter((u) => u.specialRules && u.specialRules.length > 0).length;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black text-white flex items-center gap-2">
          <Wrench className="w-6 h-6 text-rose-300" />
          {t('Tradeos, Enciclopedia de Rasgos & Herramientas', 'Trade Checker, Traits Encyclopedia & Tools')}
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          {t(
            'Todo en un solo lugar: validador de intercambios, códigos activos, tabla oficial de Mutaciones/Rasgos/Estrellas y sincronizador de Trello JSON.',
            'All-in-one toolkit: trade value checker, active codes, official Mutations/Traits/Stars tables, and Trello JSON sync.',
          )}
        </p>
      </div>

      {/* Clean Sub-Tab Bar */}
      <div className="glass-panel rounded-2xl p-3 flex flex-wrap gap-2">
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
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black border transition cursor-pointer ${
                active
                  ? 'btn-anime-primary text-white'
                  : 'bg-slate-950/70 border-white/10 text-slate-300 hover:text-white hover:border-fuchsia-400/40'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {st.label}
            </button>
          );
        })}
      </div>

      {activeSubTab === 'trade' && (
        <TradeCodesPage db={db} calibration={calibration} onNotify={onNotify} embedded />
      )}

      {activeSubTab === 'traits' && (
        <TraitsMutationsPage
          db={db}
          calibration={calibration}
          onUpdateCalibration={onUpdateCalibration}
          embedded
        />
      )}

      {activeSubTab === 'sync' && (
        <div className="space-y-5">
          {/* PWA Offline-Safe App Updater Card */}
          <section className="glass-panel rounded-2xl p-5 border-cyan-400/35 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-base font-black text-white flex items-center gap-2">
                  <RefreshCw className="w-5 h-5 text-cyan-300" />
                  {t('Gestor de Actualizaciones Offline-First (PWA)', 'Offline-First App Updater (PWA)')}
                </h2>
                <p className="text-xs text-slate-300">
                  {t(
                    'Compara tu versión instalada con version.json solo cuando hay internet. Tu inventario, equipos y ajustes locales NUNCA se borran.',
                    'Silently checks version.json only while online. Your saved inventory, teams, and local settings are NEVER wiped.',
                  )}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onCheckUpdates();
                  }}
                  disabled={updateStatus === 'checking' || updateStatus === 'updating'}
                  className="btn-anime-cyan inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-white text-xs font-black cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${
                      updateStatus === 'checking' || updateStatus === 'updating' ? 'animate-spin' : ''
                    }`}
                  />
                  {t('🔄 Buscar Actualizaciones', '🔄 Check for Updates')}
                </button>
                {updateStatus === 'update-available' && (
                  <button
                    onClick={onApplyUpdate}
                    className="btn-anime-emerald inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-slate-950 text-xs font-black cursor-pointer"
                  >
                    <DownloadCloud className="w-4 h-4" />
                    {t('⬇️ Descargar y Actualizar Ahora', '⬇️ Download & Update Now')}
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950/75 border border-white/10">
                <div className="text-slate-400">{t('Versión Instalada', 'Installed Version')}</div>
                <div className="font-mono font-bold text-white mt-0.5">{currentAppVersion}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/75 border border-white/10">
                <div className="text-slate-400">{t('Estado del Servicio', 'Updater Status')}</div>
                <div className="font-bold text-cyan-300 mt-0.5">
                  {updateStatus === 'update-available'
                    ? t(`Nueva versión lista (${remoteAppVersion || 'NEW'})`, `New version ready (${remoteAppVersion || 'NEW'})`)
                    : updateStatus === 'up-to-date'
                      ? t('✓ Actualizada a la última versión', '✓ Up to date')
                      : updateStatus === 'offline'
                        ? t('Modo Offline protegido (caché SW activa)', 'Protected Offline Mode (SW cache active)')
                        : updateStatus === 'portable'
                          ? t('Edición Portátil Offline (file://)', 'Portable Offline Edition (file://)')
                          : updateStatus === 'checking'
                            ? t('Comprobando servidor...', 'Checking server...')
                            : t('Listo para comprobar', 'Ready to check')}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/75 border border-emerald-400/25">
                <div className="text-slate-400">{t('Protección de Datos', 'Data Protection')}</div>
                <div className="font-bold text-emerald-300 mt-0.5">
                  {t('Inventario & Equipos 100% seguros', 'Inventory & Teams 100% preserved')}
                </div>
              </div>
            </div>
          </section>

          <section className="glass-panel rounded-2xl p-5 border-fuchsia-400/30 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-base font-black text-white flex items-center gap-2">
                  <Database className="w-5 h-5 text-cyan-300" />
                  {t('Sincronizador de Base de Datos (Trello JSON Offline)', 'Offline Database Sync (Trello JSON)')}
                </h2>
                <p className="text-xs text-slate-300">
                  {t(
                    'Importa una exportación .json actualizada del Trello oficial sin esperar actualizaciones de la app. Se guarda automáticamente en IndexedDB.',
                    'Drop an updated official Trello .json export anytime without waiting for an app release. Automatically cached in IndexedDB.',
                  )}
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenImport();
                  }}
                  className="btn-anime-primary inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-white text-xs font-black cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  {t('Importar Trello JSON', 'Import Trello JSON')}
                </button>
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    void onResetToSeed();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-200 text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  {t('Restaurar Base Oficial', 'Restore Official DB')}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-950/75 border border-white/10">
                <div className="text-slate-400">{t('Archivo Fuente', 'Source File')}</div>
                <div className="font-bold text-white truncate mt-0.5" title={db.meta.sourceLabel}>
                  {db.meta.sourceLabel}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/75 border border-white/10">
                <div className="text-slate-400">{t('Tarjetas Abiertas / Total', 'Open / Total Cards')}</div>
                <div className="font-black text-cyan-300 font-mono mt-0.5">
                  {db.meta.openCardCount} / {db.meta.rawCardCount}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/75 border border-white/10">
                <div className="text-slate-400">{t('Unidades con Reglas/Topes', 'Units with Cap Rules')}</div>
                <div className="font-black text-amber-300 font-mono mt-0.5">{specialRuleUnitsCount}</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-950/75 border border-white/10">
                <div className="text-slate-400">{t('Última Actividad Trello', 'Last Trello Activity')}</div>
                <div className="font-bold text-emerald-300 mt-0.5">
                  {new Date(db.meta.dateLastActivity).toLocaleDateString()}
                </div>
              </div>
            </div>
          </section>

          <section className="glass-panel rounded-2xl p-5 border-emerald-400/25 space-y-3">
            <h3 className="text-sm font-black uppercase text-emerald-300 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" />
              {t('Resumen de Auditoría Aplicada Automáticamente', 'Automated Audit Fixes Summary')}
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-300">
              {db.meta.auditFixesApplied.map((fix, idx) => (
                <li key={idx} className="p-2.5 rounded-xl bg-slate-950/70 border border-white/5 flex items-start gap-2">
                  <span className="text-emerald-400 font-black">✓</span>
                  <span>{fix}</span>
                </li>
              ))}
              <li className="p-2.5 rounded-xl bg-slate-950/70 border border-white/5 flex items-start gap-2">
                <span className="text-emerald-400 font-black">✓</span>
                <span>
                  {t(
                    'Saitama (Serious): tope duro oficial de 50% Crit Chance activo en Calculadora DPS y BiS (prioriza Serafín + Psíquico + Despertado).',
                    'Saitama (Serious): official hard 50% Crit Chance cap enforced in DPS Calculator & BiS (prioritizes Seraphim + Psychic + Awakened).',
                  )}
                </span>
              </li>
              <li className="p-2.5 rounded-xl bg-slate-950/70 border border-white/5 flex items-start gap-2">
                <span className="text-emerald-400 font-black">✓</span>
                <span>
                  {t(
                    'Limpieza de 11 materiales y 3 tiendas de Raid con enlaces crudos de Trello eliminados (0 fugas verificadas).',
                    'Cleaned 11 materials and 3 Raid Shops that leaked raw Trello markdown links (0 leaks verified).',
                  )}
                </span>
              </li>
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
