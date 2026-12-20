// Helpers for comparing a year with the year before it. The years come from the data.

/** Where a thing stands across the two years. */
export type Status = 'both' | 'new' | 'gone'
/** Months both years have, in order (a year that has only January is compared on January). */
export const commonMonths = (a: number[], b: number[]) => a.filter(m => b.includes(m)).sort((x, y) => x - y)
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
