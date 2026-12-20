import { describe, expect, it } from 'vitest'
import { manpowerCaption } from './claims'

describe('manpower tile caption', () => {
  it('calls manpower the biggest lever only when it is the biggest service purpose', () => {
    expect(manpowerCaption(500, 1000, true)).toMatch(/biggest/)
    expect(manpowerCaption(100, 1000, false)).not.toMatch(/biggest/)
    expect(manpowerCaption(100, 1000, false)).toMatch(/10\.0% of service cost/)
  })
  it('says so when there is no manpower cost', () => {
    expect(manpowerCaption(0, 1000, false)).toMatch(/No manpower/)
  })
})
