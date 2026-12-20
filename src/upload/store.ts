// Rows uploaded in this browser, kept in IndexedDB (they stay on this computer and are never sent anywhere).
import type { Row } from '../lib/metrics'
import type { DeptKey } from '../departments'

const DB = 'mci-auto', STORE = 'uploads'
function open(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => ok(req.result)
    req.onerror = () => fail(req.error)
  })
}
function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(db => new Promise<T>((ok, fail) => {
    const req = f(db.transaction(STORE, mode).objectStore(STORE))
    req.onsuccess = () => ok(req.result)
    req.onerror = () => fail(req.error)
  }))
}

/** Uploaded rows of one department ([] when none, or when the browser keeps no data). */
export const loadUploads = (k: DeptKey) => run<Row[] | undefined>('readonly', s => s.get(k)).then(r => r ?? []).catch(() => [] as Row[])
export const saveUploads = (k: DeptKey, rows: Row[]) => run('readwrite', s => s.put(rows, k))
export const clearUploads = () => run('readwrite', s => s.clear())
