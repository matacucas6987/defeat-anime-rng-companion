import { useEffect, useRef, useState } from 'react';
import seedDbJson from './data/seed-db.json';
import type {
  CalibrationConfig,
  EvolutionChecklistEntry,
  InventoryUnitEntry,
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
  loadInventory,
  loadRngTrackers,
  loadShowRemoteImages,
  loadTeam,
  saveCachedDatabase,
  saveCalibration,
  saveEvolutionChecklists,
  saveInventory,
  saveRngTrackers,
  saveShowRemoteImages,
  saveTeam,
} from './storage/offlineStore';
import { Layout } from './components/Layout';
import type { GlobalSearchHit, NavTab } from './components/Layout';
import { TrelloImportModal } from './components/TrelloImportModal';
import { InstallHelpModal } from './components/InstallHelpModal';
import { UpdateBanner } from './components/UpdateBanner';
import { usePwaInstall } from './hooks/usePwaInstall';
import { useAppUpdater } from './hooks/useAppUpdater';
import { DashboardPage } from './pages/DashboardPage';
import { UnitsBisPage } from './pages/UnitsBisPage';
import { MyInventoryPage } from './pages/MyInventoryPage';
import type { InventorySubTab } from './pages/MyInventoryPage';
import { FarmingGuidePage } from './pages/FarmingGuidePage';
import type { FarmingSubTab } from './pages/FarmingGuidePage';
import { DpsCalculatorPage } from './pages/DpsCalculatorPage';
import { ToolsHubPage } from './pages/ToolsHubPage';
import type { ToolsSubTab } from './pages/ToolsHubPage';
import { computeBisForUnit } from './utils/bisEngine';
import { useI18n } from './i18n/I18nContext';
import { soundEngine } from './audio/soundEngine';

const SEED_DB = seedDbJson as unknown as NormalizedDatabase;

