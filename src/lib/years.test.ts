import { describe, expect, it, afterEach } from 'vitest'
import { allRows, setRows, view, yearsIn, seedRows } from '../departments'
import type { Row } from './metrics'

const one = (over: Partial<Row>): Row => ({ ...allRows('electrical').find(r => r.year === 2026)!, ...over })

describe('years come from the data', () => {
  afterEach(() => setRows('electrical', seedRows('electrical')))
  it('yearsIn lists each year once, oldest first', () => {
    expect(yearsIn([one({ year: 2026 }), one({ year: 2025 }), one({ year: 2026 })])).toEqual([2025, 2026])
  })
  it('the seeded data holds 2025 and 2026 for both departments', () => {
    expect(yearsIn(allRows('electrical'))).toEqual([2025, 2026])
    expect(yearsIn(allRows('mechanical'))).toEqual([2025, 2026])
  })
  it('the default view is the newest year, with the year before as prev', () => {
    const v = view('electrical')
    expect(v.year).toBe(2026)
    expect(v.base).toBe('/electrical')
    expect(v.prev?.year).toBe(2025)
    expect(v.rows.every(r => r.year === 2026)).toBe(true)
  })
  it('an older year lives under /<dept>/year/<y> and has no prev when it is the oldest', () => {
    const v = view('electrical', 2025)
    expect(v.base).toBe('/electrical/year/2025')
    expect(v.prev).toBeUndefined()
    expect(v.months.length).toBe(12)
    expect(v.period).toBe('Jan - Dec 2025')
  })
  it('a 2027 line makes 2027 the newest year, with 2026 as prev', () => {
    setRows('electrical', [...seedRows('electrical'), one({ year: 2027, month: 1, date: '2027-01-05', doc: 9 })])
    const v = view('electrical')
    expect(v.year).toBe(2027)
    expect(v.months).toEqual([1])
    expect(v.period).toBe('Jan 2027')
    expect(v.prev?.year).toBe(2026)
  })
  it('purposes and billing dates follow the year\'s own data', () => {
    expect(view('electrical', 2026).purposeTab).toBe(true)
    expect(view('electrical', 2025).purposeTab).toBe(false)
    expect(view('mechanical', 2026).purposeTab).toBe(false)
    expect(view('electrical', 2025).noDates).toBe(true)
    expect(view('electrical', 2026).noDates).toBe(false)
  })
})
