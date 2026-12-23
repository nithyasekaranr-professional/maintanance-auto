// Rows uploaded in this browser, kept in IndexedDB (they stay on this computer and are never sent anywhere).
import type { Row } from '../lib/metrics'
import type { DeptKey } from '../departments'
import { fromLegacy, rowsFor, type Batch } from './batches'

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

const LEGACY: DeptKey[] = ['electrical', 'mechanical']   // keys of the uploads saved before files were kept apart

/** Every upload in this browser, one entry per file, oldest first ([] when none, or when the browser keeps no data). */
export async function loadBatches(): Promise<Batch[]> {
  try {
    const saved = (await run<Batch[] | undefined>('readonly', s => s.get('batches'))) ?? []
    const old = Object.fromEntries(await Promise.all(LEGACY.map(async k => [k, await run<Row[] | undefined>('readonly', s => s.get(k))] as const)))
    const earlier = fromLegacy(old)
    if (!earlier.length) return saved
    const all = [...earlier, ...saved]          // moved over once, then the old keys are removed
    await saveBatches(all)
    await Promise.all(LEGACY.map(k => run('readwrite', s => s.delete(k))))
    return all
  } catch { return [] }
}
export const saveBatches = (b: Batch[]) => run('readwrite', s => s.put(b, 'batches'))
/** Uploaded rows of one department. */
export const loadUploads = async (k: DeptKey) => rowsFor(await loadBatches(), k)
export const clearUploads = () => run('readwrite', s => s.clear())
