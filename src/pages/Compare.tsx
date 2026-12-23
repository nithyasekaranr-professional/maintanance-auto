import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useApp, type Pal } from '../theme'
import { axisStyle, Card, Chart, fmtTip } from '../components/Chart'
import { Badge, Drawer, Stat, Tabs, Tip } from '../components/ui'
import { aggregate, groupBy, MONTHS, pct, rs, rsFull, sum, type CountMode, type Row } from '../lib/metrics'
import { dept, view } from '../departments'
import { chosenYears, commonMonthsAll, matchKey, otherYear, statusLabel, type Status as CmpStatus } from '../lib/compare'
import { explainChange } from '../lib/compareExplain'
import { Grid, Table } from './Drawers'

type Dim = 'Categories' | 'Machines' | 'Vendors' | 'Items' | 'Purposes'
type TypeF = 'All' | 'Service' | 'Spare'
/**
 * The years compared, set by Compare before its parts render. A and B are the newest two (B coloured, A grey; "Change" = B vs A).
 * Z is the oldest year when three are compared (lightest grey), 0 when two are.
 */
let PAIR: [number, number] = [0, 0], ZY = 0
const YA = () => String(PAIR[0]), YB = () => String(PAIR[1]), YZ = () => String(ZY)
const VS = () => `${ZY ? `${YZ()} vs ` : ''}${YA()} vs ${YB()}`
const ALL = () => (ZY ? 'all three years' : 'both years')
const greys = (c: Pal) => (c.mode === 'dark' ? ['#6b7a99', '#3f4a63'] : ['#a9b3c6', '#d5dbe6'])   // [year A, year Z]
const sorts = () => ['Biggest change', `By ${YB()} cost`, `By ${YA()} cost`, 'By purchases']
const statuses = () => ['All', ...(['both', 'new', 'gone'] as CmpStatus[]).map(s => statusLabel(s, +YA(), +YB()))]

/** One thing (category, machine, vendor, item, purpose) seen across the years (z = the oldest year when three are compared). */
interface Cmp { key: string; name: string; a: number; b: number; z: number; buysA: number; buysB: number; buysZ: number; rowsA: Row[]; rowsB: Row[]; rowsZ: Row[]; status: CmpStatus }

const tot = (rs_: Row[]) => sum(rs_.map(r => r.amount))
const change = (a: number, b: number) => (Math.abs(a) > 0.5 ? (b - a) / Math.abs(a) : null)

/** How rows are grouped for each view; `label` is what is shown. */
const DIMS: Record<Dim, { key: (r: Row, all: boolean) => string; mode: CountMode; word: string }> = {
  Categories: { key: (r, all) => (all ? `${r.type} · ${r.category}` : r.category), mode: 'category', word: 'category' },
  Machines: { key: r => r.mission, mode: 'docs', word: 'machine' },
  Vendors: { key: r => r.vendor.trim().toUpperCase(), mode: 'docs', word: 'vendor' },
  Items: { key: r => `${r.type}|${matchKey(r.item)}`, mode: 'item', word: 'item' },
  Purposes: { key: r => r.purpose, mode: 'docs', word: 'purpose' },
}

/** Things bought in year A or B (the change pair); the oldest year's value is added alongside. */
function compareBy(rA: Row[], rB: Row[], dim: Dim, all: boolean, rZ: Row[] = []): Cmp[] {
  const d = DIMS[dim]
  const gA = groupBy(rA, r => d.key(r, all)), gB = groupBy(rB, r => d.key(r, all)), gZ = groupBy(rZ, r => d.key(r, all))
  return [...new Set([...gA.keys(), ...gB.keys()])].map(key => {
    const rowsA = gA.get(key) ?? [], rowsB = gB.get(key) ?? [], rowsZ = gZ.get(key) ?? []
    const name = dim === 'Items' ? (rowsB[0] ?? rowsA[0]).item : dim === 'Vendors' ? (rowsB[0] ?? rowsA[0]).vendor : key
    const status = rowsA.length && rowsB.length ? 'both' : rowsB.length ? 'new' : 'gone'
    return { key, name, a: tot(rowsA), b: tot(rowsB), z: tot(rowsZ), buysA: aggregate(rowsA, d.mode).purchases, buysB: aggregate(rowsB, d.mode).purchases, buysZ: aggregate(rowsZ, d.mode).purchases, rowsA, rowsB, rowsZ, status } as Cmp
  })
}

