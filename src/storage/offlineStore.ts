import type {
  CalibrationConfig,
  EvolutionChecklistEntry,
  InventoryUnitEntry,
  Language,
  NormalizedDatabase,
  RngTrackerItem,
  TeamSlotConfig,
} from '../types/database';
import { DEFAULT_CALIBRATION } from '../data/traitsAndMutations';

const IDB_NAME = 'dar_companion_offline_db';
const IDB_VERSION = 2;
const STORE_NAME = 'datasets';
const GLB_STORE_NAME = 'custom_glb_models';
const ACTIVE_DB_KEY = 'active_trello_db_v4';

const LS_KEYS = {
  calibration: 'dar_calibration_v2_official',
  teamA: 'dar_team_a_v2_official',
  teamB: 'dar_team_b_v2_official',
  rngTrackers: 'dar_rng_trackers_v1',
  evoChecklists: 'dar_evo_checklists_v1',
  showRemoteImages: 'dar_show_remote_images_v1',
  language: 'dar_language_v1',
  sfxEnabled: 'dar_sfx_enabled_v1',
  bgmEnabled: 'dar_bgm_enabled_v1',
  bgmVolume: 'dar_bgm_volume_v1',
  inventory: 'dar_my_inventory_v1',
  graphicsQuality: 'dar_graphics_quality_v1',
};

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
      if (!db.objectStoreNames.contains(GLB_STORE_NAME)) {
        db.createObjectStore(GLB_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadCachedDatabase(): Promise<NormalizedDatabase | null> {
  try {
    const db = await openIdb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(ACTIVE_DB_KEY);
      req.onsuccess = () => resolve((req.result as NormalizedDatabase) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function saveCachedDatabase(data: NormalizedDatabase): Promise<void> {
  try {
    const db = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(data, ACTIVE_DB_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('IndexedDB save failed:', err);
  }
}

export async function clearCachedDatabase(): Promise<void> {
  try {
    const db = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(ACTIVE_DB_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export function loadCalibration(): CalibrationConfig {
  const stored = readJson<CalibrationConfig | null>(LS_KEYS.calibration, null);
  if (
    !stored ||
    !Array.isArray(stored.mutations) ||
    !Array.isArray(stored.traits) ||
    !Array.isArray(stored.starMultipliers) ||
    stored.starMultipliers.length !== 11
  ) {
    return DEFAULT_CALIBRATION;
  }
  return stored;
}

export function saveCalibration(cfg: CalibrationConfig): void {
  writeJson(LS_KEYS.calibration, cfg);
}

export function loadTeam(which: 'A' | 'B'): TeamSlotConfig[] {
  return readJson<TeamSlotConfig[]>(which === 'A' ? LS_KEYS.teamA : LS_KEYS.teamB, []);
}

export function saveTeam(which: 'A' | 'B', slots: TeamSlotConfig[]): void {
  writeJson(which === 'A' ? LS_KEYS.teamA : LS_KEYS.teamB, slots);
}

export function loadRngTrackers(): RngTrackerItem[] {
  return readJson<RngTrackerItem[]>(LS_KEYS.rngTrackers, []);
}

export function saveRngTrackers(items: RngTrackerItem[]): void {
  writeJson(LS_KEYS.rngTrackers, items);
}

export function loadEvolutionChecklists(): EvolutionChecklistEntry[] {
  return readJson<EvolutionChecklistEntry[]>(LS_KEYS.evoChecklists, []);
}

export function saveEvolutionChecklists(entries: EvolutionChecklistEntry[]): void {
  writeJson(LS_KEYS.evoChecklists, entries);
}

export function loadShowRemoteImages(): boolean {
  return readJson<boolean>(LS_KEYS.showRemoteImages, true);
}

export function saveShowRemoteImages(v: boolean): void {
  writeJson(LS_KEYS.showRemoteImages, v);
}

export function loadLanguage(): Language {
  const stored = readJson<string>(LS_KEYS.language, 'es');
  return stored === 'en' ? 'en' : 'es';
}

export function saveLanguage(lang: Language): void {
  writeJson(LS_KEYS.language, lang);
}

export function loadSfxEnabled(): boolean {
  return readJson<boolean>(LS_KEYS.sfxEnabled, true);
}

export function saveSfxEnabled(v: boolean): void {
  writeJson(LS_KEYS.sfxEnabled, v);
}

export function loadBgmEnabled(): boolean {
  return readJson<boolean>(LS_KEYS.bgmEnabled, true);
}

export function saveBgmEnabled(v: boolean): void {
  writeJson(LS_KEYS.bgmEnabled, v);
}

export function loadBgmVolume(): number {
  const stored = readJson<number>(LS_KEYS.bgmVolume, 0.35);
  if (!Number.isFinite(stored)) return 0.35;
  return Math.min(1, Math.max(0, stored));
}

export function saveBgmVolume(v: number): void {
  writeJson(LS_KEYS.bgmVolume, Math.min(1, Math.max(0, v)));
}

export function loadInventory(): InventoryUnitEntry[] {
  const arr = readJson<InventoryUnitEntry[]>(LS_KEYS.inventory, []);
  return Array.isArray(arr) ? arr : [];
}

export function saveInventory(items: InventoryUnitEntry[]): void {
  writeJson(LS_KEYS.inventory, items);
}

export type GraphicsQuality = 'ultra' | 'performance';

export function loadGraphicsQuality(): GraphicsQuality {
  try {
    const raw = localStorage.getItem(LS_KEYS.graphicsQuality);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed === 'ultra' || parsed === 'performance') return parsed;
    }
  } catch {
    // ignore storage read issues
  }
  // Auto-select smooth mode only on very constrained devices; default Ultra 3D on modern PC/mobile
  if (typeof window !== 'undefined') {
    const lowCores = typeof navigator !== 'undefined' && (navigator.hardwareConcurrency || 8) <= 2;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (lowCores || reducedMotion) return 'performance';
  }
  return 'ultra';
}

export function saveGraphicsQuality(q: GraphicsQuality): void {
  writeJson(LS_KEYS.graphicsQuality, q);
}

export interface StoredCustomGlbModel {
  fileName: string;
  buffer: ArrayBuffer;
  savedAt: string;
}

export async function saveCustomGlbModel(unitId: string, fileName: string, buffer: ArrayBuffer): Promise<void> {
  try {
    const db = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(GLB_STORE_NAME, 'readwrite');
      tx.objectStore(GLB_STORE_NAME).put(
        { fileName, buffer, savedAt: new Date().toISOString() } as StoredCustomGlbModel,
        unitId,
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore storage quota errors; runtime session still renders the loaded GLB
  }
}

export async function loadCustomGlbModel(unitId: string): Promise<StoredCustomGlbModel | null> {
  try {
    const db = await openIdb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(GLB_STORE_NAME, 'readonly');
      const req = tx.objectStore(GLB_STORE_NAME).get(unitId);
      req.onsuccess = () => resolve((req.result as StoredCustomGlbModel) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteCustomGlbModel(unitId: string): Promise<void> {
  try {
    const db = await openIdb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(GLB_STORE_NAME, 'readwrite');
      tx.objectStore(GLB_STORE_NAME).delete(unitId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}
