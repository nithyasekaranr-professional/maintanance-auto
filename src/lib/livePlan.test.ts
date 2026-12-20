import { describe, expect, it } from 'vitest'
import { livePlan } from './livePlan'
import { monthsIn, periodText, span } from './period'
import { sum, type Row } from './metrics'
import { DEPTS, electrical2025, mechanical2025 } from '../departments'
import elecRaw from '../departments/electrical/data.json'
import elecPlan from '../departments/electrical/plan.json'
import type { Plan } from '../departments/types'

const tot = (rs: Row[]) => sum(rs.map(r => r.amount))
const { electrical, mechanical } = DEPTS

describe('months and labels come from the data', () => {
  it('Jan-Oct today', () => {
    expect(electrical.months).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    expect(mechanical.months).toEqual(monthsIn(mechanical.rows))
    expect(electrical.period).toBe('Jan - Oct 2026')
    expect(span([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])).toBe('Jan-Dec')
    expect(periodText([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], 2026)).toBe('Jan - Nov 2026')
  })
  it('the plan is used exactly as written while the months are the same', () => {
    expect(electrical.plan.updated).toBeUndefined()
    expect(mechanical.plan.updated).toBeUndefined()
  })
})

describe('when the months change, the plan follows the data', () => {
  // pretend the data had only Jan-Sep: the same code path as new months arriving
  const rows = (elecRaw as Row[]).filter(r => r.month <= 9)
  const months = monthsIn(rows)
  const p = livePlan(elecPlan as unknown as Plan, rows, months, electrical2025.rows)
  it('recomputes the same-months comparison', () => {
    expect(p.updated).toBe(true)
    expect(p.like!.total26).toBeCloseTo(tot(rows), 1)
    expect(p.like!.total25).toBeCloseTo(tot(electrical2025.rows.filter(r => r.month <= 9)), 1)
    expect(p.annualise).toBeCloseTo(12 / 9, 2)
    expect(p.oneTime.base).toBeCloseTo(tot(rows.filter(r => r.nature === 'One-time')), 1)
  })
  it('scales idea amounts with their type', () => {
    const svc = tot(rows.filter(r => r.type === 'Service')) / tot((elecRaw as Row[]).filter(r => r.type === 'Service'))
    const i = (elecPlan as unknown as Plan).ideas.findIndex(x => x.type === 'Service')
    expect(p.ideas[i].base).toBeCloseTo((elecPlan as unknown as Plan).ideas[i].base * svc, 1)
  })
  it('mechanical too', () => {
    const r = mechanical.rows.filter(x => x.month <= 9)
    const q = livePlan(mechanical.plan, r, monthsIn(r), mechanical2025.rows)
    expect(q.svcCat.length).toBeGreaterThan(0)
    expect(q.like!.svc26).toBeCloseTo(tot(r.filter(x => x.type === 'Service')), 1)
  })
})
