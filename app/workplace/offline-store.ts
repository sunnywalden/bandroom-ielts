// Pure client-side IndexedDB store (+ localStorage mirror fallback) for F2:
// 1. Offline readable phrasebook cache ("上会句库").
// 2. Workplace pending audio upload queue with retry on network recovery.
import type { PhrasebookEntry } from './workplace-types';

const DB_NAME = 'bandroom_workplace_offline';
const DB_VERSION = 1;
const PHRASE_STORE = 'phrasebook';
const AUDIO_STORE = 'audio_queue';
const PHRASE_CACHE_KEY = 'bandroom-workplace-phrasebook-offline';

export type PendingAudioItem = {
  id: string;
  account: string;
  scenarioId: string;
  turnIndex?: number;
  mimeType: string;
  bytes: ArrayBuffer;
  createdAt: number;
};

function openOfflineDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise(resolve => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(PHRASE_STORE)) {
          db.createObjectStore(PHRASE_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(AUDIO_STORE)) {
          db.createObjectStore(AUDIO_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function cachePhrasebookOffline(entries: PhrasebookEntry[]): Promise<void> {
  try {
    localStorage.setItem(PHRASE_CACHE_KEY, JSON.stringify(entries));
  } catch { /* ignore */ }
  const db = await openOfflineDb();
  if (!db) return;
  await new Promise<void>(resolve => {
    try {
      const tx = db.transaction(PHRASE_STORE, 'readwrite');
      const store = tx.objectStore(PHRASE_STORE);
      store.clear();
      for (const item of entries) store.put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function readOfflinePhrasebook(): Promise<PhrasebookEntry[]> {
  const db = await openOfflineDb();
  if (db) {
    const items = await new Promise<PhrasebookEntry[]>(resolve => {
      try {
        const tx = db.transaction(PHRASE_STORE, 'readonly');
        const req = tx.objectStore(PHRASE_STORE).getAll();
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result as PhrasebookEntry[] : []);
        req.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
    if (items.length > 0) return items;
  }
  try {
    const raw = localStorage.getItem(PHRASE_CACHE_KEY);
    return raw ? JSON.parse(raw) as PhrasebookEntry[] : [];
  } catch {
    return [];
  }
}

export async function enqueuePendingAudio(input: {
  id: string;
  account: string;
  scenarioId: string;
  turnIndex?: number;
  blob: Blob;
}): Promise<boolean> {
  const db = await openOfflineDb();
  if (!db) return false;
  const bytes = await input.blob.arrayBuffer();
  const item: PendingAudioItem = {
    id: input.id,
    account: input.account,
    scenarioId: input.scenarioId,
    ...(input.turnIndex !== undefined ? { turnIndex: input.turnIndex } : {}),
    mimeType: input.blob.type || 'audio/webm',
    bytes,
    createdAt: Date.now(),
  };
  return new Promise(resolve => {
    try {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      tx.objectStore(AUDIO_STORE).put(item);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function listPendingAudio(account?: string): Promise<PendingAudioItem[]> {
  const db = await openOfflineDb();
  if (!db) return [];
  return new Promise(resolve => {
    try {
      const tx = db.transaction(AUDIO_STORE, 'readonly');
      const req = tx.objectStore(AUDIO_STORE).getAll();
      req.onsuccess = () => {
        const all = Array.isArray(req.result) ? req.result as PendingAudioItem[] : [];
        resolve(account ? all.filter(x => x.account === account) : all);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function removePendingAudio(id: string): Promise<void> {
  const db = await openOfflineDb();
  if (!db) return;
  await new Promise<void>(resolve => {
    try {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      tx.objectStore(AUDIO_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