/** A comparison for any two row sets (a month, a KPI, a category named in the summary). */
const makeCmp = (key: string, name: string, rowsA: Row[], rowsB: Row[], rowsZ: Row[] = [], mode: CountMode = 'docs'): Cmp => ({
  key, name, a: tot(rowsA), b: tot(rowsB), z: tot(rowsZ), buysA: aggregate(rowsA, mode).purchases, buysB: aggregate(rowsB, mode).purchases, buysZ: aggregate(rowsZ, mode).purchases, rowsA, rowsB, rowsZ,
  status: rowsA.length && rowsB.length ? 'both' : rowsB.length ? 'new' : 'gone' })
const SINGULAR: Record<string, string> = { Categories: 'Category', Machines: 'Machine', Vendors: 'Vendor', Items: 'Item', Purposes: 'Purpose' }

function Delta({ a, b, big = false }: { a: number; b: number; big?: boolean }) {
  const { c } = useApp()
  const d = b - a, p = change(a, b)
  const col = d > 0 ? c.bad : d < 0 ? c.good : c.sub
  return <span className={`badge ${big ? '!text-[12.5px]' : ''}`} style={{ color: col, background: `color-mix(in srgb, ${col} 14%, transparent)` }}
    title="Cost going up is red, going down is green">{d > 0 ? '▲' : d < 0 ? '▼' : '='} {rs(Math.abs(d))}{p !== null ? ` (${p > 0 ? '+' : p < 0 ? '−' : ''}${pct(Math.abs(p), 0)})` : ' (new)'}</span>
}

const StatusBadge = ({ s }: { s: Cmp['status'] }) => s === 'both' ? <Badge tone="gray">both years</Badge> : s === 'new' ? <Badge tone="blue">new in {YB()}</Badge> : <Badge tone="amber">only {YA()}</Badge>

/** KPI card: the viewed year's value with the earlier year's value and the change. */
function YearKpi({ label, a, b, z = 0, color, delay = 0, hint, onClick }: { label: string; a: number; b: number; z?: number; color: string; delay?: number; hint?: ReactNode; onClick?: () => void }) {
  return (
    <div className={`card lift p-4 sm:p-5 fade-up relative overflow-hidden ${onClick ? 'cursor-pointer' : ''}`} style={{ animationDelay: `${delay}ms` }} onClick={onClick} title={onClick ? 'Click for details' : undefined}>
      <span className="absolute left-0 top-0 h-full w-1.5" style={{ background: color }} />
      <div className="sub text-xs font-semibold uppercase tracking-wider">{label}{hint && <Tip>{hint}</Tip>}</div>
      <div className="flex items-end gap-3 mt-1 flex-wrap">
        <div><div className="text-[10px] font-bold sub">{YB()}</div><div className="text-2xl font-extrabold tabular-nums leading-none">{rs(b)}</div></div>
        <div className="pb-0.5"><div className="text-[10px] font-bold sub">{YA()}</div><div className="text-base font-bold tabular-nums leading-none sub">{rs(a)}</div></div>
      </div>
      <div className="mt-2"><Delta a={a} b={b} /></div>
      {!!ZY && <div className="mt-2 text-[11px] sub flex flex-wrap items-center gap-1.5">{YZ()}: <b className="tabular-nums">{rs(z)}</b> · {YB()} vs {YZ()} <Delta a={z} b={b} /></div>}
    </div>
  )
}

