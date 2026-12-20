import { groupBy, sum, type Row } from './metrics'

export interface Repeat { equipment: string; times: number; total: number; avg: number }

/** Same machine serviced on 2+ documents (manpower, AMC, civil and general groups left out), counted from the rows. */
export function repeatServicing(rows: Row[], general: string[]): Repeat[] {
  const svc = rows.filter(r => r.type === 'Service' && r.purpose !== 'Manpower and labour' && !/AMC/.test(r.category) && !general.includes(r.mission) && !/Civil/.test(r.mission))
  return [...groupBy(svc, r => r.mission)].map(([equipment, rs]) => {
    const times = new Set(rs.filter(r => r.isPurchase === 1).map(r => r.doc)).size, total = sum(rs.map(r => r.amount))
    return { equipment, times, total, avg: times ? total / times : 0 }
  }).filter(x => x.times >= 2).sort((a, b) => b.times - a.times || b.total - a.total)
}
