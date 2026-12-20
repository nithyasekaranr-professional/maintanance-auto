import type { Row } from '../lib/metrics'

export interface DeptConfig {
  key: 'electrical' | 'mechanical'
  name: string
  icon: string
  period: string
  months: number[]
  manpowerPurpose: string
  generalMissions: string[]
  repeatServicing: { title: string; source: string }
  /** Machines page: [group name, rule on the machine name]. First match wins; an unmatched machine is its own group. */
  machineGroups: [string, RegExp][]
  /** Show the Purpose-wise tab (uses the Purpose column of the raw data file; only for a year that has it) */
  purposeTab: boolean
  /** Year of the data and the route the pages live under (/electrical for the newest year, /electrical/year/2025 for others) */
  year: number
  base: string
  /** The data has no posting dates (billing lag is not known) */
  noDates?: boolean
  /** Every year in the data, oldest first */
  years: number[]
  /** The nearest earlier year in the data (for Compare) */
  prev?: DeptConfig
  rows: Row[]
}

/** What a department sets by hand: its naming rules. Everything else comes from the rows. */
export type DeptBase = Omit<DeptConfig, 'period' | 'months' | 'year' | 'years' | 'base' | 'noDates' | 'prev' | 'rows' | 'repeatServicing'> & { repeatTitle: string }
