// Guard: the automatic site holds no part that is written by hand for one period of data.
import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const files = (d: string): string[] => readdirSync(d).flatMap(f => {
  const p = join(d, f)
  return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(f) && !/\.test\./.test(f) ? [p] : []
})
const src = files(join(__dirname, '..')).map(p => ({ p, text: readFileSync(p, 'utf-8') }))

describe('no frozen (hand-written) parts', () => {
  for (const bad of ['plan.json', 'savingHint', 'livePlan', 'recon.json', 'Savings']) {
    it(`no source file uses ${bad}`, () => {
      expect(src.filter(f => f.text.includes(bad)).map(f => f.p)).toEqual([])
    })
  }
})

describe('no year written in the code (years come from the data)', () => {
  const code = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1')
  it('no 2024-2027 literal outside comments', () => {
    const hits = src.filter(f => /\b202[4-7]\b/.test(code(f.text))).map(f => f.p.replace(/.*[\\/]src[\\/]/, ''))
    expect(hits).toEqual([])
  })
})
