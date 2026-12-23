import { describe, expect, it } from 'vitest'
import { toRows } from './classify'
import { DEPTS, seedRows } from '../departments'

const seed = seedRows('electrical')
const known = seed.find(r => r.year === 2026 && r.type === 'Spare')!
const sap = (over: Record<string, unknown>) => ({
  'Document Number': 990000001, 'Posting row': 1, 'Posting Date': new Date(2027, 0, 20), 'Document Date': new Date(2027, 0, 15), 'Period': 1, 'Fiscal Year': 2027,
  'Val.in rep.cur.': 1000, 'Total quantity': 2, 'Posted unit of meas.': 'EA', 'Material': 15000001, 'Material Description': 'Zqx unknown widget 77',
  'Purchase order text': 'Zqx unknown widget 77', 'Vendor Name': 'New Vendor', 'Document type': 'WE', ...over })

describe('turning uploaded SAP lines into site rows', () => {
  it('skips lines whose document is already on the site', () => {
    const r = toRows([sap({ 'Document Number': known.doc })], seed, DEPTS.electrical)
    expect(r.added).toHaveLength(0)
    expect(r.skipped).toBe(1)
  })
  it('adds nothing the second time the same file is uploaded', () => {
    const first = toRows([sap({})], seed, DEPTS.electrical)
    expect(first.added).toHaveLength(1)
    expect(toRows([sap({})], [...seed, ...first.added], DEPTS.electrical).added).toHaveLength(0)
  })
  it('takes the year and month from the file', () => {
    const r = toRows([sap({})], seed, DEPTS.electrical).added[0]
    expect(r.year).toBe(2027)
    expect(r.month).toBe(1)
    expect(r.date).toBe('2027-01-20')
    expect(r.lagDays).toBe(5)
  })
  it('uses the site columns when they are filled', () => {
    const r = toRows([sap({ 'Site Machine': 'Jargal furnace and batching', 'Site Category': 'Cables, Lugs and Glands', 'Cost Type': 'Spare', 'Nature': 'One-time', 'Equipment ID': 'PUMP-07', 'Man-days': 3 })], seed, DEPTS.electrical)
    const x = r.added[0]
    expect([x.mission, x.category, x.type, x.nature, x.equipment, x.manDays, x.unclassified]).toEqual(['Jargal furnace and batching', 'Cables, Lugs and Glands', 'Spare', 'One-time', 'PUMP-07', 3, false])
    expect(r.byHow['site columns']).toBe(1)
  })
  it('classifies a description already on the site the same way', () => {
    const x = toRows([sap({ 'Material Description': known.description, 'Purchase order text': known.description })], seed, DEPTS.electrical).added[0]
    expect([x.category, x.mission, x.purpose]).toEqual([known.category, known.mission, known.purpose])
  })
  it('marks a line it cannot classify instead of guessing', () => {
    const x = toRows([sap({})], seed, DEPTS.electrical).added[0]
    expect(x.unclassified).toBe(true)
    expect(x.category).toBe('Not classified')
    expect(DEPTS.electrical.generalMissions).toContain(x.mission)
  })
})

describe('site-format files (old data converted, and 2027)', () => {
  it('keeps item name, sub category, purpose and the online check from the site columns', () => {
    const x = toRows([sap({ 'Site Machine': 'Jargal furnace and batching', 'Site Category': 'Cables, Lugs and Glands', 'Sub Category': 'Power cables', 'Item Name': 'LAPP cable', 'Site Purpose': 'Cables and wiring', 'Verified Online': 'Yes - OEM' })], seed, DEPTS.electrical).added[0]
    expect([x.item, x.subtype, x.purpose, x.verifiedOnline]).toEqual(['LAPP cable', 'Power cables', 'Cables and wiring', 'Yes - OEM'])
  })
  it('a line with no posting date keeps its month and has no billing delay', () => {
    const x = toRows([sap({ 'Posting Date': null, 'Document Date': null, 'Period': 3 })], seed, DEPTS.electrical).added[0]
    expect([x.date, x.docDate, x.lagDays, x.month]).toEqual(['2027-03', '', 0, 3])
  })
})

describe('documents skipped because they are already on the site', () => {
  it('lists them, one entry per skipped line', () => {
    const r = toRows([sap({ 'Document Number': seed[0].doc }), sap({ 'Document Number': seed[0].doc, 'Posting row': 2 })], seed, DEPTS.electrical)
    expect(r.skippedDocs).toEqual([seed[0].doc, seed[0].doc])
  })
})
