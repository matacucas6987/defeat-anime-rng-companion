import { useRef, useState } from 'react';
import { Upload, CheckCircle2, AlertTriangle, RotateCcw, X, FileJson } from 'lucide-react';
import { parseTrelloBoard } from '../parser/trelloParser';
import type { RawTrelloBoard } from '../parser/trelloParser';
import type { NormalizedDatabase } from '../types/database';
import { useI18n } from '../i18n/I18nContext';
import { soundEngine } from '../audio/soundEngine';

interface TrelloImportModalProps {
  open: boolean;
  currentDb: NormalizedDatabase;
  onClose: () => void;
  onImportComplete: (newDb: NormalizedDatabase) => Promise<void>;
  onResetToSeed: () => Promise<void>;
}

export function TrelloImportModal({
  open,
  currentDb,
  onClose,
  onImportComplete,
  onResetToSeed,
}: TrelloImportModalProps) {
  const { t } = useI18n();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewDb, setPreviewDb] = useState<NormalizedDatabase | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleFile = async (file: File) => {
    setError(null);
    setPreviewDb(null);
    try {
      const text = await file.text();
      const raw = JSON.parse(text) as RawTrelloBoard;
      if (!raw || !Array.isArray(raw.cards) || !Array.isArray(raw.lists)) {
        throw new Error(
          t(
            'El archivo no tiene el formato de exportación JSON de Trello (faltan lists o cards).',
            'File does not match Trello JSON export format (missing lists or cards).',
          ),
        );
      }
      const parsed = parseTrelloBoard(raw, file.name);
      soundEngine.playChime();
      setPreviewDb(parsed);
    } catch (err) {
      soundEngine.playWarning();
      setError(err instanceof Error ? err.message : t('Error leyendo el JSON.', 'Error reading JSON.'));
    }
  };

  const confirmImport = async () => {
    if (!previewDb) return;
    setBusy(true);
    try {
      await onImportComplete(previewDb);
      soundEngine.playRngBurst('high');
      setPreviewDb(null);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="glass-panel w-full max-w-xl rounded-2xl p-6 relative border-fuchsia-400/35"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          aria-label={t('Cerrar', 'Close')}
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 rounded-xl bg-fuchsia-500/20 border border-fuchsia-400/35 text-fuchsia-300">
            <FileJson className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-black text-white">
              {t('Importar / Sincronizar Trello JSON', 'Import / Sync Trello JSON')}
            </h2>
            <p className="text-xs text-slate-400">
              {t(
                'Procesamiento 100% local en tu navegador · Guardado en IndexedDB para uso offline',
                '100% local browser processing · Saved in IndexedDB for offline access',
              )}
            </p>
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const f = e.dataTransfer.files[0];
            if (f) void handleFile(f);
          }}
          onClick={() => inputRef.current?.click()}
          className={`cursor-pointer rounded-xl border-2 border-dashed p-8 text-center transition ${
            dragging
              ? 'border-fuchsia-400 bg-fuchsia-500/10'
              : 'border-slate-700 hover:border-fuchsia-500/60 bg-slate-950/60'
          }`}
        >
          <Upload className="w-8 h-8 mx-auto mb-2 text-fuchsia-400" />
          <p className="text-sm font-bold text-slate-200">
            {t(
              'Arrastra aquí una nueva exportación .json del Trello oficial',
              'Drag & drop an updated official Trello .json export here',
            )}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {t('o haz clic para seleccionar el archivo', 'or click to browse your files')}
          </p>
          <input
            ref={inputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFile(f);
            }}
          />
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {previewDb && (
          <div className="mt-4 p-4 rounded-xl bg-emerald-500/10 border border-emerald-400/35 space-y-3">
            <div className="flex items-center gap-2 text-emerald-300 text-sm font-bold">
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {t('¡JSON procesado correctamente!', 'JSON parsed successfully!')} ({previewDb.meta.sourceLabel})
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="p-2 rounded-lg bg-slate-900/70">
                <div className="text-slate-400">{t('Unidades', 'Units')}</div>
                <div className="font-bold text-white">
                  {previewDb.units.filter((u) => !u.archived).length}{' '}
                  <span className="text-emerald-400 font-normal">
                    ({previewDb.units.filter((u) => !u.archived).length - currentDb.units.filter((u) => !u.archived).length >= 0 ? '+' : ''}
                    {previewDb.units.filter((u) => !u.archived).length - currentDb.units.filter((u) => !u.archived).length})
                  </span>
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900/70">
                <div className="text-slate-400">{t('Materiales / Acc.', 'Materials / Acc.')}</div>
                <div className="font-bold text-white">
                  {previewDb.materials.length} / {previewDb.accessories.length}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900/70">
                <div className="text-slate-400">{t('Zonas / Códigos', 'Zones / Codes')}</div>
                <div className="font-bold text-white">
                  {previewDb.zones.length} / {previewDb.codes.filter((c) => c.active).length}
                </div>
              </div>
            </div>
            <button
              disabled={busy}
              onClick={() => void confirmImport()}
              className="btn-anime-primary w-full py-2.5 rounded-xl text-white font-bold text-sm cursor-pointer disabled:opacity-50"
            >
              {busy
                ? t('Guardando en IndexedDB...', 'Saving to IndexedDB...')
                : t('Aplicar y guardar en caché offline', 'Apply & Save Offline Cache')}
            </button>
          </div>
        )}

        <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <div>
            {t('Base activa:', 'Active DB:')}{' '}
            <span className="text-slate-200 font-semibold">{currentDb.meta.sourceLabel}</span>
          </div>
          <button
            onClick={() => {
              soundEngine.playClick();
              void onResetToSeed().then(onClose);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t('Restaurar JSON incluido', 'Restore Bundled JSON')}
          </button>
        </div>
      </div>
    </div>
  );
}
