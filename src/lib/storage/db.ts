/** Tiny promise wrapper around IndexedDB — all data stays in this browser. */

const DB_NAME = 'qreate';
const DB_VERSION = 1;
export const STORES = ['projects', 'folders', 'logos', 'templates', 'scans', 'kv'] as const;
export type StoreName = (typeof STORES)[number];

let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('This browser does not support local storage (IndexedDB).'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { dbPromise = null; reject(req.error ?? new Error('Could not open local database.')); };
    req.onblocked = () => reject(new Error('Local database is blocked by another tab. Close other Qreate tabs and retry.'));
  });
  return dbPromise;
}

function tx<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  return open().then((db) => new Promise<T>((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    const req = fn(s);
    let result: T;
    if (req) req.onsuccess = () => { result = req.result; };
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error ?? new Error('Storage error'));
    t.onabort = () => reject(t.error ?? new Error('Storage aborted (storage may be full).'));
  }));
}

export const db = {
  getAll<T>(store: StoreName): Promise<T[]> {
    return tx<T[]>(store, 'readonly', (s) => s.getAll() as IDBRequest<T[]>);
  },
  get<T>(store: StoreName, id: string): Promise<T | undefined> {
    return tx<T | undefined>(store, 'readonly', (s) => s.get(id) as IDBRequest<T | undefined>);
  },
  put<T extends { id: string }>(store: StoreName, value: T): Promise<void> {
    return tx<IDBValidKey>(store, 'readwrite', (s) => s.put(value)).then(() => undefined);
  },
  putMany<T extends { id: string }>(store: StoreName, values: T[]): Promise<void> {
    return tx<void>(store, 'readwrite', (s) => { for (const v of values) s.put(v); });
  },
  delete(store: StoreName, id: string): Promise<void> {
    return tx<undefined>(store, 'readwrite', (s) => s.delete(id)).then(() => undefined);
  },
  deleteMany(store: StoreName, ids: string[]): Promise<void> {
    return tx<void>(store, 'readwrite', (s) => { for (const id of ids) s.delete(id); });
  },
  clear(store: StoreName): Promise<void> {
    return tx<undefined>(store, 'readwrite', (s) => s.clear()).then(() => undefined);
  },
  async clearAll(): Promise<void> {
    for (const s of STORES) await db.clear(s);
  },
};

export function uid(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
