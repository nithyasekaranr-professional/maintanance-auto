import { describe, expect, it } from 'vitest'
import { commonMonths, statusLabel } from './compare'

describe('compare any two years', () => {
  it('uses only the months both years have', () => {
    expect(commonMonths([1], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])).toEqual([1])
    expect(commonMonths([1, 2, 3], [2, 3, 4])).toEqual([2, 3])
  })
  it('names the status with the real years', () => {
    expect(statusLabel('new', 2026, 2027)).toBe('New in 2027')
    expect(statusLabel('gone', 2026, 2027)).toBe('Only in 2026')
    expect(statusLabel('both', 2026, 2027)).toBe('In both years')
  })
})
