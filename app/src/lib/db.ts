/** Tiny IndexedDB store for captured constellation photos. */
export interface Capture {
  id: string;
  constId: string;
  takenAt: number; // epoch ms
  lat: number;
  lon: number;
  altitude: number; // altitude of the constellation when captured
  mode: 'ar' | 'manual'; // ar = aimed with phone sensors, manual = dragged on screen
  source: 'camera' | 'simulasi';
  photo: Blob;
}

const DB = 'constelladex';
const STORE = 'captures';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const saveCapture = (c: Capture) => tx('readwrite', (s) => s.put(c));
export const deleteCapture = (id: string) => tx('readwrite', (s) => s.delete(id));
export const listCaptures = async () =>
  (await tx<Capture[]>('readonly', (s) => s.getAll())).sort((a, b) => b.takenAt - a.takenAt);
