// Helpers for comparing two or three years. The years come from the data.

/** Where a thing stands across the two years. */
export type Status = 'both' | 'new' | 'gone'
/** The year to compare the viewed year with: the chosen one when it is another year in the data, else the nearest earlier year (nearest later one for the oldest year). */
export function otherYear(years: number[], viewed: number, chosen?: number): number | undefined {
  if (chosen !== undefined && chosen !== viewed && years.includes(chosen)) return chosen
  const earlier = years.filter(y => y < viewed), later = years.filter(y => y > viewed)
  return earlier.length ? Math.max(...earlier) : later.length ? Math.min(...later) : undefined
}
/** The two years, earlier first (earlier = grey, later = coloured on every chart). */
export const orderPair = (a: number, b: number): [number, number] => (a < b ? [a, b] : [b, a])
/** Months both years have, in order (a year that has only January is compared on January). */
export const commonMonths = (a: number[], b: number[]) => a.filter(m => b.includes(m)).sort((x, y) => x - y)
/** Months every list has, in order (three years are compared on the months all three have). */
export const commonMonthsAll = (lists: number[][]) => [...new Set(lists[0] ?? [])].filter(m => lists.every(l => l.includes(m))).sort((x, y) => x - y)
/** The years compared, oldest first: the viewed year, the second year (otherYear) and, when chosen, a third one. */
export function chosenYears(years: number[], viewed: number, withYear?: number, andYear?: number): number[] {
  const other = otherYear(years, viewed, withYear)
  const out = new Set([viewed, ...(other !== undefined ? [other] : [])])
  if (andYear !== undefined && years.includes(andYear)) out.add(andYear)
  return [...out].sort((a, b) => a - b)
}
/** "In both years", "New in 2027", "Only in 2026" for the years being compared. */
export const statusLabel = (s: Status, yearA: number, yearB: number) => (s === 'both' ? 'In both years' : s === 'new' ? `New in ${yearB}` : `Only in ${yearA}`)

const MON = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*'
/**
 * Key that matches the same item across years: lower case, year numbers and month-year ranges removed,
 * so "AC AMC 2026" and "AC AMC" or "Panel AC AMC Aug'26-Jul'27" and "Panel AC AMC" line up (any year 2000-2099).
 */
export const matchKey = (s: string) => s.toLowerCase()
  .replace(new RegExp(`\\b${MON}\\s*'?(20)?\\d\\d\\b`, 'g'), ' ')
  .replace(/\b20\d\d\b|'\d\d\b/g, ' ')
  .replace(/[^a-z0-9]+/g, ' ').trim()
