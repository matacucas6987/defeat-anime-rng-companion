import { useEffect, useState } from 'react';
import seedDbJson from './data/seed-db.json';
import type {
  CalibrationConfig,
  EvolutionChecklistEntry,
  NormalizedDatabase,
  RngTrackerItem,
  TeamSlotConfig,
  UnitRecord,
} from './types/database';
import {
  clearCachedDatabase,
  loadCachedDatabase,
  loadCalibration,
  loadEvolutionChecklists,
  loadRngTrackers,
  loadShowRemoteImages,
  loadTeam,
  saveCachedDatabase,
  saveCalibration,
  saveEvolutionChecklists,
  saveRngTrackers,
  saveShowRemoteImages,
  saveTeam,
} from './storage/offlineStore';
import { Layout } from './components/Layout';
import type { NavTab } from './components/Layout';
import { TrelloImportModal } from './components/TrelloImportModal';
import { InstallHelpModal } from './components/InstallHelpModal';
import { usePwaInstall } from './hooks/usePwaInstall';
import { DashboardPage } from './pages/DashboardPage';
import { UnitsBisPage } from './pages/UnitsBisPage';
import { TraitsMutationsPage } from './pages/TraitsMutationsPage';
import { FarmingGuidePage } from './pages/FarmingGuidePage';
import { DpsCalculatorPage } from './pages/DpsCalculatorPage';
import { RngTrackerPage } from './pages/RngTrackerPage';
import { TradeCodesPage } from './pages/TradeCodesPage';
import { computeBisForUnit } from './utils/bisEngine';

const SEED_DB = seedDbJson as unknown as NormalizedDatabase;