/** Horizontal bars, earlier year (grey) next to the viewed year (colour), for the top of a sorted list. */
function pairBars(c: Pal, list: Cmp[], color: string) {
  const [grey, light] = greys(c)
  return {
    height: Math.max(200, list.length * (ZY ? 50 : 38) + 50),
    option: {
      grid: { left: 8, right: 110, top: 28, bottom: 4, containLabel: true },
      legend: { top: 0, left: 0, data: [...(ZY ? [YZ()] : []), YA(), YB()] },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: (ps: any[]) => {
        const x = list[ps[0].dataIndex], p = change(x.a, x.b)
        return fmtTip([...(ZY ? [[YZ(), `${rsFull(x.z)} · ${x.buysZ}×`] as [string, string]] : []), [YA(), `${rsFull(x.a)} · ${x.buysA}×`], [YB(), `${rsFull(x.b)} · ${x.buysB}×`], ['Change', `${x.b - x.a >= 0 ? '+' : '−'}${rsFull(Math.abs(x.b - x.a))}${p !== null ? ` (${p >= 0 ? '+' : '−'}${pct(Math.abs(p), 0)})` : ''}`], ['', statusLabel(x.status, +YA(), +YB())]], x.name)
          + `<div style="opacity:.6;margin-top:4px">Click for ${ALL()} side by side</div>` } },
      xAxis: { type: 'value', show: false },
      yAxis: { type: 'category', inverse: true, data: list.map(x => x.name), ...axisStyle(c), axisLine: { show: false }, axisLabel: { color: c.text, fontSize: 11, width: 170, overflow: 'truncate' } },
      series: [
        ...(ZY ? [{ name: YZ(), type: 'bar', barWidth: 9, barGap: '15%', data: list.map(x => Math.max(0, x.z)), itemStyle: { color: light, borderRadius: [0, 4, 4, 0] } }] : []),
        { name: YA(), type: 'bar', barWidth: 9, barGap: '15%', data: list.map(x => Math.max(0, x.a)), itemStyle: { color: grey, borderRadius: [0, 4, 4, 0] } },
        { name: YB(), type: 'bar', barWidth: 9, data: list.map(x => Math.max(0, x.b)), itemStyle: { color, borderRadius: [0, 4, 4, 0] },
          label: { show: true, position: 'right', fontSize: 10.5, formatter: (p: any) => { const x = list[p.dataIndex], q = change(x.a, x.b); return q === null ? `${rs(x.b)} · new` : `${rs(x.b)} · ${q >= 0 ? '+' : '−'}${pct(Math.abs(q), 0)}` },
            color: c.sub } },
      ],
    },
  }
}

