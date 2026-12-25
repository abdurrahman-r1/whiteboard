import type { BoardElement, Layer, PaperTheme } from '../store/useBoardStore';

export interface SavedBoard {
  layers: Layer[];
  elements: BoardElement[];
  paper: PaperTheme;
  camera?: { x: number; y: number; zoom: number };
}

const DB_NAME = 'whiteboard-db';
const STORE_NAME = 'state';
const RECORD_KEY = 'current';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveBoardToDB(data: SavedBoard): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(data, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      localStorage.setItem('whiteboard-v3', JSON.stringify(data));
    } catch {}
  }
}

export async function loadBoardFromDB(): Promise<SavedBoard | null> {
  try {
    const db = await openDB();
    const res = await new Promise<SavedBoard | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      req.onsuccess = () => resolve(req.result as SavedBoard | undefined);
      req.onerror = () => reject(req.error);
    });
    if (res && Array.isArray(res.layers)) return res;
  } catch {}
  try {
    const legacy = JSON.parse(localStorage.getItem('whiteboard-v3') || 'null');
    if (legacy && Array.isArray(legacy.layers)) return legacy;
  } catch {}
  return null;
}
