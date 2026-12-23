import { describe, expect, it } from 'vitest'
import { fromLegacy, removeBatch, rowsFor, type Batch } from './batches'
import { seedRows } from '../departments'

const seed = seedRows('electrical'), mseed = seedRows('mechanical')
const row = (doc: number, year = 2027) => ({ ...seed[0], doc, year })
const batch = (id: string, rows: ReturnType<typeof row>[], skippedDocs: number[] = [], dept: Batch['dept'] = 'electrical'): Batch =>
  ({ id, dept, file: `${id}.xlsx`, added: '2026-12-23T10:00:00.000Z', rows, skippedDocs })

describe('uploads kept one entry per file', () => {
  it('turns uploads saved before this change into one "Earlier uploads" entry per department', () => {
    const b = fromLegacy({ electrical: [row(1), row(2)], mechanical: [] })
    expect(b).toHaveLength(1)
    expect(b[0]).toMatchObject({ dept: 'electrical', file: 'Earlier uploads', skippedDocs: [] })
    expect(b[0].rows).toHaveLength(2)
  })
  it('gives the rows of one department, in upload order', () => {
    const list = [batch('a', [row(1)]), batch('m', [{ ...mseed[0], doc: 5 }], [], 'mechanical'), batch('b', [row(2), row(3)])]
    expect(rowsFor(list, 'electrical').map(r => r.doc)).toEqual([1, 2, 3])
  })
  it('removes only the chosen file', () => {
    const { left } = removeBatch([batch('a', [row(1)]), batch('b', [row(2)])], 'a')
    expect(left.map(b => b.id)).toEqual(['b'])
  })
  it('names a later file whose lines were skipped because the removed file already had them', () => {
    const list = [batch('a', [row(1), row(2)]), batch('b', [row(3)], [2, 2, 1]), batch('c', [row(4)], [99])]
    expect(removeBatch(list, 'a').reupload).toEqual([{ file: 'b.xlsx', lines: 3 }])
    expect(removeBatch(list, 'c').reupload).toEqual([])
  })
})
