import { useMemo, useState } from 'react';
import {
  Scale,
  Plus,
  Trash2,
  Copy,
  Check,
  AlertTriangle,
  Ticket,
  History,
  CheckCircle2,
} from 'lucide-react';
import type { CalibrationConfig, NormalizedDatabase, UnitRecord } from '../types/database';
import { RarityBadge } from '../components/Badges';
import {
  getMutationName,
  getStarLabelLocalized,
  getTraitName,
  useI18n,
} from '../i18n/I18nContext';
import { soundEngine } from '../audio/soundEngine';

interface TradeCodesPageProps {
  db: NormalizedDatabase;
  calibration: CalibrationConfig;
  onNotify?: (msg: string) => void;
  embedded?: boolean;
}

interface TradeOfferEntry {
  id: string;
  unitId: string;
  starLevel: number;
  mutationId: string;
  traitId: string;
  doubleTrait: boolean;
}

const RARITY_BASE_VALUE: Record<string, number> = {
  Champion: 1800,
  Exclusive: 1600,
  Event: 1400,
  Cosmic: 950,
  Raid: 850,
  Tower: 750,
  Divine: 420,
  Secret: 200,
  Mythic: 80,
  Legendary: 35,
  Epic: 15,
  Rare: 8,
  Uncommon: 4,
  Common: 2,
  Admin: 99999,
};

function computeTradeValue(
  entry: TradeOfferEntry,
  unit: UnitRecord,
  calibration: CalibrationConfig,
): { total: number; scarcityMult: number; mutMult: number; starMult: number; traitBonus: number } {
  const base = RARITY_BASE_VALUE[unit.rarity] || 100;
  let scarcityMult = 1.0;
  if (!unit.obtainable) scarcityMult = 2.6;
  else if (unit.obtainMethods.includes('Robux Only')) scarcityMult = 1.8;
  else if (unit.obtainMethods.includes('Event Only') || unit.obtainMethods.includes('Battlepass'))
    scarcityMult = 1.65;
  else if (unit.obtainMethods.includes('Trophy Shop')) scarcityMult = 1.9;
  else if (unit.obtainMethods.includes('Craftable')) scarcityMult = 1.35;

  const mut = calibration.mutations.find((m) => m.id === entry.mutationId);
  const mutMult = mut ? mut.valueMult : 1.0;

  const starMap: Record<number, number> = {
    0: 1.0,
    1: 1.25,
    2: 1.5,
    3: 1.9,
    4: 2.4,
    5: 3.0,
    6: 3.4,
    7: 3.8,
    8: 4.2,
    9: 4.6,
    10: 5.2,
  };
  const starMult = starMap[entry.starLevel] ?? 1.0;

  const trait = calibration.traits.find((tr) => tr.id === entry.traitId);
  let traitBonus = 0;
  if (trait && trait.id !== 'none') {
    if (trait.bossTier === 'S+' || trait.aoeTier === 'S+') traitBonus = 450;
    else if (trait.bossTier === 'S' || trait.aoeTier === 'S') traitBonus = 220;
    else if (trait.bossTier === 'A' || trait.aoeTier === 'A') traitBonus = 80;
    else traitBonus = 20;
  }
  if (entry.doubleTrait) traitBonus = Math.round(traitBonus * 1.75);

  const total = Math.round(base * scarcityMult * mutMult * starMult + traitBonus);
  return { total, scarcityMult, mutMult, starMult, traitBonus };
}

