// Uploads made in this browser, kept one entry per file so one file can be removed and the others kept.
import type { Row } from '../lib/metrics'
import type { DeptKey } from '../departments'

export interface Batch {
  id: string
  dept: DeptKey
  /** File name as uploaded ("Earlier uploads" for lines saved before files were kept apart) */
  file: string
  /** When it was added (ISO time) */
  added: string
  rows: Row[]
  /** Document number of every line of the file that was skipped because the site already had it */
  skippedDocs: number[]
}

/** Uploads saved before files were kept apart (one list of lines per department) become one entry per department. */
export function fromLegacy(legacy: Partial<Record<DeptKey, Row[]>>): Batch[] {
  return (Object.entries(legacy) as [DeptKey, Row[] | undefined][]).filter(([, rows]) => rows?.length)
    .map(([dept, rows]) => ({ id: `earlier-${dept}`, dept, file: 'Earlier uploads', added: '', rows: rows!, skippedDocs: [] }))
}

/** The uploaded lines of one department, in upload order. */
export const rowsFor = (batches: Batch[], k: DeptKey): Row[] => batches.filter(b => b.dept === k).flatMap(b => b.rows)

/**
 * The list without one file, and the later files of the same department that had lines skipped because the removed
 * file already had them: those lines are not on the site any more until that later file is uploaded again.
 */
export function removeBatch(batches: Batch[], id: string): { left: Batch[]; reupload: { file: string; lines: number }[] } {
  const at = batches.findIndex(b => b.id === id)
  if (at < 0) return { left: batches, reupload: [] }
  const gone = batches[at], docs = new Set(gone.rows.map(r => r.doc))
  const reupload = batches.slice(at + 1).filter(b => b.dept === gone.dept)
    .map(b => ({ file: b.file, lines: b.skippedDocs.filter(d => docs.has(d)).length })).filter(x => x.lines > 0)
  return { left: batches.filter(b => b.id !== id), reupload }
}
