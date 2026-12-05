import { Download, Monitor, Smartphone, Share, X, CheckCircle2 } from 'lucide-react';
import { OFFLINE_ZIP_FILENAME, OFFLINE_ZIP_URL } from '../hooks/usePwaInstall';
import { useI18n } from '../i18n/I18nContext';
import { soundEngine } from '../audio/soundEngine';

interface InstallHelpModalProps {
  open: boolean;
  onClose: () => void;
  isIos: boolean;
  isAndroid: boolean;
  offlineZipAvailable: boolean;
}

export function InstallHelpModal({
  open,
  onClose,
  isIos,
  isAndroid,
  offlineZipAvailable,
}: InstallHelpModalProps) {
  const { t } = useI18n();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-fuchsia-400/35 bg-[#101020] p-5 shadow-2xl shadow-black/70 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-cyan-400" />
              {t('Instalar Defeat Anime RNG Companion', 'Install Defeat Anime RNG Companion')}
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              {t(
                'Úsala como app nativa en tu celular o PC con acceso 100% sin internet.',
                'Use it like a native app on mobile or desktop with 100% offline access.',
              )}
            </p>
          </div>
          <button
            onClick={() => {
              soundEngine.playClick();
              onClose();
            }}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
            aria-label={t('Cerrar', 'Close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5 text-xs">
          {isIos ? (
            <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30 space-y-1.5">
              <div className="font-bold text-cyan-200 flex items-center gap-1.5">
                <Share className="w-3.5 h-3.5" />
                {t('En iPhone / iPad (Safari)', 'On iPhone / iPad (Safari)')}
              </div>
              <ol className="list-decimal list-inside text-slate-300 space-y-1">
                <li>
                  {t('Toca el botón Compartir (cuadro con flecha hacia arriba).', 'Tap the Share button (square with upward arrow).')}
                </li>
                <li>
                  {t('Selecciona Añadir a pantalla de inicio.', 'Select Add to Home Screen.')}
                </li>
                <li>
                  {t('Pulsa Añadir para abrirla en pantalla completa sin internet.', 'Tap Add to launch full-screen offline.')}
                </li>
              </ol>
            </div>
          ) : isAndroid ? (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-1.5">
              <div className="font-bold text-emerald-200 flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5" />
                {t('En Android (Chrome / Edge)', 'On Android (Chrome / Edge)')}
              </div>
              <ol className="list-decimal list-inside text-slate-300 space-y-1">
                <li>{t('Toca el menú ⋮ en la esquina superior derecha.', 'Tap the ⋮ menu in the top right corner.')}</li>
                <li>{t('Elige Instalar aplicación o Añadir a pantalla de inicio.', 'Choose Install App or Add to Home Screen.')}</li>
              </ol>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30 space-y-1.5">
              <div className="font-bold text-indigo-200 flex items-center gap-1.5">
                <Monitor className="w-3.5 h-3.5" />
                {t('En PC (Chrome / Edge / Brave)', 'On PC (Chrome / Edge / Brave)')}
              </div>
              <ol className="list-decimal list-inside text-slate-300 space-y-1">
                <li>
                  {t(
                    'Haz clic en el icono de Instalar app en la barra de direcciones (o menú ⋮ → Guardar y compartir → Instalar).',
                    'Click the Install App icon in the address bar (or menu ⋮ → Save & Share → Install).',
                  )}
                </li>
                <li>
                  {t(
                    'Se creará un acceso directo en tu escritorio con ventana propia y soporte offline.',
                    'Creates a desktop shortcut with its own window and offline caching.',
                  )}
                </li>
              </ol>
            </div>
          )}

          <div className="p-3 rounded-xl bg-slate-900/80 border border-white/10 text-slate-300 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              {t(
                'Si ya la instalaste o usas un enlace local, abre la versión HTTPS en Chrome/Edge/Safari para activar el instalador automático.',
                'If already installed or on local http, open the HTTPS link in Chrome/Edge/Safari to trigger the automatic installer.',
              )}
            </span>
          </div>
        </div>

        {offlineZipAvailable && (
          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="text-[11px] text-slate-400">
              {t(
                '¿Prefieres llevarla en un USB o abrirla con doble clic sin navegador conectado?',
                'Prefer a portable USB copy you can double-click completely offline?',
              )}
            </div>
            <a
              href={OFFLINE_ZIP_URL}
              download={OFFLINE_ZIP_FILENAME}
              onClick={() => soundEngine.playChime()}
              className="btn-anime-cyan w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-white text-xs font-bold"
            >
              <Download className="w-4 h-4" />
              {t('Descargar versión Offline portátil (.zip)', 'Download Portable Offline Edition (.zip)')}
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
