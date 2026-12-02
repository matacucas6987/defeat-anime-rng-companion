import { Download, Monitor, Smartphone, Share, X, CheckCircle2 } from 'lucide-react';
import { OFFLINE_ZIP_FILENAME, OFFLINE_ZIP_URL } from '../hooks/usePwaInstall';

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
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-white/15 bg-[#10101c] p-5 shadow-2xl shadow-black/70 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-cyan-400" />
              Instalar Defeat Anime RNG Companion
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Úsala como app nativa en tu celular o PC con acceso 100% sin internet.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5 text-xs">
          {isIos ? (
            <div className="p-3 rounded-xl bg-cyan-500/10 border border-cyan-500/30 space-y-1.5">
              <div className="font-bold text-cyan-200 flex items-center gap-1.5">
                <Share className="w-3.5 h-3.5" />
                En iPhone / iPad (Safari)
              </div>
              <ol className="list-decimal list-inside text-slate-300 space-y-1">
                <li>
                  Toca el botón <strong className="text-white">Compartir</strong> (cuadro con flecha
                  hacia arriba).
                </li>
                <li>
                  Selecciona <strong className="text-white">Añadir a pantalla de inicio</strong>.
                </li>
                <li>
                  Pulsa <strong className="text-white">Añadir</strong> para abrirla en pantalla
                  completa sin internet.
                </li>
              </ol>
            </div>
          ) : isAndroid ? (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-1.5">
              <div className="font-bold text-emerald-200 flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5" />
                En Android (Chrome / Edge)
              </div>
              <ol className="list-decimal list-inside text-slate-300 space-y-1">
                <li>
                  Toca el menú <strong className="text-white">⋮</strong> en la esquina superior
                  derecha.
                </li>
                <li>
                  Elige <strong className="text-white">Instalar aplicación</strong> o{' '}
                  <strong className="text-white">Añadir a pantalla de inicio</strong>.
                </li>
              </ol>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/30 space-y-1.5">
              <div className="font-bold text-indigo-200 flex items-center gap-1.5">
                <Monitor className="w-3.5 h-3.5" />
                En PC (Chrome / Edge / Brave)
              </div>
              <ol className="list-decimal list-inside text-slate-300 space-y-1">
                <li>
                  Haz clic en el icono de <strong className="text-white">Instalar app</strong> en el
                  extremo derecho de la barra de direcciones (o menú <strong className="text-white">⋮ → Guardar y compartir → Instalar</strong>).
                </li>
                <li>
                  Se creará un acceso directo en tu escritorio con ventana propia y soporte offline.
                </li>
              </ol>
            </div>
          )}

          <div className="p-3 rounded-xl bg-slate-900/80 border border-white/10 text-slate-300 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Si ya la instalaste antes o estás usando un enlace <code className="text-fuchsia-300">http://</code> local, abre el enlace <strong className="text-white">HTTPS</strong> en Chrome/Edge/Safari para activar el instalador automático.
            </span>
          </div>
        </div>

        {offlineZipAvailable && (
          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="text-[11px] text-slate-400">
              ¿Prefieres llevarla en un USB o abrirla con doble clic sin navegador conectado?
            </div>
            <a
              href={OFFLINE_ZIP_URL}
              download={OFFLINE_ZIP_FILENAME}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-cyan-950/50 transition"
            >
              <Download className="w-4 h-4" />
              Descargar versión Offline portátil (.zip)
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
