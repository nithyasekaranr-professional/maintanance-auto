import type { Row } from '../lib/metrics'

export interface DeptConfig {
  key: 'electrical' | 'mechanical'
  name: string
  icon: string
  period: string
  months: number[]
  manpowerPurpose: string
  generalMissions: string[]
  repeatExample: string
  repeatServicing: { title: string; source: string }
  /** Machines page: [group name, rule on the machine name]. First match wins; an unmatched machine is its own group. */
  machineGroups: [string, RegExp][]
  /** Show the Purpose-wise tab (uses the Purpose column of the raw data file) */
  purposeTab: boolean
  /** Year of the data and the route the pages live under (e.g. /electrical or /electrical/2025) */
  year: number
  base: string
  /** The data has no posting dates (billing lag is not known) */
  noDates?: boolean
  /** Earlier year of the same department, shown only when the "2025 data" option is on */
  prev?: DeptConfig
  rows: Row[]
}
