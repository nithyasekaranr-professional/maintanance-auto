import type { DeptBase } from '../types'

/** Electrical settings: only the department's naming rules. Years, months and rows come from the data (departments/index.ts). */
export const electrical: DeptBase = {
  key: 'electrical',
  name: 'Electrical',
  icon: '⚡',
  manpowerPurpose: 'Manpower and labour',
  generalMissions: ['General electrical stock (no machine named)', 'General electrical maintenance (machine not named)'],
  repeatTitle: 'Same equipment serviced again and again',
  machineGroups: [
    ['Furnaces and ovens', /furnace|oven/i],
    ['Power supply (substation, DG, earthing)', /Substation|DG sets|Earthing/],
    ['AC and fans', /Air conditioning|fans/i],
    ['Controls, CCTV and weighing', /Automation|CCTV|Weigh/],
    ['General (no machine named)', /^General /],
    ['Plant-wide contracts and civil', /Plant-wide manpower|Civil works|Canteen/],
  ],
  purposeTab: true, // shown for a year whose file has a Purpose column
}
