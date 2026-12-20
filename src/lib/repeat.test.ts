import { describe, expect, it } from 'vitest'
import { repeatServicing } from './repeat'
import type { Row } from './metrics'

const row = (over: Partial<Row>): Row => ({ year: 2026, date: '', docDate: '', lagDays: 0, month: 1, doc: 1, vendor: 'V', description: 'd', item: 'i', machineInFile: '',
  mission: 'Pump A', purpose: 'Pump repair', purposeInFile: '', quantity: 1, unit: 'EA', amount: 100, type: 'Service', category: 'Other service', subtype: '',
  verifiedOnline: '', realQty: 1, realQtyAmount: 100, isReturn: 0, isPurchase: 1, firstTimeItemInDoc: 1, firstTimeCategoryInDoc: 1, ...over })

describe('repeat servicing counted from the rows', () => {
  it('counts distinct service documents per machine, 2 or more', () => {
    const rows = [row({ doc: 1 }), row({ doc: 2, amount: 300 }), row({ doc: 2, amount: 50 }), row({ doc: 3, mission: 'Fan B' })]
    expect(repeatServicing(rows, [])).toEqual([{ equipment: 'Pump A', times: 2, total: 450, avg: 225 }])
  })
  it('leaves out manpower, AMC, civil and general groups and spares', () => {
    const rows = [1, 2].flatMap(doc => [row({ doc, purpose: 'Manpower and labour', mission: 'M' }), row({ doc, category: 'AMC x', mission: 'A' }),
      row({ doc, mission: 'Civil works' }), row({ doc, mission: 'General stock' }), row({ doc, type: 'Spare', mission: 'S' })])
    expect(repeatServicing(rows, ['General stock'])).toEqual([])
  })
})
