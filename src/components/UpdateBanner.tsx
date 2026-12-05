import { DownloadCloud, Rocket, Sparkles, X } from 'lucide-react';
import type { AppVersionManifest } from '../types/database';
import { useI18n } from '../i18n/I18nContext';
import { soundEngine } from '../audio/soundEngine';

interface UpdateBannerProps {
  visible: boolean;
  updating: boolean;
  currentVersion: string;
  remoteManifest: AppVersionManifest | null;
  onUpdateNow: () => void;
  onDismiss: () => void;
}

export function UpdateBanner({
  visible,
  updating,
  currentVersion,
  remoteManifest,
  onUpdateNow,
  onDismiss,
}: UpdateBannerProps) {
  const { lang, t } = useI18n();
  if (!visible) return null;

  const highlights =
    lang === 'es' ? remoteManifest?.highlightsEs || [] : remoteManifest?.highlightsEn || [];

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-5 left-4 right-4 sm:left-auto sm:right-5 sm:max-w-md z-50 animate-unit-enter"
    >
      <div className="glass-panel rarity-card-rainbow rounded-2xl p-4 shadow-2xl shadow-fuchsia-950/80 space-y-3 bg-[#0e0c21]/95 backdrop-blur-xl">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <div className="p-2 rounded-xl bg-gradient-to-br from-fuchsia-500 to-cyan-400 text-slate-950 shrink-0 shadow-md">
              <Rocket className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-black text-white flex items-center gap-1.5">
                {t('🚀 ¡Nueva actualización disponible!', '🚀 New Update Available!')}
              </div>
              <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                {t(
                  'Hay mejoras y nuevos datos listos para descargar sin perder tu inventario ni tus equipos.',
                  'New improvements and data are ready to download without losing your inventory or teams.',
                )}
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              soundEngine.playClick();
              onDismiss();
            }}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
            aria-label={t('Cerrar aviso', 'Dismiss update notice')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {highlights.length > 0 && (
          <ul className="space-y-1 text-[11px] text-cyan-100/90 bg-slate-950/75 rounded-xl p-2.5 border border-white/10">
            {highlights.slice(0, 3).map((item, idx) => (
              <li key={idx} className="flex items-start gap-1.5">
                <Sparkles className="w-3 h-3 text-fuchsia-300 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <span className="text-[10px] font-mono text-slate-400 truncate">
            {currentVersion} →{' '}
            <strong className="text-emerald-300">{remoteManifest?.version || 'NEW'}</strong>
          </span>

          <button
            disabled={updating}
            onClick={onUpdateNow}
            className="btn-anime-emerald inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-slate-950 text-xs font-black cursor-pointer disabled:opacity-50 shrink-0"
          >
            <DownloadCloud className="w-4 h-4" />
            {updating
              ? t('Actualizando...', 'Updating...')
              : t('⬇️ Descargar y Actualizar Ahora', '⬇️ Download & Update Now')}
          </button>
        </div>
      </div>
    </div>
  );
}
