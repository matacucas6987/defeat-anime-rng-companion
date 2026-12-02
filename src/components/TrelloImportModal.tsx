import { useRef, useState } from 'react';
import { Upload, CheckCircle2, AlertTriangle, RotateCcw, X, FileJson } from 'lucide-react';
import { parseTrelloBoard } from '../parser/trelloParser';
import type { RawTrelloBoard } from '../parser/trelloParser';
import type { NormalizedDatabase } from '../types/database';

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
        throw new Error('El archivo no tiene el formato de exportación JSON de Trello (faltan lists o cards).');
      }
      const parsed = parseTrelloBoard(raw, file.name);
      setPreviewDb(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error leyendo el JSON.');
    }
  };

  const confirmImport = async () => {
    if (!previewDb) return;
    setBusy(true);
    try {
      await onImportComplete(previewDb);
      setPreviewDb(null);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="glass-panel w-full max-w-xl rounded-2xl p-6 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          aria-label="Cerrar"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 rounded-xl bg-fuchsia-500/20 border border-fuchsia-400/35 text-fuchsia-300">
            <FileJson className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Importar / Actualizar Trello JSON</h2>
            <p className="text-xs text-slate-400">
              Procesamiento 100% local en tu navegador · Guardado en IndexedDB para uso offline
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
              : 'border-slate-700 hover:border-fuchsia-500/60 bg-slate-950/50'
          }`}
        >
          <Upload className="w-8 h-8 mx-auto mb-2 text-fuchsia-400" />
          <p className="text-sm font-medium text-slate-200">
            Arrastra aquí una nueva exportación `.json` del Trello oficial
          </p>
          <p className="text-xs text-slate-400 mt-1">o haz clic para seleccionar el archivo</p>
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
            <div className="flex items-center gap-2 text-emerald-300 text-sm font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              <span>¡JSON parseado correctamente! ({previewDb.meta.sourceLabel})</span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="p-2 rounded-lg bg-slate-900/70">
                <div className="text-slate-400">Unidades</div>
                <div className="font-bold text-white">
                  {previewDb.units.filter((u) => !u.archived).length}{' '}
                  <span className="text-emerald-400 font-normal">
                    ({previewDb.units.filter((u) => !u.archived).length - currentDb.units.filter((u) => !u.archived).length >= 0 ? '+' : ''}
                    {previewDb.units.filter((u) => !u.archived).length - currentDb.units.filter((u) => !u.archived).length})
                  </span>
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900/70">
                <div className="text-slate-400">Materiales / Acc.</div>
                <div className="font-bold text-white">
                  {previewDb.materials.length} / {previewDb.accessories.length}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-slate-900/70">
                <div className="text-slate-400">Zonas / Códigos</div>
                <div className="font-bold text-white">
                  {previewDb.zones.length} / {previewDb.codes.filter((c) => c.active).length} act.
                </div>
              </div>
            </div>
            <button
              disabled={busy}
              onClick={() => void confirmImport()}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-indigo-600 hover:from-fuchsia-500 hover:to-indigo-500 text-white font-semibold text-sm transition cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Guardando en IndexedDB...' : 'Aplicar y guardar en caché offline'}
            </button>
          </div>
        )}

        <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
          <div>
            Base activa: <span className="text-slate-200 font-medium">{currentDb.meta.sourceLabel}</span>
          </div>
          <button
            onClick={() => {
              void onResetToSeed().then(onClose);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar JSON incluido
          </button>
        </div>
      </div>
    </div>
  );
}
