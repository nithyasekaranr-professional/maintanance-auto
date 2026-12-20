import { pct, rs } from './metrics'

/** Caption of the manpower tile: "biggest lever" only when manpower is the largest service purpose in the data. */
export function manpowerCaption(manpower: number, serviceTotal: number, isBiggest: boolean): string {
  if (manpower <= 0) return 'No manpower or labour bills in these months.'
  const share = serviceTotal ? manpower / serviceTotal : 0
  return `Manpower and labour costs ${rs(manpower)} - ${pct(share)} of service cost.${isBiggest ? ' It is the biggest single block of service cost.' : ''}`
}
