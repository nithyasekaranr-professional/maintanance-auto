// Months and period labels worked out from the data, so a new month (Nov, Dec ...) shows up by itself.
import { MONTHS, type Row } from './metrics'

/** months that have at least one line, in order */
export const monthsIn = (rows: { month: number }[]) => [...new Set(rows.map(r => r.month))].sort((a, b) => a - b)
/** "Jan-Oct" (or "Jan" for one month) */
export const span = (months: number[]) => (!months.length ? '' : months.length === 1 ? MONTHS[months[0] - 1] : `${MONTHS[months[0] - 1]}-${MONTHS[months[months.length - 1] - 1]}`)
/** "Jan - Oct 2026" */
export const periodText = (months: number[], year: number) => `${span(months).replace('-', ' - ')} ${year}`
export type { Row }