export default function App() {
  const { t } = useI18n();
  const [db, setDb] = useState<NormalizedDatabase>(SEED_DB);
  const [cachedInIdb, setCachedInIdb] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [inventorySubTab, setInventorySubTab] = useState<InventorySubTab>('units');
  const [plannerUnitId, setPlannerUnitId] = useState<string | null>(null);
  const [farmingSubTab, setFarmingSubTab] = useState<FarmingSubTab>('sim3d');
  const [farmingSearchSeed, setFarmingSearchSeed] = useState('');
  const [toolsSubTab, setToolsSubTab] = useState<ToolsSubTab>('trade');
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [installHelpOpen, setInstallHelpOpen] = useState(false);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(() => soundEngine.isEnabled());
  const [bgmEnabled, setBgmEnabled] = useState<boolean>(() => soundEngine.isBgmEnabled());
  const [bgmPlaying, setBgmPlaying] = useState<boolean>(() => soundEngine.isBgmActuallyPlaying());
  const [bgmVolume, setBgmVolume] = useState<number>(() => soundEngine.getBgmVolume());
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const pwa = usePwaInstall();
  const updater = useAppUpdater();

  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [showRemoteImages, setShowRemoteImages] = useState(() => loadShowRemoteImages());
  const [calibration, setCalibration] = useState<CalibrationConfig>(() => loadCalibration());
  const [inventory, setInventory] = useState<InventoryUnitEntry[]>(() => loadInventory());

  const [teamA, setTeamA] = useState<TeamSlotConfig[]>(() => {
    const saved = loadTeam('A');
    if (saved.length > 0) return saved;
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
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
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

  // Scroll smoothly to top when switching main sections or entering/exiting a unit menu
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [activeTab, selectedUnitId]);

  // Online / Offline listeners + BGM playback subscription
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    const unsubBgm = soundEngine.subscribeBgm(() => {
      setBgmEnabled(soundEngine.isBgmEnabled());
      setBgmPlaying(soundEngine.isBgmActuallyPlaying());
      setBgmVolume(soundEngine.getBgmVolume());
    });
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      unsubBgm();
    };
  }, []);

  const handleToggleSfx = () => {
    const next = soundEngine.toggle();
    setSfxEnabled(next);
    notify(next ? t('Sonidos SFX activados', 'Interactive SFX enabled') : t('Sonidos SFX silenciados', 'SFX muted'));
  };

  const handleToggleBgm = () => {
    const next = soundEngine.toggleBgm();
    setBgmEnabled(next);
    setBgmPlaying(soundEngine.isBgmActuallyPlaying());
    notify(
      next
        ? t('Música Anime Offline activada 🎵', 'Offline Anime Music playing 🎵')
        : t('Música de fondo pausada', 'Background music paused'),
    );
  };

  const handleChangeBgmVolume = (vol: number) => {
    soundEngine.setBgmVolume(vol);
    setBgmVolume(vol);
  };

  const handleManualCheckUpdates = async () => {
    const result = await updater.checkForUpdates(true);
    if (result === 'update-available') {
      notify(t('🚀 ¡Nueva actualización disponible! Pulsa Descargar.', '🚀 New update available! Click Download.'));
    } else if (result === 'up-to-date') {
      notify(t(`✓ Ya tienes la última versión (${updater.currentVersion}).`, `✓ You already have the latest version (${updater.currentVersion}).`));
    } else if (result === 'offline') {
      notify(t('Modo Offline activo: tu caché y datos locales están seguros.', 'Offline Mode active: your cache and local data are safe.'));
    } else if (result === 'portable') {
      notify(t('Edición Portátil Offline (file://).', 'Portable Offline Edition (file://).'));
    }
  };

  const handleUpdateCalibration = (next: CalibrationConfig) => {
    setCalibration(next);
    saveCalibration(next);
  };

  const handleUpdateInventory = (items: InventoryUnitEntry[]) => {
    setInventory(items);
    saveInventory(items);
  };

  const handleSaveUnitSlotToInventory = (unit: UnitRecord, slot: TeamSlotConfig) => {
    soundEngine.playChime();
    const now = new Date().toISOString();
    const entry: InventoryUnitEntry = {
      ...slot,
      id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      unitId: unit.id,
      createdAt: now,
      updatedAt: now,
    };
    handleUpdateInventory([entry, ...inventory]);
    notify(
      t(
        `💾 ${unit.displayName} guardado en Mi Inventario (${inventory.length + 1} unidades).`,
        `💾 ${unit.displayName} saved to My Inventory (${inventory.length + 1} units).`,
      ),
    );
  };

  const handleSavePulledEntryToInventory = (entry: InventoryUnitEntry) => {
    soundEngine.playChime();
    handleUpdateInventory([entry, ...inventory]);
    const u = db.units.find((x) => x.id === entry.unitId);
    notify(
      t(
        `💾 ${u?.displayName || 'Unidad'} guardado en Mi Inventario.`,
        `💾 ${u?.displayName || 'Unit'} saved to My Inventory.`,
      ),
    );
  };

  const handleChangeTeamA = (slots: TeamSlotConfig[]) => {
    setTeamA(slots);
    saveTeam('A', slots);
  };

  const handleChangeTeamB = (slots: TeamSlotConfig[]) => {
    setTeamB(slots);
    saveTeam('B', slots);
  };

  const handleLoadAutoTeamToCalculator = (slots: TeamSlotConfig[]) => {
    handleChangeTeamA(slots);
    setActiveTab('calculator');
    notify(
      t(
        `🚀 Formación automática (${slots.length} slots) cargada en Equipo A.`,
        `🚀 Auto-team (${slots.length} slots) loaded into Team A.`,
      ),
    );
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
    notify(
      t(
        `Base actualizada: ${newDb.units.filter((u) => !u.archived).length} unidades guardadas offline.`,
        `Database updated: ${newDb.units.filter((u) => !u.archived).length} units cached offline.`,
      ),
    );
  };

  const handleResetToSeed = async () => {
    await clearCachedDatabase();
    await saveCachedDatabase(SEED_DB);
    setDb(SEED_DB);
    setCachedInIdb(true);
    notify(t('Base restaurada al Trello JSON oficial incluido.', 'Database restored to bundled official Trello JSON.'));
  };

  const handleInspectUnit = (unit: UnitRecord) => {
    soundEngine.playChime();
    setSelectedUnitId(unit.id);
    setActiveTab('units');
  };

  const handleOpenUnitById = (unitId: string) => {
    soundEngine.playChime();
    setSelectedUnitId(unitId);
    setActiveTab('units');
  };

  const handlePlanStarsForUnit = (unitId: string) => {
    setPlannerUnitId(unitId);
    setInventorySubTab('stars');
    setActiveTab('inventory');
  };

  const handleSelectSearchHit = (hit: GlobalSearchHit) => {
    if (hit.kind === 'unit') {
      setSelectedUnitId(hit.id);
      setActiveTab('units');
    } else if (hit.kind === 'material') {
      setFarmingSearchSeed(hit.title);
      setFarmingSubTab('materials');
      setActiveTab('farming');
    } else if (hit.kind === 'accessory') {
      setFarmingSearchSeed(hit.title);
      setFarmingSubTab('accessories');
      setActiveTab('farming');
    } else if (hit.kind === 'zone') {
      setFarmingSearchSeed(hit.title);
      setFarmingSubTab('zones');
      setActiveTab('farming');
    } else if (hit.kind === 'code') {
      setToolsSubTab('trade');
      setActiveTab('tools');
    }
  };

  const handleSendBisToCalculator = (unit: UnitRecord, customSlot?: TeamSlotConfig) => {
    soundEngine.playChime();
    const newSlot: TeamSlotConfig = customSlot
      ? { ...customSlot, id: `lab-${Date.now()}`, unitId: unit.id }
      : (() => {
          const bis = computeBisForUnit(unit, db, calibration);
          const isCappedCrit =
            unit.displayName === 'Saitama (Serious)' || unit.displayName === 'Guts (Berserk)';
          return {
            id: `bis-${Date.now()}`,
            unitId: unit.id,
            starLevel: bis.recommendedStars,
            mutationId: bis.mutationId,
            trait1Id: bis.primaryTraitId,
            trait2Id: bis.secondaryTraitId,
            unitUpgradeDmgPct: 0.05,
            unitUpgradeCritPct: isCappedCrit ? 0 : 0.15,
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
        })();
    const existingIdx = teamA.findIndex((s) => s.unitId === unit.id);
    let next: TeamSlotConfig[];
    if (existingIdx !== -1) {
      next = teamA.map((s, idx) => (idx === existingIdx ? { ...newSlot, id: s.id } : s));
      notify(
        t(
          `${unit.displayName} actualizado en Equipo A (Slot #${existingIdx + 1}).`,
          `${unit.displayName} updated in Team A (Slot #${existingIdx + 1}).`,
        ),
      );
    } else {
      next = teamA.length < 6 ? [...teamA, newSlot] : [...teamA.slice(0, 5), newSlot];
      notify(t(`${unit.displayName} añadido al Equipo A.`, `${unit.displayName} added to Team A.`));
    }
    handleChangeTeamA(next);
    setActiveTab('calculator');
  };

  const handleCreateEvoChecklist = (unit: UnitRecord) => {
    soundEngine.playChime();
    const baseUnit = unit.evolvesFromId ? db.units.find((u) => u.id === unit.evolvesFromId) : undefined;
    const materials: EvolutionChecklistEntry['materials'] = [];
    if (baseUnit) {
      materials.push({
        name: t(
          `Copias de ${baseUnit.displayName} (misma mutación)`,
          `Copies of ${baseUnit.displayName} (same mutation)`,
        ),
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
    setFarmingSubTab('rng');
    setActiveTab('farming');
    notify(t(`Checklist de evolución creada para ${unit.displayName}.`, `Evolution checklist created for ${unit.displayName}.`));
  };

  const handleTrackDropInRng = (label: string, sourceName: string, dropRatePct: number) => {
    soundEngine.playChime();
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
    setFarmingSubTab('rng');
    setActiveTab('farming');
    notify(
      t(
        `Rastreador RNG creado para ${label} (${dropRatePct}%).`,
        `RNG tracker created for ${label} (${dropRatePct}%).`,
      ),
    );
  };

  const handleClickInstall = async () => {
    if (pwa.canPromptNative) {
      const outcome = await pwa.triggerInstall();
      if (outcome === 'accepted') {
        soundEngine.playRngBurst('cosmic');
        notify(t('¡Defeat Anime RNG Companion instalada correctamente!', 'Defeat Anime RNG Companion installed!'));
      } else if (outcome === 'unavailable') {
        setInstallHelpOpen(true);
      }
      return;
    }
    setInstallHelpOpen(true);
  };

  const selectedUnitObj = db.units.find((u) => u.id === selectedUnitId);
  const breadcrumbSub =
    activeTab === 'units' && selectedUnitObj
      ? selectedUnitObj.displayName
      : activeTab === 'inventory'
        ? inventorySubTab === 'stars'
          ? t('Estrellas 3D & Trofeos', '3D Stars & Trophies')
          : t('Mis Unidades & Auto-Equipo', 'My Units & Auto-Team')
        : activeTab === 'farming'
          ? farmingSubTab === 'sim3d'
            ? t('Simulador 3D', '3D Simulator')
            : farmingSubTab === 'rng'
              ? t('Rastreador RNG', 'RNG Tracker')
              : farmingSubTab === 'zones'
                ? t('Zonas 1–26', 'Zones 1–26')
                : farmingSubTab === 'raids'
                  ? t('Raids & Torres', 'Raids & Towers')
                  : farmingSubTab === 'accessories'
                    ? t('Accesorios & Sets', 'Accessories & Sets')
                    : farmingSubTab === 'materials'
                      ? t('Materiales', 'Materials')
                      : t('Armas', 'Weapons')
          : activeTab === 'tools'
            ? toolsSubTab === 'trade'
              ? t('Tradeos & Códigos', 'Trades & Codes')
              : toolsSubTab === 'traits'
                ? t('Mutaciones & Rasgos', 'Mutations & Traits')
                : t('Actualizador & JSON', 'Updater & JSON')
            : undefined;

  return (
    <Layout
      activeTab={activeTab}
      breadcrumbSub={breadcrumbSub}
      onSelectTab={(tab) => {
        if (tab === 'units') {
          setSelectedUnitId(null);
        }
        setActiveTab(tab);
      }}
      onSelectSearchHit={handleSelectSearchHit}
      db={db}
      isOnline={isOnline}
      cachedInIdb={cachedInIdb}
      showRemoteImages={showRemoteImages}
      onToggleRemoteImages={handleToggleRemoteImages}
      sfxEnabled={sfxEnabled}
      onToggleSfx={handleToggleSfx}
      bgmEnabled={bgmEnabled}
      bgmPlaying={bgmPlaying}
      bgmVolume={bgmVolume}
      onToggleBgm={handleToggleBgm}
      onChangeBgmVolume={handleChangeBgmVolume}
      updateStatus={updater.status}
      onCheckUpdates={() => void handleManualCheckUpdates()}
      onOpenImport={() => setImportOpen(true)}
      canPromptInstall={pwa.canPromptNative}
      isAppInstalled={pwa.isInstalled}
      isOfflineFile={pwa.isOfflineFile}
      onClickInstall={handleClickInstall}
      offlineZipAvailable={pwa.offlineZipAvailable}
      offlineZipUrl={pwa.offlineZipUrl}
      offlineZipFilename={pwa.offlineZipFilename}
      onNotify={notify}
    >
      {activeTab === 'dashboard' && (
        <DashboardPage
          db={db}
          calibration={calibration}
          showRemoteImages={showRemoteImages}
          onNavigate={(tab, sub) => {
            if (tab === 'inventory' && sub) setInventorySubTab(sub as InventorySubTab);
            if (tab === 'farming' && sub) setFarmingSubTab(sub as FarmingSubTab);
            if (tab === 'tools' && sub) setToolsSubTab(sub as ToolsSubTab);
            if (tab === 'units') setSelectedUnitId(null);
            setActiveTab(tab);
          }}
          onInspectUnit={handleInspectUnit}
          onNotify={notify}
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
          onSaveToInventory={handleSaveUnitSlotToInventory}
          onPlanStars={handlePlanStarsForUnit}
          onCreateEvoChecklist={handleCreateEvoChecklist}
          onNotify={notify}
        />
      )}

      {activeTab === 'inventory' && (
        <MyInventoryPage
          db={db}
          calibration={calibration}
          showRemoteImages={showRemoteImages}
          inventory={inventory}
          teamA={teamA}
          activeSubTab={inventorySubTab}
          plannerInitialUnitId={plannerUnitId}
          onChangeSubTab={setInventorySubTab}
          onUpdateInventory={handleUpdateInventory}
          onLoadTeamToCalculator={handleLoadAutoTeamToCalculator}
          onSendUnitToCalculator={handleSendBisToCalculator}
          onOpenUnit={handleOpenUnitById}
          onNotify={notify}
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

      {activeTab === 'farming' && (
        <FarmingGuidePage
          db={db}
          calibration={calibration}
          showRemoteImages={showRemoteImages}
          activeSubTab={farmingSubTab}
          onChangeSubTab={setFarmingSubTab}
          initialSearch={farmingSearchSeed}
          onConsumeInitialSearch={() => setFarmingSearchSeed('')}
          trackers={rngTrackers}
          checklists={evoChecklists}
          onUpdateTrackers={handleUpdateTrackers}
          onUpdateChecklists={handleUpdateChecklists}
          onTrackDropInRng={handleTrackDropInRng}
          onSaveToInventory={handleSavePulledEntryToInventory}
          onOpenUnit={handleOpenUnitById}
          onNotify={notify}
        />
      )}

      {activeTab === 'tools' && (
        <ToolsHubPage
          db={db}
          calibration={calibration}
          activeSubTab={toolsSubTab}
          onChangeSubTab={setToolsSubTab}
          onUpdateCalibration={handleUpdateCalibration}
          onOpenImport={() => setImportOpen(true)}
          onResetToSeed={handleResetToSeed}
          currentAppVersion={updater.currentVersion}
          remoteAppVersion={updater.remoteManifest?.version}
          updateStatus={updater.status}
          onCheckUpdates={() => void handleManualCheckUpdates()}
          onApplyUpdate={() => void updater.applyUpdate()}
          onNotify={notify}
        />
      )}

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

      <UpdateBanner
        visible={updater.updateAvailable && !updater.dismissed}
        updating={updater.status === 'updating'}
        currentVersion={updater.currentVersion}
        remoteManifest={updater.remoteManifest}
        onUpdateNow={() => void updater.applyUpdate()}
        onDismiss={updater.dismiss}
      />

      {toast && (
        <div className="fixed top-16 right-4 z-50 pointer-events-none px-4 py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-600/95 to-indigo-600/95 backdrop-blur-md text-white text-xs font-bold shadow-2xl shadow-fuchsia-950/70 border border-fuchsia-300/50">
          {toast}
        </div>
      )}
    </Layout>
  );
}
