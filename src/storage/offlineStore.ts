import type {
  CalibrationConfig,
  EvolutionChecklistEntry,
  NormalizedDatabase,
  RngTrackerItem,
  TeamSlotConfig,
} from '../types/database';
import { DEFAULT_CALIBRATION } from '../data/traitsAndMutations';

const IDB_NAME = 'dar_companion_offline_db';
const IDB_VERSION = 1;
const STORE_NAME = 'datasets';
const ACTIVE_DB_KEY = 'active_trello_db_v2';

const LS_KEYS = {
  calibration: 'dar_calibration_v2_official',
  teamA: 'dar_team_a_v2_official',
  teamB: 'dar_team_b_v2_official',
  rngTrackers: 'dar_rng_trackers_v1',
  evoChecklists: 'dar_evo_checklists_v1',
  showRemoteImages: 'dar_show_remote_images_v1',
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
