// Keeps the savings / last-year figures in step with the data when new months are added (scripts/update_data.py).
// While the data still covers the months the plan was written for (plan.baseMonths), the plan is used exactly as it is.
import type { Plan } from '../departments/types'
import { sum, type Row } from './metrics'

const total = (rows: Row[]) => Math.round(sum(rows.map(r => r.amount)) * 100) / 100

/** the same months of both years, by category (top 10, billing adjustments left out) */
function cats(typ: string, r25: Row[], r26: Row[], n = 10) {
  const c = new Map<string, [number, number]>()
  for (const x of r25) if (x.type === typ) { const v = c.get(x.category) ?? [0, 0]; v[0] += x.amount; c.set(x.category, v) }
  for (const x of r26) if (x.type === typ) { const v = c.get(x.category) ?? [0, 0]; v[1] += x.amount; c.set(x.category, v) }
  return [...c.entries()].sort((a, b) => Math.max(...b[1]) - Math.max(...a[1])).slice(0, n)
    .filter(([k]) => k !== 'Billing adjustment' && k !== 'Billing Adjustments').map(([name, [y25, y26]]) => ({ name, y25, y26 }))
}

export function livePlan(plan: Plan, rows: Row[], months: number[], prev?: Row[]): Plan {
  const base = plan.baseMonths ?? months
  if (base.length === months.length && base.every((m, i) => m === months[i])) return plan
  // idea amounts grow with their type (service / spare) from the months they were written for to the months in the data now
  const baseOf = (t: string) => plan.baseTotals?.[t] ?? total(rows.filter(r => r.type === t && base.includes(r.month)))
  const grow = (t: string) => { const b = baseOf(t); return b ? total(rows.filter(r => r.type === t)) / b : 1 }
  const g = { Service: grow('Service'), Spare: grow('Spare') } as Record<string, number>
  const r25 = (prev ?? []).filter(r => months.includes(r.month))
  const by = (xs: Row[], f: (r: Row) => boolean) => total(xs.filter(f))
  const svc = (r: Row) => r.type === 'Service', spr = (r: Row) => r.type === 'Spare', one = (r: Row) => r.nature === 'One-time'
  return {
    ...plan,
    ideas: plan.ideas.map(i => ({ ...i, base: i.base * (g[i.type] ?? 1) })),
    oneTime: { ...plan.oneTime, base: by(rows, one) },
    like: prev && plan.like ? { total25: total(r25), total26: total(rows), svc25: by(r25, svc), svc26: by(rows, svc), spr25: by(r25, spr), spr26: by(rows, spr), onetime25: by(r25, one), onetime26: by(rows, one) } : plan.like,
    svcCat: prev ? cats('Service', r25, rows) : plan.svcCat,
    sprCat: prev ? cats('Spare', r25, rows) : plan.sprCat,
    annualise: Math.round((12 / months.length) * 100) / 100,
    baseMonths: months,
    updated: true,
  }
}
