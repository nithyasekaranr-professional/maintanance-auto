import raw from './data.json'
import type { Row } from '../../lib/metrics'
import { monthsIn, periodText, span } from '../../lib/period'
import type { DeptConfig } from '../types'

// Built by scripts/build_mechanical.py from "mech data.xlsx" (raw data sheet, orders 400029 + 400063).
export const mechanical: DeptConfig = {
  key: 'mechanical',
  name: 'Mechanical',
  icon: '⚙',
  // months and period come from the data, so new months added by scripts/update_data.py show up by themselves
  period: periodText(monthsIn(raw), 2026),
  months: monthsIn(raw),
  manpowerPurpose: 'Manpower and labour',
  generalMissions: ['General mechanical stock (no machine named)', 'General mechanical maintenance (machine not named)'],
  repeatExample: 'Bearing 32010 JR',
  repeatServicing: {
    title: 'Same machine serviced again and again',
    source: `From the data: distinct service documents per machine, ${span(monthsIn(raw))} 2026 (manpower, rental, painting, WCM, civil and AMC left out)`,
  },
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
  purposeTab: false,
  year: 2026,
  base: '/mechanical',
  rows: raw as Row[],
}
