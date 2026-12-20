import type { DeptBase } from '../types'

// Built by scripts/build_mechanical.py from "mech data.xlsx" (raw data sheet, orders 400029 + 400063).
/** Mechanical settings: only the department's naming rules. Years, months and rows come from the data (departments/index.ts). */
export const mechanical: DeptBase = {
  key: 'mechanical',
  name: 'Mechanical',
  icon: '⚙',
  manpowerPurpose: 'Manpower and labour',
  generalMissions: ['General mechanical stock (no machine named)', 'General mechanical maintenance (machine not named)'],
  repeatTitle: 'Same machine serviced again and again',
  machineGroups: [
    ['Cranes and hoists (all)', /crane|monorail|hoist/i],
    ['Elevators, conveyors and screens', /elevator|conveyor|conveying|feeder|scalper|sieving/i],
    ['Vertical machines (VRSG, VTH)', /VRSG|VTH/],
    ['Machine tools (CNC, drilling)', /CNC|drilling/i],
    ['Furnaces', /furnace/i],
    ['Pumps', /pump/i],
    ['Compressed air, blowers and dryers', /compressor|blower|dehumidifier/i],
    ['Water treatment (STP, RO)', /STP|purifier/i],
    ['Trolleys and material handling', /trolley|pallet|articulating/i],
    ['RT station and silo', /^RT (silo|station)$/],
    ['General (no machine named)', /^General /],
    ['Plant-wide contracts and support', /Plant-wide|Shutdown and lifting|WCM|Measuring instruments/],
  ],
  purposeTab: false, // Mechanical purposes are worked out from the description, not a Purpose column
}
