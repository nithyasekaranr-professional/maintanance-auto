// Turns uploaded lines (site format or plain SAP export) into site rows, the same way scripts/build_data.py does, without
// the name rules (those run when the file is published): site columns -> same description -> nearly the same -> "Not classified".
import type { Row } from '../lib/metrics'
import type { DeptBase } from '../departments'
import type { SapRow } from './sap'

const norm = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim()
const key = (v: unknown) => String(v ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const tok = (v: unknown) => new Set(key(v).split(' ').filter(w => w.length > 1))
const num = (v: unknown) => { const n = Number(String(v ?? '').replace(/,/g, '')); return Number.isFinite(n) ? n : 0 }
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Excel date, serial number or dd.mm.yyyy / dd-mm-yyyy / dd/mm/yyyy / yyyy-mm-dd text -> yyyy-mm-dd ('' when empty). */
export function dateOf(v: unknown): string {
  if (v === null || v === undefined || v === '') return ''
  if (v instanceof Date) return iso(v)
  if (typeof v === 'number') return iso(new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5 + new Date().getTimezoneOffset() * 6e4))
  const s = String(v).trim()
  let m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(s)
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s)
  if (m) return `${m[1]}-${m[2]}-${m[3]}`
  throw new Error(`cannot read the date "${s}"`)
}
const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)

export interface Converted { added: Row[]; skipped: number; byHow: Record<string, number>; /** document of each line skipped because the site has it */ skippedDocs: number[] }

