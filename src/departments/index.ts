import { electrical } from './electrical'
import { mechanical } from './mechanical'
import elecData from '../data/electrical.json'
import mechData from '../data/mechanical.json'
import type { Row } from '../lib/metrics'
import { monthsIn, periodText, span } from '../lib/period'
import type { DeptBase, DeptConfig } from './types'

export type { DeptConfig, DeptBase } from './types'
/** Department settings (naming rules only). The rows, years and months are worked out from the data. */
export const DEPTS: Record<'electrical' | 'mechanical', DeptBase> = { electrical, mechanical }
export type DeptKey = keyof typeof DEPTS

// The rows shipped with the site (every year), and the rows in use: the shipped ones plus any uploaded in this browser.
const SEED: Record<DeptKey, Row[]> = { electrical: elecData as Row[], mechanical: mechData as Row[] }
const ROWS: Record<DeptKey, Row[]> = { ...SEED }
export const seedRows = (k: DeptKey) => SEED[k]
export const allRows = (k: DeptKey) => ROWS[k]
/** Replace a department's rows (the upload page adds browser-stored rows here before the pages render). */
export function setRows(k: DeptKey, rows: Row[]) { ROWS[k] = rows }

/** Each year in the rows once, oldest first. */
export const yearsIn = (rows: { year: number }[]) => [...new Set(rows.map(r => r.year))].sort((a, b) => a - b)

/** A department as seen for one year (the newest year when none, or an unknown one, is given). */
export function view(k: DeptKey, year?: number): DeptConfig {
  const b = DEPTS[k], all = ROWS[k], years = yearsIn(all), newest = years[years.length - 1]
  const y = year !== undefined && years.includes(year) ? year : newest
  const rows = all.filter(r => r.year === y), months = monthsIn(rows)
  const earlier = years.filter(v => v < y)
  const { repeatTitle, ...rules } = b
  return {
    ...rules,
    purposeTab: b.purposeTab && rows.some(r => r.purposeInFile),
    noDates: !rows.some(r => /^\d{4}-\d{2}-\d{2}$/.test(r.date)),
    year: y, years, rows, months, period: periodText(months, y),
    base: y === newest ? `/${k}` : `/${k}/year/${y}`,
    repeatServicing: { title: repeatTitle, source: `From the data: distinct service documents per machine, ${span(months)} ${y} (manpower, AMC, civil and general groups left out)` },
    prev: earlier.length ? view(k, earlier[earlier.length - 1]) : undefined,
  }
}

/**
 * The department being viewed. It is a live ES-module binding: pages import `dept`
 * and always see the current one. DeptRoute calls setDept() before any page renders,
 * and the whole page tree is remounted (keyed by department and year) when it changes.
 */
export let dept: DeptConfig = view('electrical')
export function setDept(k: DeptKey, year?: number) { dept = view(k, year) }

/** The machine group a machine belongs to (e.g. every crane goes to the cranes group). */
export const machineGroup = (mission: string) => dept.machineGroups.find(([, re]) => re.test(mission))?.[0] ?? mission
/** Groups that are not one machine (general stock, plant-wide contracts). */
export const isGeneralGroup = (name: string) => /^General |^Plant-wide /.test(name)
