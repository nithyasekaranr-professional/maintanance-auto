import raw from './data.json'
import type { Row } from '../../lib/metrics'
import { monthsIn, periodText, span } from '../../lib/period'
import type { DeptConfig } from '../types'

export const electrical: DeptConfig = {
  key: 'electrical',
  name: 'Electrical',
  icon: '⚡',
  // months and period come from the data, so new months added by scripts/update_data.py show up by themselves
  period: periodText(monthsIn(raw), 2026),
  months: monthsIn(raw),
  manpowerPurpose: 'Manpower and labour',
  generalMissions: ['General electrical stock (no machine named)', 'General electrical maintenance (machine not named)'],
  repeatExample: 'PHILIPS LED Electronic driver',
  repeatServicing: {
    title: 'Same equipment serviced again and again',
    source: 'Source: 2025 vs 2026 workbook (2026 Jan-Oct only) · same equipment, name normalised', // replaced by the data when new months are added
  },
  machineGroups: [
    ['Furnaces and ovens', /furnace|oven/i],
    ['Power supply (substation, DG, earthing)', /Substation|DG sets|Earthing/],
    ['AC and fans', /Air conditioning|fans/i],
    ['Controls, CCTV and weighing', /Automation|CCTV|Weigh/],
    ['General (no machine named)', /^General /],
    ['Plant-wide contracts and civil', /Plant-wide manpower|Civil works|Canteen/],
  ],
  purposeTab: true,
  year: 2026,
  base: '/electrical',
  rows: raw as Row[],
}