export default function App() {
  const [db, setDb] = useState<NormalizedDatabase>(SEED_DB);
  const [cachedInIdb, setCachedInIdb] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const pwa = usePwaInstall();

  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [showRemoteImages, setShowRemoteImages] = useState(() => loadShowRemoteImages());
  const [calibration, setCalibration] = useState<CalibrationConfig>(() => loadCalibration());

  const [teamA, setTeamA] = useState<TeamSlotConfig[]>(() => {
    const saved = loadTeam('A');
    if (saved.length > 0) return saved;
    // Seed a helpful starter team on first open
    const starter = SEED_DB.units
      .filter((u) => !u.archived && ['Jin-Woo (Monarch)', 'Igris', 'Beru'].includes(u.displayName))
      .slice(0, 3);
    return starter.map((u, i) => ({
      id: `init-a-${i}`,
      unitId: u.id,
      starLevel: 5,
      mutationId: 'genius',
      trait1Id: 'instinct',
      trait2Id: 'none',
      unitUpgradeDmgPct: 0.05,
      unitUpgradeCritPct: 0.15,
      accessoryTopId: '',
      accessoryBottomId: '',
      accessoryStars: 3,
      topMainStat: 'dmg',
      bottomMainStat: 'critDmg',
      topSubStat: 'critChance',
      bottomSubStat: 'abilityCd',
      useExclusiveAccessory: true,
      useTransformation: false,
    }));
  });
  const [teamB, setTeamB] = useState<TeamSlotConfig[]>(() => loadTeam('B'));
  const [rngTrackers, setRngTrackers] = useState<RngTrackerItem[]>(() => {
    const saved = loadRngTrackers();
    if (saved.length > 0) return saved;
    return [
      {
        id: 'rng-seed-1',
        label: "Maine's Arm",
        sourceName: 'Neon District - Zone 26',
        dropRatePct: 0.05,
        runs: 0,
        x2DropsActive: false,
        targetQuantity: 1,
        obtainedCount: 0,
        createdAt: new Date().toISOString(),
      },
    ];
  });
  const [evoChecklists, setEvoChecklists] = useState<EvolutionChecklistEntry[]>(() =>
    loadEvolutionChecklists(),
  );

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  // Hydrate / seed IndexedDB offline cache
  useEffect(() => {
    let mounted = true;
    (async () => {
      const cached = await loadCachedDatabase();
      if (!mounted) return;
      if (cached && cached.meta && Array.isArray(cached.units)) {
        setDb(cached);
        setCachedInIdb(true);
      } else {
        await saveCachedDatabase(SEED_DB);
        if (mounted) setCachedInIdb(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Online / Offline listeners
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleUpdateCalibration = (next: CalibrationConfig) => {
    setCalibration(next);
    saveCalibration(next);
  };

  const handleChangeTeamA = (slots: TeamSlotConfig[]) => {
    setTeamA(slots);
    saveTeam('A', slots);
  };

  const handleChangeTeamB = (slots: TeamSlotConfig[]) => {
    setTeamB(slots);
    saveTeam('B', slots);
  };

  const handleUpdateTrackers = (items: RngTrackerItem[]) => {
    setRngTrackers(items);
    saveRngTrackers(items);
  };

  const handleUpdateChecklists = (entries: EvolutionChecklistEntry[]) => {
    setEvoChecklists(entries);
    saveEvolutionChecklists(entries);
  };

  const handleToggleRemoteImages = () => {
    const next = !showRemoteImages;
    setShowRemoteImages(next);
    saveShowRemoteImages(next);
  };

  const handleImportComplete = async (newDb: NormalizedDatabase) => {
    await saveCachedDatabase(newDb);
    setDb(newDb);
    setCachedInIdb(true);
    notify(`Base actualizada: ${newDb.units.filter((u) => !u.archived).length} unidades guardadas offline.`);
  };

  const handleResetToSeed = async () => {
    await clearCachedDatabase();
    await saveCachedDatabase(SEED_DB);
    setDb(SEED_DB);
    setCachedInIdb(true);
    notify('Base restaurada al Trello JSON original incluido.');
  };

  const handleInspectUnit = (unit: UnitRecord) => {
    setSelectedUnitId(unit.id);
    setActiveTab('units');
  };

  const handleOpenUnitById = (unitId: string) => {
    setSelectedUnitId(unitId);
    setActiveTab('units');
  };

  const handleSendBisToCalculator = (unit: UnitRecord) => {
    const bis = computeBisForUnit(unit, db, calibration);
    const newSlot: TeamSlotConfig = {
      id: `bis-${Date.now()}`,
      unitId: unit.id,
      starLevel: bis.recommendedStars,
      mutationId: bis.mutationId,
      trait1Id: bis.primaryTraitId,
      trait2Id: bis.secondaryTraitId,
      unitUpgradeDmgPct: 0.05,
      unitUpgradeCritPct: 0.15,
      accessoryTopId: bis.recommendedTop?.id || '',
      accessoryBottomId: bis.recommendedBottom?.id || '',
      accessoryStars: 3,
      topMainStat: bis.topMainStat,
      bottomMainStat: bis.bottomMainStat,
      topSubStat: bis.topSubStat,
      bottomSubStat: bis.bottomSubStat,
      useExclusiveAccessory: bis.accessoryMode === 'exclusive',
      useTransformation: Boolean(unit.transformation),
    };
    const existingIdx = teamA.findIndex((s) => s.unitId === unit.id);
    let next: TeamSlotConfig[];
    if (existingIdx !== -1) {
      next = teamA.map((s, idx) => (idx === existingIdx ? { ...newSlot, id: s.id } : s));
      notify(`${unit.displayName} actualizado a BiS en Equipo A (Slot #${existingIdx + 1}).`);
    } else {
      next = teamA.length < 6 ? [...teamA, newSlot] : [...teamA.slice(0, 5), newSlot];
      notify(`${unit.displayName} (BiS) añadido al Equipo A.`);
    }
    handleChangeTeamA(next);
    setActiveTab('calculator');
  };

  const handleCreateEvoChecklist = (unit: UnitRecord) => {
    const baseUnit = unit.evolvesFromId ? db.units.find((u) => u.id === unit.evolvesFromId) : undefined;
    const materials: EvolutionChecklistEntry['materials'] = [];
    if (baseUnit) {
      materials.push({
        name: `Copias de ${baseUnit.displayName} (misma mutación)`,
        needed: 2,
        owned: 0,
      });
    }
    for (const m of unit.evolutionMaterials) {
      materials.push({
        name: m.name,
        materialId: m.materialId,
        needed: /essence/i.test(m.name) ? 10 : 1,
        owned: 0,
      });
    }
    const entry: EvolutionChecklistEntry = {
      id: `evo-${Date.now()}`,
      targetUnitId: unit.id,
      targetUnitName: `${unit.displayName} ("${unit.alias}")`,
      materials,
      createdAt: new Date().toISOString(),
    };
    handleUpdateChecklists([entry, ...evoChecklists]);
    setActiveTab('rng');
    notify(`Checklist de evolución creada para ${unit.displayName}.`);
  };

  const handleTrackDropInRng = (label: string, sourceName: string, dropRatePct: number) => {
    const item: RngTrackerItem = {
      id: `rng-${Date.now()}`,
      label,
      sourceName,
      dropRatePct,
      runs: 0,
      x2DropsActive: false,
      targetQuantity: 1,
      obtainedCount: 0,
      createdAt: new Date().toISOString(),
    };
    handleUpdateTrackers([item, ...rngTrackers]);
    setActiveTab('rng');
    notify(`Rastreador RNG creado para ${label} (${dropRatePct}%).`);
  };

  const handleClickInstall = async () => {
    if (pwa.canPromptNative) {
      const outcome = await pwa.triggerInstall();
      if (outcome === 'accepted') {
        notify('¡Defeat Anime RNG Companion instalada correctamente!');
      } else if (outcome === 'unavailable') {
        setInstallHelpOpen(true);
      }
      return;
    }
    setInstallHelpOpen(true);
  };

  return (
    <Layout
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      db={db}
      isOnline={isOnline}
      cachedInIdb={cachedInIdb}
      showRemoteImages={showRemoteImages}
      onToggleRemoteImages={handleToggleRemoteImages}
      onOpenImport={() => setImportOpen(true)}
      canPromptInstall={pwa.canPromptNative}
      isAppInstalled={pwa.isInstalled}
      isOfflineFile={pwa.isOfflineFile}
      onClickInstall={handleClickInstall}
      offlineZipAvailable={pwa.offlineZipAvailable}
      offlineZipUrl={pwa.offlineZipUrl}
      offlineZipFilename={pwa.offlineZipFilename}
    >
      {activeTab === 'dashboard' && (
        <DashboardPage
          db={db}
          calibration={calibration}
          showRemoteImages={showRemoteImages}
          onNavigate={setActiveTab}
          onInspectUnit={handleInspectUnit}
        />
      )}

      {activeTab === 'units' && (
        <UnitsBisPage
          db={db}
          calibration={calibration}
          showRemoteImages={showRemoteImages}
          selectedUnitId={selectedUnitId}
          onSelectUnitId={setSelectedUnitId}
          onSendToCalculator={handleSendBisToCalculator}
          onCreateEvoChecklist={handleCreateEvoChecklist}
        />
      )}

      {activeTab === 'traits' && (
        <TraitsMutationsPage
          db={db}
          calibration={calibration}
          onUpdateCalibration={handleUpdateCalibration}
        />
      )}

      {activeTab === 'farming' && (
        <FarmingGuidePage
          db={db}
          showRemoteImages={showRemoteImages}
          onTrackDropInRng={handleTrackDropInRng}
          onOpenUnit={handleOpenUnitById}
        />
      )}

      {activeTab === 'calculator' && (
        <DpsCalculatorPage
          db={db}
          calibration={calibration}
          showRemoteImages={showRemoteImages}
          teamA={teamA}
          teamB={teamB}
          onChangeTeamA={handleChangeTeamA}
          onChangeTeamB={handleChangeTeamB}
        />
      )}

      {activeTab === 'rng' && (
        <RngTrackerPage
          db={db}
          trackers={rngTrackers}
          checklists={evoChecklists}
          onUpdateTrackers={handleUpdateTrackers}
          onUpdateChecklists={handleUpdateChecklists}
        />
      )}

      {activeTab === 'trade' && <TradeCodesPage db={db} calibration={calibration} />}

      <TrelloImportModal
        open={importOpen}
        currentDb={db}
        onClose={() => setImportOpen(false)}
        onImportComplete={handleImportComplete}
        onResetToSeed={handleResetToSeed}
      />

      <InstallHelpModal
        open={installHelpOpen}
        onClose={() => setInstallHelpOpen(false)}
        isIos={pwa.isIos}
        isAndroid={pwa.isAndroid}
        offlineZipAvailable={pwa.offlineZipAvailable}
      />

      {toast && (
        <div className="fixed top-4 right-4 z-50 pointer-events-none px-4 py-2.5 rounded-xl bg-fuchsia-600/95 backdrop-blur-md text-white text-xs font-bold shadow-xl shadow-fuchsia-950/60 border border-fuchsia-300/40">
          {toast}
        </div>
      )}
    </Layout>
  );
}
