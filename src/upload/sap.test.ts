import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx'
import { parseSap, REQUIRED } from './sap'
import { readSheets } from './readExcel'

const header = [...REQUIRED, 'Machine']
const line = [225785109, new Date(2027, 0, 31), new Date(2027, 0, 29), 1, 2027, 547832, 800, 'M', 15002114, 'LAPP cable', 'LAPP cable', 'SRI MEENAKSHI ELECTRICALS', 'WE', 'Jargal Batching']

describe('reading the SAP sheet', () => {
  it('finds the header below title lines and keeps only lines with a document number', () => {
    const t = [['Cost report'], [], header, line, ['Total', null, null, null, null, 547832]]
    const r = parseSap(t)
    expect(r.missing).toEqual([])
    expect(r.rows).toHaveLength(1)
    expect(r.rows[0]['Vendor Name']).toBe('SRI MEENAKSHI ELECTRICALS')
  })
  it('names every missing required column', () => {
    const r = parseSap([header.filter(h => h !== 'Period' && h !== 'Vendor Name'), line])
    expect(r.missing).toEqual(['Period', 'Vendor Name'])
    expect(r.rows).toEqual([])
  })
  it('says when no sheet has the SAP header', () => {
    expect(parseSap([['a', 'b'], [1, 2]]).found).toBe(false)
  })
  it('reads an .xlsx file in the browser format, dates included', () => {
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, line]), 'Data')
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
    const sheets = readSheets(buf)
    const r = parseSap(sheets[0])
    expect(r.rows).toHaveLength(1)
    expect(r.rows[0]['Posting Date']).toBeInstanceOf(Date)
  })
})