export default function Compare() {
  const { rows: inRange, months: viewMonths, c } = useApp()
  const [params, setParams] = useSearchParams()
  const go = useNavigate()
  // one year is the viewed one (so the header month boxes apply); the second comes from ?with= (default: the year before),
  // an optional third from ?and=. Only the months every chosen year has are compared.
  const num = (k: string) => (params.get(k) ? Number(params.get(k)) : undefined)
  const otherY = otherYear(dept.years, dept.year, num('with'))!
  const years = chosenYears(dept.years, dept.year, num('with'), num('and'))
  const thirdY = years.find(y => y !== dept.year && y !== otherY)
  PAIR = [years[years.length - 2], years[years.length - 1]]
  ZY = years.length > 2 ? years[0] : 0
  const views = useMemo(() => years.map(y => (y === dept.year ? dept : view(dept.key, y))), [years.join()])
  const months = commonMonthsAll([viewMonths, ...views.filter(v => v.year !== dept.year).map(v => v.months)])
  const rowsOf = (y: number) => (y === dept.year ? inRange : views.find(v => v.year === y)!.rows).filter(r => months.includes(r.month))
  const [rA, rB, rZ] = useMemo(() => [rowsOf(PAIR[0]), rowsOf(PAIR[1]), ZY ? rowsOf(ZY) : []], [inRange, years.join(), months.join()])
  const longer = views.filter(v => v.months.length > months.length)   // years with months that are left out
  const query = (w?: number, a?: number) => { const q = new URLSearchParams(); if (w !== undefined) q.set('with', String(w)); if (a !== undefined) q.set('and', String(a)); return q }
  const pickViewed = (y: number) => {   // the same years stay chosen; only which one is viewed changes
    const others = (years.includes(y) ? years.filter(v => v !== y) : years.filter(v => v !== dept.year)).sort((p, q) => q - p)
    const q = query(others[0], others[1]).toString()
    go(`${view(dept.key, y).base}/compare${q ? `?${q}` : ''}`)
  }
  const pickOther = (y: number) => setParams(query(y === otherYear(dept.years, dept.year) ? undefined : y, y === thirdY ? otherY : thirdY))   // picking the third year swaps the two
  const pickThird = (y?: number) => setParams(query(otherY === otherYear(dept.years, dept.year) ? undefined : otherY, y))
  const selStyle = { background: 'var(--card)', color: 'var(--text)', border: '1px solid var(--line)' }
  const yearSel = (value: number | '', onPick: (y: number | undefined) => void, label: string, skip: number[], none = false) => (
    <select aria-label={label} value={value} onChange={e => onPick(e.target.value ? Number(e.target.value) : undefined)}
      className="mx-1 rounded-lg px-2 py-0.5 font-extrabold text-lg cursor-pointer" style={selStyle}>
      {none && <option value="">—</option>}
      {[...dept.years].reverse().filter(y => !skip.includes(y)).map(y => <option key={y} value={y}>{y}</option>)}
    </select>)
  const [dim, setDim] = useState<Dim>('Categories')
  const [typeF, setTypeF] = useState<TypeF>('All')
  const [sort, setSort] = useState('Biggest change')
  const [status, setStatus] = useState('All')
  const [showAll, setShowAll] = useState(false)
  const [pick, setPick] = useState<{ x: Cmp; kind: string } | null>(null)
  const range = !months.length ? 'no month in common' : months.length === 1 ? MONTHS[months[0] - 1] : `${MONTHS[months[0] - 1]} - ${MONTHS[months[months.length - 1] - 1]}`

  const byT = (rs_: Row[], t: Row['type']) => rs_.filter(r => r.type === t)
  const one = (rs_: Row[]) => rs_.filter(r => r.nature === 'One-time')
  const k = {   // [year A, year B, oldest year Z (0 when two years)]
    total: [tot(rA), tot(rB), tot(rZ)], svc: [tot(byT(rA, 'Service')), tot(byT(rB, 'Service')), tot(byT(rZ, 'Service'))], spr: [tot(byT(rA, 'Spare')), tot(byT(rB, 'Spare')), tot(byT(rZ, 'Spare'))],
    one: [tot(one(rA)), tot(one(rB)), tot(one(rZ))], reg: [tot(rA) - tot(one(rA)), tot(rB) - tot(one(rB))],
  }

  // ---- what changed most (categories, both types) - plain-language summary
  const cats = compareBy(rA, rB, 'Categories', true, rZ).sort((x, y) => (y.b - y.a) - (x.b - x.a))
  const items = compareBy(rA, rB, 'Items', true)
  const newItems = items.filter(x => x.status === 'new'), goneItems = items.filter(x => x.status === 'gone'), bothItems = items.filter(x => x.status === 'both')
  const ups = cats.filter(x => x.b - x.a > 0).slice(0, 3), downs = [...cats].reverse().filter(x => x.b - x.a < 0).slice(0, 3)

  // ---- breakdown for the chosen view
  const rowsA = typeF === 'All' ? rA : byT(rA, typeF), rowsB = typeF === 'All' ? rB : byT(rB, typeF), rowsZ = typeF === 'All' ? rZ : byT(rZ, typeF)
  let list = compareBy(rowsA, rowsB, dim, typeF === 'All' && dim === 'Categories', rowsZ)
  if (status !== 'All') list = list.filter(x => statusLabel(x.status, +YA(), +YB()) === status)
  list.sort(sort === 'Biggest change' ? (x, y) => Math.abs(y.b - y.a) - Math.abs(x.b - x.a)
    : sort === sorts()[1] ? (x, y) => y.b - x.b || y.a - x.a
      : sort === sorts()[2] ? (x, y) => y.a - x.a || y.b - x.b
        : (x, y) => (y.buysA + y.buysB) - (x.buysA + x.buysB) || y.b - x.b)
  const shown = showAll ? list : list.slice(0, 15)
  const accent = typeF === 'Spare' ? c.spr : c.svc
  const bars = pairBars(c, shown, accent)
  const openKey = (key: string) => { const x = list.find(y => y.key === key); if (x) setPick({ x, kind: SINGULAR[dim] }) }
  const openRows = (key: string, name: string, kind: string, f: (r: Row) => boolean) => setPick({ x: makeCmp(key, name, rA.filter(f), rB.filter(f), rZ.filter(f)), kind })
  const counts = { both: list.filter(x => x.status === 'both').length }

  const [grey, light] = greys(c)
  const mA = months.map(m => tot(rA.filter(r => r.month === m))), mB = months.map(m => tot(rB.filter(r => r.month === m))), mZ = months.map(m => tot(rZ.filter(r => r.month === m)))

  return (
    <div className="space-y-5">
      <div className="card p-4 sm:p-5 fade-up flex flex-wrap items-start gap-3 justify-between">
        <div className="min-w-0">
          <h2 className="font-extrabold text-xl flex flex-wrap items-center gap-y-1">{dept.name}: compare {yearSel(dept.year, y => pickViewed(y!), 'First year', [])} with {yearSel(otherY, y => pickOther(y!), 'Second year', [dept.year])}
            {dept.years.length > 2 && <> and {yearSel(thirdY ?? '', pickThird, 'Third year', [dept.year, otherY], true)}</>} <span className="sub font-semibold text-base ml-1">· {range} in {ALL()}</span></h2>
          <p className="sub text-sm mt-1">Like-for-like: only the months {ALL()} have are compared ({range}). {ZY ? <>Light grey = {YZ()}, grey</> : 'Grey'} = {YA()}, colour = {YB()}; "change" is {YB()} against {YA()}. {longer.length > 0 && <>The other months of {longer.map((v, i) => <span key={v.year}>{i ? ', ' : ''}<Link className="underline" to={v.base}>{v.year}</Link></span>)} are not used here. </>}{dept.years.length > 2 && !ZY && <>Pick a third year to see three years side by side. </>}Use the month boxes in the header to compare a shorter period.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <YearKpi label="Total cost" a={k.total[0]} b={k.total[1]} z={k.total[2]} color="var(--text)" onClick={() => openRows('total', 'Total cost', 'Total', () => true)} />
        <YearKpi label="Service" a={k.svc[0]} b={k.svc[1]} z={k.svc[2]} color={c.svc} delay={80} onClick={() => openRows('svc', 'Service cost', 'Total', r => r.type === 'Service')} />
        <YearKpi label="Spare" a={k.spr[0]} b={k.spr[1]} z={k.spr[2]} color={c.spr} delay={160} onClick={() => openRows('spr', 'Spare cost', 'Total', r => r.type === 'Spare')} />
        <YearKpi label="One-time spend" a={k.one[0]} b={k.one[1]} z={k.one[2]} color={c.series[6]} delay={240} onClick={() => openRows('one', 'One-time spend', 'Total', r => r.nature === 'One-time')} hint={<>Lines marked "{dept.name} One time" in the files (one-time order). Regular spend: {rs(k.reg[0])} in {YA()} → {rs(k.reg[1])} in {YB()}.</>} />
      </div>

      <div className="grid lg:grid-cols-5 gap-4">
        <Card className="lg:col-span-3" title="Month by month" sub={`${ZY ? `Light grey = ${YZ()}, grey` : 'Grey'} = ${YA()}, blue = ${YB()} · ${range} · click a month`}>
          <Chart height={260} name="compare-months" onClick={p => { const m = months[p.dataIndex]; openRows(`m${m}`, `${MONTHS[m - 1]} ${VS()}`, 'Month', r => r.month === m) }} option={{
            grid: { left: 8, right: 10, top: 28, bottom: 4, containLabel: true }, legend: { top: 0, left: 0, data: [...(ZY ? [YZ()] : []), YA(), YB()] },
            tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, formatter: (ps: any[]) => { const i = ps[0].dataIndex, p = change(mA[i], mB[i]); return fmtTip([...(ZY ? [[YZ(), rsFull(mZ[i])] as [string, string]] : []), [YA(), rsFull(mA[i])], [YB(), rsFull(mB[i])], ['Change', `${mB[i] - mA[i] >= 0 ? '+' : '−'}${rs(Math.abs(mB[i] - mA[i]))}${p !== null ? ` (${p >= 0 ? '+' : '−'}${pct(Math.abs(p), 0)})` : ''}`]], MONTHS[months[i] - 1]) + '<div style="opacity:.6;margin-top:4px">Click for this month</div>' } },
            xAxis: { type: 'category', data: months.map(m => MONTHS[m - 1]), ...axisStyle(c) },
            yAxis: { type: 'value', ...axisStyle(c), axisLabel: { color: c.sub, fontSize: 10, formatter: (v: number) => rs(v).replace('Rs ', '') } },
            series: [...(ZY ? [{ name: YZ(), type: 'bar', data: mZ, itemStyle: { color: light, borderRadius: [4, 4, 0, 0] }, barGap: '10%' }] : []),
              { name: YA(), type: 'bar', data: mA, itemStyle: { color: grey, borderRadius: [4, 4, 0, 0] }, barGap: '10%' },
              { name: YB(), type: 'bar', data: mB, itemStyle: { color: c.svc, borderRadius: [4, 4, 0, 0] } }],
          }} />
        </Card>
        <Card className="lg:col-span-2" title="💡 What changed" sub="Click a name for its details">
          <ul className="space-y-2 text-[13px] leading-snug list-disc ml-4">
            {!!ZY && <li>Over three years the total went {rs(k.total[2])} ({YZ()}) → {rs(k.total[0])} ({YA()}) → <b>{rs(k.total[1])}</b> ({YB()}); {YB()} is {k.total[1] >= k.total[2] ? 'up' : 'down'} {rs(Math.abs(k.total[1] - k.total[2]))} on {YZ()}. The points below are {YB()} against {YA()}.</li>}
            <li>Total cost {k.total[1] >= k.total[0] ? 'went up' : 'came down'} by <b>{rs(Math.abs(k.total[1] - k.total[0]))}</b> ({pct(Math.abs(change(k.total[0], k.total[1]) ?? 0), 0)}): service {rs(k.svc[0])} → {rs(k.svc[1])}, spare {rs(k.spr[0])} → {rs(k.spr[1])}.</li>
            {k.one[1] - k.one[0] > 0 && <li>One-time spend grew from {rs(k.one[0])} to <b>{rs(k.one[1])}</b>; regular spend {k.reg[1] >= k.reg[0] ? 'rose' : 'fell'} {rs(Math.abs(k.reg[1] - k.reg[0]))}.</li>}
            {!!ups.length && <li>Biggest increases: {ups.map((x, i) => <span key={x.key}>{i ? ', ' : ''}<button className="font-bold underline decoration-dotted" onClick={() => setPick({ x, kind: 'Category' })}>{x.name}</button> (+{rs(x.b - x.a)})</span>)}.</li>}
            {!!downs.length && <li>Biggest savings: {downs.map((x, i) => <span key={x.key}>{i ? ', ' : ''}<button className="font-bold underline decoration-dotted" onClick={() => setPick({ x, kind: 'Category' })}>{x.name}</button> (−{rs(x.a - x.b)})</span>)}.</li>}
            <li><b>{bothItems.length}</b> items were bought in both years. <b>{newItems.length}</b> are new in {YB()} ({rs(sum(newItems.map(x => x.b)))}) and <b>{goneItems.length}</b> were bought only in {YA()} ({rs(sum(goneItems.map(x => x.a)))}).</li>
          </ul>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-3 justify-between">
        <Tabs tabs={['Categories', 'Machines', 'Vendors', 'Items', 'Purposes'] as Dim[]} value={dim} onChange={d => { setDim(d); setShowAll(false) }} />
        <Tabs tabs={['All', 'Service', 'Spare'] as TypeF[]} value={typeF} onChange={t => { setTypeF(t); setShowAll(false) }} />
      </div>
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <Tabs tabs={statuses()} value={status} onChange={s => { setStatus(s); setShowAll(false) }} />
        <Tabs tabs={sorts()} value={sort} onChange={setSort} />
      </div>

      <Card title={`${dim} - ${VS()}${typeF === 'All' ? '' : ` (${typeF.toLowerCase()})`}`}
        sub={<>{list.length} {DIMS[dim].word === 'category' ? 'categories' : DIMS[dim].word + 's'} · {counts.both} in both {YA()} and {YB()} · {ZY ? <>light grey = {YZ()}, </> : ''}grey = {YA()}, colour = {YB()} · label = {YB()} cost and change on {YA()}{ZY ? <> · things bought only in {YZ()} are not listed</> : ''}{dim === 'Items' ? ' · items are matched by name (year numbers ignored)' : ''} · click a bar</>}
        right={list.length > 15 ? <button className={`chip ${showAll ? 'on' : ''}`} onClick={() => setShowAll(!showAll)}>{showAll ? 'Show top 15' : `Show all ${list.length}`}</button> : undefined}>
        {list.length ? <Chart height={bars.height} name={`compare-${dim}`} option={bars.option} onClick={p => { const x = shown[p.dataIndex]; if (x) setPick({ x, kind: SINGULAR[dim] }) }} />
          : <p className="sub text-sm">Nothing here for this filter.</p>}
      </Card>

      <Card title="Table" sub={`Click a row for ${ALL()} side by side, with what changed and why`}>
        <Table max={560} onRow={openKey} head={[dim.replace(/s$/, '').replace('Categorie', 'Category'), ...(ZY ? [YZ()] : []), YA(), YB(), `Change on ${YA()}`, ...(ZY ? [`Change on ${YZ()}`] : []), ...(ZY ? [`${YZ()} buys`] : []), `${YA()} buys`, `${YB()} buys`, 'Status']}
          rows={list.map(x => ({ key: x.key, cells: [x.name, ...(ZY ? [rs(x.z)] : []), rs(x.a), <b>{rs(x.b)}</b>, <Delta a={x.a} b={x.b} />, ...(ZY ? [<Delta a={x.z} b={x.b} />] : []), ...(ZY ? [x.buysZ] : []), x.buysA, x.buysB, <StatusBadge s={x.status} />] }))} />
      </Card>

      <CompareDrawer key={pick ? pick.kind + pick.x.key : ''} x={pick?.x ?? null} kind={pick?.kind ?? ''} range={range} months={months} onClose={() => setPick(null)} />
    </div>
  )
}