export function toRows(lines: SapRow[], existing: Row[], dept: DeptBase): Converted {
  const haveDocs = new Set(existing.map(x => x.doc))
  const byDesc = new Map<string, Row>()
  for (const x of existing) if (!x.unclassified && !byDesc.has(`${x.type}|${key(x.description)}`)) byDesc.set(`${x.type}|${key(x.description)}`, x)
  const ref = existing.filter(x => !x.unclassified).map(x => ({ t: new Set([...tok(x.description), ...tok(x.item)]), x }))
  // vendor spelling already on the site, and the file's Machine column when it always led to one machine
  const spell = new Map(existing.map(x => [key(x.vendor), x.vendor]))
  const caps = existing.filter(x => x.vendor === x.vendor.toUpperCase()).length > 0.8 * existing.length
  const vendorOf = (v: unknown) => spell.get(key(v)) ?? (caps ? norm(v).toUpperCase() : norm(v))
  const col = new Map<string, Map<string, number>>()
  for (const x of existing) if (x.machineInFile) { const m = col.get(key(x.machineInFile)) ?? new Map(); m.set(x.mission, (m.get(x.mission) ?? 0) + 1); col.set(key(x.machineInFile), m) }
  const colMap = (k: string) => { const m = col.get(k); if (!m) return undefined; const all = [...m.values()].reduce((a, b) => a + b, 0); const [best, n] = [...m].sort((a, b) => b[1] - a[1])[0]; return n >= 0.8 * all && all >= 2 ? best : undefined }
  const purposeOfCat = (cat: string) => { const c = new Map<string, number>(); for (const x of existing) if (x.category === cat) c.set(x.purpose, (c.get(x.purpose) ?? 0) + 1); return [...c].sort((a, b) => b[1] - a[1])[0]?.[0] ?? cat }

  const seen = new Set<string>(), byHow: Record<string, number> = {}
  let skipped = 0
  const skippedDocs: number[] = []
  const added: Row[] = []
  for (const r of lines) {
    const doc = num(r['Document Number']), amt = Math.round(num(r['Val.in rep.cur.']) * 100) / 100
    const id = [doc, norm(r['Posting row']), amt, norm(r['Material Description']), norm(r['Purchase order text'])].join('|')
    if (seen.has(id)) continue          // the same line twice in the upload
    seen.add(id)
    if (haveDocs.has(doc)) { skipped++; skippedDocs.push(doc); continue }
    const qty = num(r['Total quantity'])
    const given = norm(r['Cost Type'])
    const spare = given ? /^spare/i.test(given) : !!norm(r['Material'])
    const type: Row['type'] = spare ? 'Spare' : 'Service'
    const raw = (v: unknown) => String(v ?? '').trim()
    let desc = raw(r['Purchase order text']) || raw(r['Material Description']) || raw(r['Column1']) || raw(r['Name'])
    if (spare && raw(r['Material Description'])) desc = raw(r['Material Description'])
    const adjust = ['RB', 'SD'].includes(norm(r['Document type']))
    const siteMachine = norm(r['Site Machine']), siteCat = norm(r['Site Category'])
    const mcol = norm(r['Machine'])
    let got = { item: desc, category: 'Not classified', subtype: '', purpose: 'Not classified' }, mission = '', how = 'not classified', unclassified = true
    const same = byDesc.get(`${type}|${key(desc)}`)
    if (same) { got = { item: same.item, category: same.category, subtype: same.subtype, purpose: same.purpose }; mission = same.mission; how = 'same description'; unclassified = false }
    else {
      const t = tok(desc)
      let best = 0, near: Row | undefined
      if (t.size) for (const { t: a, x } of ref) if (x.type === type) { const inter = [...t].filter(w => a.has(w)).length, sim = inter / new Set([...t, ...a]).size; if (sim > best) { best = sim; near = x } }
      if (near && best >= 0.75) { got = { item: desc, category: near.category, subtype: near.subtype, purpose: near.purpose }; mission = colMap(key(mcol)) ?? near.mission; how = 'similar description'; unclassified = false }
    }
    if (siteCat) { got = { ...got, category: siteCat, subtype: norm(r['Sub Category']), purpose: norm(r['Site Purpose']) || purposeOfCat(siteCat) }; unclassified = false }
    if (norm(r['Item Name'])) got.item = String(r['Item Name']).trim()
    if (siteMachine) mission = siteMachine
    if (siteCat || siteMachine) { how = 'site columns'; unclassified = !siteCat && unclassified }
    if (!mission) mission = colMap(key(mcol)) ?? dept.generalMissions[spare ? 0 : 1]
    if (adjust && qty === 0) { got.category = spare ? 'Billing Adjustments' : 'Billing adjustment'; got.purpose = 'Billing correction'; unclassified = false }
    const month = num(r['Period']), year = num(r['Fiscal Year'])
    const pdate = dateOf(r['Posting Date']), ddate = dateOf(r['Document Date']) || pdate
    const nat = norm(r['Nature']) || norm(r['Exp Nature'])
    const realQty = qty > 0 && amt > 0 && Math.abs(qty - amt) > 1e-6 && !adjust ? qty : 0
    const md = norm(r['Man-days'])
    added.push({
      year: year || Number(pdate.slice(0, 4)), date: pdate || `${year}-${String(month).padStart(2, '0')}`, docDate: ddate, lagDays: pdate && ddate ? days(ddate, pdate) : 0, month: month || Number(pdate.slice(5, 7)),
      doc, vendor: norm(r['Vendor Name']) ? vendorOf(r['Vendor Name']) : 'Accounting adjustment (no vendor)', description: desc, item: got.item,
      machineInFile: mcol || norm(r['Name']), mission, purpose: got.purpose, purposeInFile: norm(r['Purpose']), quantity: qty, unit: norm(r['Posted unit of meas.']),
      amount: amt, type, category: got.category, subtype: got.subtype, verifiedOnline: norm(r['Verified Online']), realQty, realQtyAmount: realQty ? amt : 0,
      isReturn: amt < 0 ? 1 : 0, isPurchase: amt > 0 && !adjust ? 1 : 0, firstTimeItemInDoc: 0, firstTimeCategoryInDoc: 0,
      nature: /one.?time/i.test(nat) || [400063, 400064].includes(num(r['Object'])) ? 'One-time' : 'Regular',
      ...(norm(r['Equipment ID']) ? { equipment: norm(r['Equipment ID']) } : {}), ...(md ? { manDays: num(md) } : {}), unclassified,
    })
    byHow[how] = (byHow[how] ?? 0) + 1
  }
  // first line of an item / category in a document counts as one purchase (same rule as the build scripts)
  const si = new Set(existing.filter(x => x.firstTimeItemInDoc).map(x => `${x.doc}|${x.item}`)), sc = new Set(existing.filter(x => x.firstTimeCategoryInDoc).map(x => `${x.doc}|${x.category}`))
  for (const o of added) {
    if (o.isPurchase && !si.has(`${o.doc}|${o.item}`)) { o.firstTimeItemInDoc = 1; si.add(`${o.doc}|${o.item}`) }
    if (o.isPurchase && !sc.has(`${o.doc}|${o.category}`)) { o.firstTimeCategoryInDoc = 1; sc.add(`${o.doc}|${o.category}`) }
  }
  return { added, skipped, byHow, skippedDocs }
}