export function TradeCodesPage({
  db,
  calibration,
  onNotify,
  embedded = false,
}: TradeCodesPageProps) {
  const { lang, t } = useI18n();
  const tradeableUnits = useMemo(
    () =>
      db.units
        .filter((u) => !u.archived)
        .sort((a, b) => Number(a.obtainable) - Number(b.obtainable) || b.effectiveCritDps - a.effectiveCritDps),
    [db.units],
  );
  const unitById = useMemo(() => new Map(db.units.map((u) => [u.id, u])), [db.units]);

  const [yourOffer, setYourOffer] = useState<TradeOfferEntry[]>(() => {
    const sample = tradeableUnits.find((u) => !u.obtainable) || tradeableUnits[0];
    return sample
      ? [{ id: 'y-1', unitId: sample.id, starLevel: 3, mutationId: 'honored', traitId: 'instinct', doubleTrait: false }]
      : [];
  });
  const [theirOffer, setTheirOffer] = useState<TradeOfferEntry[]>(() => {
    const sample = tradeableUnits.find((u) => u.obtainable && u.rarity === 'Cosmic') || tradeableUnits[1];
    return sample
      ? [{ id: 't-1', unitId: sample.id, starLevel: 5, mutationId: 'genius', traitId: 'psychic', doubleTrait: false }]
      : [];
  });

  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [showHistorical, setShowHistorical] = useState(false);

  const addEntry = (side: 'yours' | 'theirs') => {
    const u = tradeableUnits[0];
    if (!u) return;
    soundEngine.playClick();
    const item: TradeOfferEntry = {
      id: `${side}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      unitId: u.id,
      starLevel: 0,
      mutationId: 'none',
      traitId: 'none',
      doubleTrait: false,
    };
    if (side === 'yours') setYourOffer([...yourOffer, item]);
    else setTheirOffer([...theirOffer, item]);
  };

  const yourTotal = yourOffer.reduce((acc, e) => {
    const u = unitById.get(e.unitId);
    return acc + (u ? computeTradeValue(e, u, calibration).total : 0);
  }, 0);

  const theirTotal = theirOffer.reduce((acc, e) => {
    const u = unitById.get(e.unitId);
    return acc + (u ? computeTradeValue(e, u, calibration).total : 0);
  }, 0);

  const diffPct =
    yourTotal > 0
      ? ((theirTotal - yourTotal) / yourTotal) * 100
      : theirTotal > 0
        ? 100
        : 0;

  const verdictKind =
    yourTotal === 0 && theirTotal === 0
      ? 'NEUTRAL'
      : yourTotal === 0 && theirTotal > 0
        ? 'WIN'
        : theirTotal === 0 && yourTotal > 0
          ? 'LOSS'
          : diffPct >= 12
            ? 'WIN'
            : diffPct <= -12
              ? 'LOSS'
              : 'FAIR';

  const verdictLabel =
    verdictKind === 'WIN'
      ? t('GANAS (WIN)', 'WIN (Gain Value)')
      : verdictKind === 'LOSS'
        ? t('PIERDES (LOSS)', 'LOSS (Lose Value)')
        : verdictKind === 'FAIR'
          ? t('JUSTO (FAIR)', 'FAIR (Balanced Trade)')
          : t('NEUTRAL', 'NEUTRAL');

  const givingUnobForRollable =
    yourOffer.some((e) => {
      const u = unitById.get(e.unitId);
      return u && !u.obtainable;
    }) &&
    theirOffer.length > 0 &&
    theirOffer.every((e) => {
      const u = unitById.get(e.unitId);
      return u && u.obtainable && u.obtainMethods.includes('Rollable');
    });

  const activeCodes = useMemo(() => db.codes.filter((c) => c.active), [db.codes]);
  const historicalCodes = useMemo(() => db.codes.filter((c) => !c.active), [db.codes]);

  const copyText = async (key: string, text: string) => {
    soundEngine.playChime();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    setCopiedCode(key);
    onNotify?.(
      key === '__all__'
        ? t('¡Todos los códigos activos copiados!', 'All active codes copied!')
        : t(`Código "${text}" copiado`, `Code "${text}" copied`),
    );
    setTimeout(() => setCopiedCode(null), 1800);
  };

  const renderOfferColumn = (
    title: string,
    side: 'yours' | 'theirs',
    entries: TradeOfferEntry[],
    setEntries: (next: TradeOfferEntry[]) => void,
    total: number,
    accent: string,
  ) => (
    <div className="glass-panel rounded-2xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h3 className={`text-sm font-black uppercase ${accent}`}>{title}</h3>
          <div className="text-xl font-black font-mono text-white">{total.toLocaleString()} pts</div>
        </div>
        <button
          onClick={() => addEntry(side)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold text-white cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          {t('Añadir Unidad', 'Add Unit')}
        </button>
      </div>

      <div className="space-y-2.5">
        {entries.map((entry) => {
          const u = unitById.get(entry.unitId);
          const val = u ? computeTradeValue(entry, u, calibration) : null;
          return (
            <div key={entry.id} className="p-3 rounded-xl bg-slate-950/75 border border-white/10 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <select
                  value={entry.unitId}
                  onChange={(e) => {
                    soundEngine.playClick();
                    setEntries(entries.map((x) => (x.id === entry.id ? { ...x, unitId: e.target.value } : x)));
                  }}
                  className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs font-bold text-white"
                >
                  {tradeableUnits.map((unit) => (
                    <option key={unit.id} value={unit.id}>
                      {!unit.obtainable ? '[UNOB] ' : ''}
                      {unit.displayName} ("{unit.alias}") — {unit.rarity}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => {
                    soundEngine.playClick();
                    setEntries(entries.filter((x) => x.id !== entry.id));
                  }}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                <select
                  value={entry.mutationId}
                  onChange={(e) => {
                    soundEngine.playClick();
                    setEntries(entries.map((x) => (x.id === entry.id ? { ...x, mutationId: e.target.value } : x)));
                  }}
                  className="px-2 py-1 rounded-lg bg-slate-900 border border-white/10 text-slate-200"
                >
                  {calibration.mutations.map((m) => (
                    <option key={m.id} value={m.id}>
                      {getMutationName(m, lang)} ({m.valueMult}x)
                    </option>
                  ))}
                </select>

                <select
                  value={entry.starLevel}
                  onChange={(e) => {
                    soundEngine.playClick();
                    setEntries(
                      entries.map((x) =>
                        x.id === entry.id ? { ...x, starLevel: parseInt(e.target.value, 10) } : x,
                      ),
                    );
                  }}
                  className="px-2 py-1 rounded-lg bg-slate-900 border border-white/10 text-slate-200"
                >
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((st) => (
                    <option key={st} value={st}>
                      {getStarLabelLocalized(st, lang)}
                    </option>
                  ))}
                </select>

                <select
                  value={entry.traitId}
                  onChange={(e) => {
                    soundEngine.playClick();
                    setEntries(entries.map((x) => (x.id === entry.id ? { ...x, traitId: e.target.value } : x)));
                  }}
                  className="px-2 py-1 rounded-lg bg-slate-900 border border-white/10 text-slate-200"
                >
                  {calibration.traits.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {getTraitName(tr, lang)}
                    </option>
                  ))}
                </select>
              </div>

              {u && val && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                  <div className="flex items-center gap-1.5">
                    <RarityBadge rarity={u.rarity} />
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${
                        u.obtainable
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-200 border border-rose-500/40'
                      }`}
                    >
                      {u.obtainable ? t('Obtenible', 'Obtainable') : 'UNOBTAINABLE (2.6x)'}
                    </span>
                    <label className="inline-flex items-center gap-1 text-slate-400 cursor-pointer ml-1">
                      <input
                        type="checkbox"
                        checked={entry.doubleTrait}
                        onChange={(e) => {
                          soundEngine.playToggle(e.target.checked);
                          setEntries(
                            entries.map((x) =>
                              x.id === entry.id ? { ...x, doubleTrait: e.target.checked } : x,
                            ),
                          );
                        }}
                        className="accent-fuchsia-500"
                      />
                      2x Trait
                    </label>
                  </div>
                  <span className="font-mono font-black text-cyan-300">
                    {val.total.toLocaleString()} pts
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {!embedded && (
        <div>
          <h1 className="text-2xl font-black text-white flex items-center gap-2">
            <Scale className="w-6 h-6 text-rose-300" />
            {t('Validador de Tradeos & Códigos Activos', 'Trade Value Checker & Active Codes')}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            {t(
              'Evalúa intercambios diferenciando unidades Unobtainable vs. Rollable + valor de mutación, estrellas y traits.',
              'Evaluate trades weighting Unobtainable vs. Rollable scarcity + mutation, star, and trait value.',
            )}
          </p>
        </div>
      )}

      {/* Trade Verdict Banner */}
      <section
        className={`glass-panel rounded-2xl p-5 border ${
          verdictKind === 'WIN'
            ? 'border-emerald-400/50 bg-emerald-500/5'
            : verdictKind === 'LOSS'
              ? 'border-rose-400/50 bg-rose-500/5'
              : 'border-amber-400/45 bg-amber-500/5'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase text-slate-400">
              {t('Veredicto del Intercambio', 'Trade Verdict')}
            </div>
            <div
              className={`text-2xl font-black mt-0.5 ${
                verdictKind === 'WIN'
                  ? 'text-emerald-300'
                  : verdictKind === 'LOSS'
                    ? 'text-rose-300'
                    : 'text-amber-200'
              }`}
            >
              {verdictLabel}{' '}
              {yourTotal > 0 && (
                <span className="text-base font-mono">
                  ({diffPct >= 0 ? '+' : ''}
                  {diffPct.toFixed(1)}%)
                </span>
              )}
            </div>
          </div>

          <div className="text-xs text-slate-300 font-mono">
            {t('Entregas:', 'Giving:')} <strong className="text-white">{yourTotal.toLocaleString()}</strong> ·{' '}
            {t('Recibes:', 'Receiving:')} <strong className="text-cyan-300">{theirTotal.toLocaleString()}</strong>
          </div>
        </div>

        {givingUnobForRollable && (
          <div className="mt-3 p-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <strong>{t('Alerta de escasez:', 'Scarcity warning:')}</strong>{' '}
              {t(
                'Estás entregando al menos una unidad UNOBTAINABLE a cambio únicamente de unidades Rollable (que aún se pueden farmear). Su valor suele apreciarse con cada actualización.',
                'You are giving at least one UNOBTAINABLE unit solely for Rollable units (still farmable). Limited units typically appreciate each update.',
              )}
            </span>
          </div>
        )}
      </section>

      {/* Two-Column Trade Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {renderOfferColumn(
          t('Tu Oferta (Lo que das)', 'Your Offer (Giving)'),
          'yours',
          yourOffer,
          setYourOffer,
          yourTotal,
          'text-rose-300',
        )}
        {renderOfferColumn(
          t('Oferta Recibida (Lo que obtienes)', 'Their Offer (Receiving)'),
          'theirs',
          theirOffer,
          setTheirOffer,
          theirTotal,
          'text-emerald-300',
        )}
      </div>

      {/* CODES SECTION */}
      <section className="glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <Ticket className="w-5 h-5 text-emerald-300" />
              {t('Códigos Activos del Trello', 'Active Trello Codes')} ({activeCodes.length})
            </h2>
            <p className="text-xs text-slate-400">
              {t(
                'Canjeables en el menú Shop (área Death Castle). Extraídos de la tarjeta #183 Working Codes.',
                'Redeem inside the Shop menu (Death Castle area). Parsed from card #183 Working Codes.',
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() =>
                void copyText(
                  '__all__',
                  activeCodes.map((c) => c.code).join('\n'),
                )
              }
              className="btn-anime-emerald inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-slate-950 text-xs font-black cursor-pointer"
            >
              {copiedCode === '__all__' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode === '__all__'
                ? t('¡Todos copiados!', 'All copied!')
                : t('Copiar todos los activos', 'Copy all active')}
            </button>
            <button
              onClick={() => {
                soundEngine.playToggle(!showHistorical);
                setShowHistorical((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 border border-white/10 text-slate-300 text-xs font-semibold cursor-pointer"
            >
              <History className="w-3.5 h-3.5" />
              {showHistorical
                ? t('Ocultar históricos', 'Hide historical')
                : t(`Ver históricos (${historicalCodes.length})`, `Show historical (${historicalCodes.length})`)}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {activeCodes.map((c) => (
            <div
              key={c.code}
              className="p-4 rounded-xl bg-slate-950/80 border border-emerald-400/35 flex flex-col justify-between gap-3"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-base font-black text-emerald-300">{c.code}</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                </div>
                <p className="text-xs text-slate-300 mt-1">{c.reward}</p>
                <span className="inline-block mt-2 text-[10px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-200">
                  {c.updateTag}
                </span>
              </div>
              <button
                onClick={() => void copyText(c.code, c.code)}
                className="btn-anime-emerald w-full py-2 rounded-lg text-slate-950 text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copiedCode === c.code ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCode === c.code ? t('Copiado', 'Copied') : t('Copiar Código', 'Copy Code')}
              </button>
            </div>
          ))}
        </div>

        {showHistorical && historicalCodes.length > 0 && (
          <div className="pt-3 border-t border-white/10 space-y-2">
            <h3 className="text-xs font-bold uppercase text-slate-400">
              {t(
                'Códigos Históricos (UPD 11–14 — pueden estar expirados)',
                'Historical Codes (UPD 11–14 — may be expired)',
              )}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {historicalCodes.map((c) => (
                <div
                  key={c.code}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-950/60 border border-white/5 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono font-bold text-slate-300">{c.code}</span>{' '}
                    <span className="text-[10px] text-slate-500">({c.updateTag})</span>
                    <div className="text-[11px] text-slate-400 truncate">{c.reward}</div>
                  </div>
                  <button
                    onClick={() => void copyText(c.code, c.code)}
                    className="shrink-0 p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                    title={t('Copiar código', 'Copy code')}
                  >
                    {copiedCode === c.code ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