/** The years side by side for one category / machine / vendor / item / purpose. */
function CompareDrawer({ x, kind, range, months, onClose }: { x: Cmp | null; kind: string; range: string; months: number[]; onClose: () => void }) {
  const { c } = useApp()
  if (!x) return null
  const [grey, light] = greys(c)
  const mA = months.map(m => tot(x.rowsA.filter(r => r.month === m))), mB = months.map(m => tot(x.rowsB.filter(r => r.month === m))), mZ = months.map(m => tot(x.rowsZ.filter(r => r.month === m)))
  const nDocs = (rows: Row[]) => new Set(rows.filter(r => r.isPurchase).map(r => r.doc)).size
  const sub = (rows: Row[], key: (r: Row) => string) => groupBy(rows, key)
  const pair = (key: (r: Row) => string, label: (rs_: Row[]) => string) => {
    const gA = sub(x.rowsA, key), gB = sub(x.rowsB, key), gZ = sub(x.rowsZ, key)
    return [...new Set([...gZ.keys(), ...gA.keys(), ...gB.keys()])].map(k => {
      const a = gA.get(k) ?? [], b = gB.get(k) ?? [], z = gZ.get(k) ?? []
      return { k, name: label(b.length ? b : a.length ? a : z), a: tot(a), b: tot(b), z: tot(z), nA: nDocs(a), nB: nDocs(b), nZ: nDocs(z) }
    }).sort((p, q) => Math.max(q.a, q.b, q.z) - Math.max(p.a, p.b, p.z))
  }
  const itemsP = pair(r => `${r.type}|${matchKey(r.item)}`, rs_ => rs_[0].item)
  const vendP = pair(r => r.vendor.trim().toUpperCase(), rs_ => rs_[0].vendor)
  const machP = pair(r => r.mission, rs_ => rs_[0].mission)
  const typ = [...new Set([...x.rowsZ, ...x.rowsA, ...x.rowsB].map(r => r.type))]
  const why = explainChange(x.name, kind, x.rowsA, x.rowsB, months, [+YA(), +YB()])
  const PairTable = ({ head, rows }: { head: string; rows: ReturnType<typeof pair> }) => (
    <Table max={340} head={[head, ...(ZY ? [YZ()] : []), YA(), YB(), 'Change', `Docs ${ZY ? `${YZ().slice(2)} / ` : ''}${YA().slice(2)} / ${YB().slice(2)}`]}
      rows={rows.map(p => ({ key: p.k, cells: [p.name, ...(ZY ? [rs(p.z)] : []), rs(p.a), <b>{rs(p.b)}</b>, <Delta a={p.a} b={p.b} />, `${ZY ? `${p.nZ} / ` : ''}${p.nA} / ${p.nB}`] }))} />)
  return (
    <Drawer open onClose={onClose} title={x.name} subtitle={`${kind} · ${VS()} · ${range} in ${ALL()}`}
      badges={<><StatusBadge s={x.status} />{typ.map(t => <Badge key={t} tone={t === 'Service' ? 'blue' : 'orange'}>{t}</Badge>)}</>}>
      <Grid>
        {!!ZY && <Stat label={YZ()} value={rs(x.z)} sub={rsFull(x.z)} />}
        <Stat label={YA()} value={rs(x.a)} sub={rsFull(x.a)} /><Stat label={YB()} value={rs(x.b)} sub={rsFull(x.b)} />
        <Stat label={`Change on ${YA()}`} value={<Delta a={x.a} b={x.b} big />} />
        {!!ZY && <Stat label={`Change on ${YZ()}`} value={<Delta a={x.z} b={x.b} big />} />}
        <Stat label="Purchases / jobs" value={`${ZY ? `${x.buysZ} → ` : ''}${x.buysA} → ${x.buysB}`} sub={`${ZY ? `${YZ()} → ` : ''}${YA()} → ${YB()}`} />
        <Stat label="Lines" value={`${ZY ? `${x.rowsZ.length} → ` : ''}${x.rowsA.length} → ${x.rowsB.length}`} />
        <Stat label="Vendors" value={`${ZY ? `${new Set(x.rowsZ.map(r => r.vendor)).size} → ` : ''}${new Set(x.rowsA.map(r => r.vendor)).size} → ${new Set(x.rowsB.map(r => r.vendor)).size}`} />
      </Grid>
      <Card title={<span>📝 What changed and why{ZY ? ` (${YB()} against ${YA()})` : ''}</span>}>
        <ul className="space-y-2 text-[13px] leading-snug">{why.lines.map((l, i) => <li key={i} className="flex gap-2"><span>▸</span><span>{l}</span></li>)}</ul>
        {why.action && <div className="mt-3 rounded-lg p-2.5 text-xs" style={{ background: 'color-mix(in srgb, var(--good) 12%, transparent)' }}>💡 <b>What to do:</b> {why.action}</div>}
      </Card>
      <Card title="Month by month" sub={`${ZY ? `Light grey = ${YZ()}, grey` : 'Grey'} = ${YA()}, blue = ${YB()}`}>
        <Chart height={200} name="compare-item-months" option={{
          grid: { left: 8, right: 10, top: 26, bottom: 4, containLabel: true }, legend: { top: 0, left: 0, data: [...(ZY ? [YZ()] : []), YA(), YB()] },
          tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, valueFormatter: (v: number) => rs(v) },
          xAxis: { type: 'category', data: months.map(m => MONTHS[m - 1]), ...axisStyle(c) },
          yAxis: { type: 'value', ...axisStyle(c), axisLabel: { color: c.sub, fontSize: 10, formatter: (v: number) => rs(v).replace('Rs ', '') } },
          series: [...(ZY ? [{ name: YZ(), type: 'bar', data: mZ, itemStyle: { color: light, borderRadius: [3, 3, 0, 0] } }] : []), { name: YA(), type: 'bar', data: mA, itemStyle: { color: grey, borderRadius: [3, 3, 0, 0] } }, { name: YB(), type: 'bar', data: mB, itemStyle: { color: c.svc, borderRadius: [3, 3, 0, 0] } }],
        }} />
      </Card>
      {kind !== 'Item' && <Card title="Items" sub="Matched by name across years"><PairTable head="Item" rows={itemsP} /></Card>}
      {kind !== 'Vendor' && <Card title="Vendors"><PairTable head="Vendor" rows={vendP} /></Card>}
      {kind !== 'Machine' && <Card title="Machines"><PairTable head="Machine" rows={machP} /></Card>}
    </Drawer>
  )
}
