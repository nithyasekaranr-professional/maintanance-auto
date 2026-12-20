import { describe, expect, it } from 'vitest'
import { mergeUploads } from './merge'
import { seedRows } from '../departments'

const seed = seedRows('electrical')
describe('rows uploaded in this browser are added to the site data', () => {
  it('adds uploaded lines after the site lines', () => {
    const up = [{ ...seed[0], doc: 990000001, year: 2027 }]
    expect(mergeUploads(seed, up)).toHaveLength(seed.length + 1)
  })
  it('drops uploaded lines once the same document is in the site data (published later)', () => {
    expect(mergeUploads(seed, [{ ...seed[5] }])).toHaveLength(seed.length)
  })
})
