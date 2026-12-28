import type { BoardElement, Layer, PaperTheme } from '../store/useBoardStore';

export interface SavedBoard {
  id?: string;
  title?: string;
  updatedAt?: number;
  thumbnail?: string;
  layers: Layer[];
  elements: BoardElement[];
  paper: PaperTheme;
  camera?: { x: number; y: number; zoom: number };
}

const DB_NAME = 'whiteboard-db';
const STORE_NAME = 'state';
const RECORD_KEY = 'current';
const GALLERY_KEY = 'gallery-boards';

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
    const raw = JSON.stringify(data);
    if (raw.length < 2_000_000) localStorage.setItem('whiteboard-v3', raw);
  } catch {}
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(data, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try { localStorage.setItem('whiteboard-v3', JSON.stringify(data)); } catch {}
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

export async function listGalleryBoards(): Promise<SavedBoard[]> {
  try {
    const db = await openDB();
    const res = await new Promise<SavedBoard[] | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(GALLERY_KEY);
      req.onsuccess = () => resolve(req.result as SavedBoard[] | undefined);
      req.onerror = () => reject(req.error);
    });
    return Array.isArray(res) ? res : [];
  } catch { return []; }
}

export async function upsertGalleryBoard(board: SavedBoard): Promise<SavedBoard[]> {
  const list = await listGalleryBoards();
  const id = board.id || crypto.randomUUID();
  const entry: SavedBoard = { ...board, id, title: board.title || 'Untitled Canvas', updatedAt: Date.now() };
  const idx = list.findIndex((b) => b.id === id);
  if (idx >= 0) list[idx] = entry;
  else list.unshift(entry);
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(list, GALLERY_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
  return list;
}

export async function deleteGalleryBoard(id: string): Promise<SavedBoard[]> {
  const list = (await listGalleryBoards()).filter((b) => b.id !== id);
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(list, GALLERY_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
  return list;
}

export async function saveTimelineToDB(boardId: string, payload: unknown): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(payload, `timeline-${boardId}`);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {}
}

export async function loadTimelineFromDB<T>(boardId: string): Promise<T | null> {
  try {
    const db = await openDB();
    const res = await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(`timeline-${boardId}`);
      req.onsuccess = () => resolve(req.result as T | undefined);
      req.onerror = () => reject(req.error);
    });
    return res ?? null;
  } catch { return null; }
}
