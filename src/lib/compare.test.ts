import { describe, expect, it } from 'vitest'
import { commonMonths, commonMonthsAll, chosenYears, statusLabel, otherYear, orderPair } from './compare'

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

describe('choosing the two years to compare', () => {
  const ys = [2025, 2026, 2027]
  it('defaults to the nearest earlier year', () => expect(otherYear(ys, 2027)).toBe(2026))
  it('uses the nearest later year when the viewed year is the oldest', () => expect(otherYear(ys, 2025)).toBe(2026))
  it('takes the chosen year', () => expect(otherYear(ys, 2027, 2025)).toBe(2025))
  it('ignores the viewed year itself and years not in the data', () => {
    expect(otherYear(ys, 2027, 2027)).toBe(2026)
    expect(otherYear(ys, 2027, 2019)).toBe(2026)
  })
  it('has nothing to compare with one year', () => expect(otherYear([2026], 2026)).toBeUndefined())
  it('puts the earlier year first', () => {
    expect(orderPair(2025, 2027)).toEqual([2025, 2027])
    expect(orderPair(2027, 2025)).toEqual([2025, 2027])
  })
})

describe('comparing three years', () => {
  const ys = [2025, 2026, 2027]
  it('adds a third year when one is chosen, oldest first', () => expect(chosenYears(ys, 2027, 2026, 2025)).toEqual([2025, 2026, 2027]))
  it('stays at two years without a third, or when the third repeats one of them or is not in the data', () => {
    expect(chosenYears(ys, 2027, 2026)).toEqual([2026, 2027])
    expect(chosenYears(ys, 2027, 2026, 2026)).toEqual([2026, 2027])
    expect(chosenYears(ys, 2027, 2026, 2027)).toEqual([2026, 2027])
    expect(chosenYears(ys, 2027, 2026, 2019)).toEqual([2026, 2027])
  })
  it('uses the default second year when none is chosen', () => expect(chosenYears(ys, 2025, undefined, 2027)).toEqual([2025, 2026, 2027]))
  it('uses only the months every chosen year has', () => {
    expect(commonMonthsAll([[1, 2, 3, 12], [1, 2, 3, 4, 5], [1]])).toEqual([1])
    expect(commonMonthsAll([[3, 1, 2], [1, 2, 3]])).toEqual([1, 2, 3])
  })
})
