// The SAP cost-line export: same columns as scripts/update_data.py reads, plus the optional 2027 columns.

export const REQUIRED = ['Document Number', 'Posting Date', 'Document Date', 'Period', 'Fiscal Year', 'Val.in rep.cur.', 'Total quantity',
  'Posted unit of meas.', 'Material', 'Material Description', 'Purchase order text', 'Vendor Name', 'Document type']
export const OPTIONAL = ['Posting row', 'Column1', 'Name', 'Machine', 'Purpose', 'Object', 'Exp Nature']
/** Site columns (same list as scripts/site_format.py): filled from drop-down lists; when filled they decide, before any rule. */
export const SITE_COLUMNS = ['Site Machine', 'Site Category', 'Sub Category', 'Item Name', 'Site Purpose', 'Cost Type', 'Nature', 'Equipment ID', 'Man-days', 'Verified Online']

export type SapRow = Record<string, unknown>
const norm = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim()

/** Finds the SAP header in the first 15 rows of a sheet and returns its lines (only lines with a document number). */
export function parseSap(table: unknown[][]): { found: boolean; missing: string[]; rows: SapRow[] } {
  for (let n = 0; n < Math.min(15, table.length); n++) {
    const h = (table[n] ?? []).map(norm)
    if (!h.includes('Document Number') || !h.includes('Val.in rep.cur.')) continue
    const missing = REQUIRED.filter(c => !h.includes(c))
    if (missing.length) return { found: true, missing, rows: [] }
    const rows = table.slice(n + 1)
      .filter(r => r && r.some(v => v !== null && v !== ''))
      .map(r => Object.fromEntries(h.map((k, i) => [k, r[i] ?? null]).filter(([k]) => k)) as SapRow)
      .filter(r => /^\d+$/.test(norm(r['Document Number'])))
    return { found: true, missing: [], rows }
  }
  return { found: false, missing: [], rows: [] }
}
