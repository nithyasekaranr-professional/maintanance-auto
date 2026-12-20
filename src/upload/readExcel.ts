// Reads an .xlsx in the browser (nothing is sent anywhere). Each sheet becomes a table of raw cell values; dates stay Date.
import * as XLSX from 'xlsx'

export function readSheets(buf: ArrayBuffer): unknown[][][] {
  const wb = XLSX.read(buf, { type: 'array', cellDates: true })
  return wb.SheetNames.map(n => XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[n], { header: 1, raw: true, defval: null }))
}
