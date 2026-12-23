import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { allRows, DEPTS, seedRows, setRows, view, yearsIn, type DeptKey } from '../departments'
import { ALL as MOTOR } from '../motor/model'
import { MONTHS, rs, sum, type Row } from '../lib/metrics'
import { span } from '../lib/period'
import { readSheets } from '../upload/readExcel'
import { parseSap, OPTIONAL, REQUIRED, SITE_COLUMNS } from '../upload/sap'
import { toRows, type Converted } from '../upload/classify'
import { clearUploads, loadBatches, saveBatches } from '../upload/store'
import { removeBatch, rowsFor, type Batch } from '../upload/batches'
import { mergeUploads } from '../upload/merge'
import { BRANCH, REPO } from '../site'

const KEYS = Object.keys(DEPTS) as DeptKey[]
const COLUMN_HELP: Record<string, string> = {
  'Site Machine': 'Machine on the site (drop-down). A new name becomes a new machine.',
  'Site Category': 'Category on the site (drop-down).',
  'Sub Category': 'Finer group inside the category.',
  'Item Name': 'Short clean name; blank = the description.',
  'Site Purpose': 'What it was for (drop-down); blank = usual purpose of the category.',
  'Cost Type': 'Service or Spare; blank = from Material.',
  'Nature': 'Regular or One-time; blank = from Exp Nature / Object.',
  'Equipment ID': 'Motor / pump tag, for exact repeat counts.',
  'Man-days': 'Man-days billed on a manpower line.',
  'Verified Online': 'Note when the item was checked online.',
}
const Box = ({ children, className = '' }: { children: ReactNode; className?: string }) =>
  <div className={`rounded-2xl p-5 border border-white/15 ${className}`} style={{ background: 'rgba(255,255,255,.06)' }}>{children}</div>
const monthsText = (rows: Row[]) => yearsIn(rows).map(y => `${span([...new Set(rows.filter(r => r.year === y).map(r => r.month))].sort((a, b) => a - b))} ${y}`).join(', ')

/** Update data: the Excel format, upload in this browser, and how to publish for everyone. */
export default function UpdateData() {
  useEffect(() => { document.documentElement.dataset.theme = 'dark'; document.title = 'Update data - Maintenance Cost Insights' }, [])
  const [dept, setDeptKey] = useState<DeptKey>('electrical')
  const next = Math.max(...KEYS.map(k => view(k).year)) + 1   // the next year, for the examples
  const [result, setResult] = useState<{ file: string; c: Converted } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [batches, setBatches] = useState<Batch[]>([])
  const [, redraw] = useState(0)
  const refreshMine = () => loadBatches().then(setBatches)
  useEffect(() => { refreshMine() }, [])
  const mine: Record<string, number> = Object.fromEntries(KEYS.map(k => [k, rowsFor(batches, k).length]))

  async function read(file: File) {
    setError(''); setResult(null); setBusy(true)
    try {
      const sheets = readSheets(await file.arrayBuffer())
      const found = sheets.map(parseSap).find(p => p.found)
      if (!found) throw new Error('No sheet has the SAP header ("Document Number", "Val.in rep.cur." ...). Use the format below.')
      if (found.missing.length) throw new Error(`The file has no column ${found.missing.join(', ')}. Keep the column names of the format below.`)
      if (!found.rows.length) throw new Error('The sheet has the header but no line with a document number.')
      setResult({ file: file.name, c: toRows(found.rows, allRows(dept), DEPTS[dept]) })
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) }
    setBusy(false)
  }
  async function add() {
    if (!result) return
    const b: Batch = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`, dept, file: result.file, added: new Date().toISOString(), rows: result.c.added, skippedDocs: result.c.skippedDocs }
    await saveBatches([...(await loadBatches()), b])
    setRows(dept, [...allRows(dept), ...result.c.added])
    setResult(null); refreshMine(); redraw(n => n + 1)
  }
  /** Remove one uploaded file (after asking); the other files stay. */
  async function remove(b: Batch) {
    const { left, reupload } = removeBatch(await loadBatches(), b.id)
    const warn = reupload.map(x => `\n\n${x.lines} line(s) of "${x.file}" were skipped because this file already had them. They will not be on the site after this - upload "${x.file}" again to add them.`).join('')
    if (!window.confirm(`Remove "${b.file}" (${DEPTS[b.dept].name}, ${b.rows.length} lines, ${monthsText(b.rows)})?\n\nThe other uploaded files stay.${warn}`)) return
    await saveBatches(left)
    setRows(b.dept, mergeUploads(seedRows(b.dept), rowsFor(left, b.dept)))
    refreshMine(); redraw(n => n + 1)
  }
  async function removeAll() {
    if (!window.confirm(`Remove all ${batches.length} uploaded file(s)? The site goes back to its published data.`)) return
    await clearUploads()
    KEYS.forEach(k => setRows(k, seedRows(k)))
    refreshMine(); redraw(n => n + 1)
  }

  const c = result?.c
  const unclassified = c?.added.filter(r => r.unclassified) ?? []
  const folder = (k: string) => (REPO ? `${REPO}/upload/${BRANCH}/data-input/${k}` : '')

  return (
    <div className="mi-landing min-h-screen text-white">
      <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <Link to="/" className="dept-switch">← Main page</Link>
          <div className="flex gap-2 flex-wrap">
            {KEYS.map(k => <a key={k} href={`format-${k}.xlsx`} download className="dept-switch">⬇ {DEPTS[k].name} Excel format</a>)}
          </div>
        </div>
        <div>
          <h1 className="font-black text-3xl sm:text-4xl">Update data</h1>
          <p className="text-white/70 mt-2">Every page is worked out from the data. Add a file for new months or a new year (for example {next}) and the year switch, months, charts, compare and explanations follow by themselves.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {[...KEYS.map(k => { const v = view(k), rows = allRows(k); return { key: k, title: `${DEPTS[k].icon} ${DEPTS[k].name} cost`, now: `${monthsText(rows)} · ${rows.length} lines · ${rs(sum(rows.map(r => r.amount)))}`, mine: mine[k] ?? 0, years: v.years } }),
            { key: 'motor', title: '⟳ Motor service register', now: `${[...new Set(MOTOR.map(j => j.year))].sort().join(', ')} · ${MOTOR.length} jobs`, mine: 0, years: [] as number[] }].map(x => (
            <Box key={x.key}>
              <div className="font-extrabold text-lg">{x.title}</div>
              <div className="text-xs text-white/60 mt-1">On the site now: {x.now}</div>
              {x.mine > 0 && <div className="text-xs mt-2" style={{ color: '#ffd166' }}>{x.mine} of these lines were uploaded in this browser</div>}
            </Box>))}
        </div>

        <Box>
          <h2 className="font-extrabold text-xl">1 · Upload an Excel file (shows at once, in this browser)</h2>
          <p className="text-sm text-white/70 mt-1">The file is read on this computer and is not sent anywhere. Lines already on the site are skipped, so a full-year file after a part-year one adds only the new lines.</p>
          <div className="flex flex-wrap items-center gap-3 mt-4">
            <div className="year-seg" role="group" aria-label="Department">
              {KEYS.map(k => <button key={k} className={dept === k ? 'on' : ''} onClick={() => { setDeptKey(k); setResult(null); setError('') }}>{DEPTS[k].name}</button>)}
            </div>
            <label className="mi-open cursor-pointer">{busy ? 'Reading…' : 'Choose .xlsx file'}
              <input type="file" accept=".xlsx,.xls" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) read(f); e.target.value = '' }} /></label>
          </div>
          {error && <p className="text-sm mt-4 rounded-lg p-3" style={{ background: 'rgba(255,90,90,.18)' }}>⚠ {error}</p>}
          {c && (
            <div className="mt-4 space-y-2 text-sm">
              <p><b>{result!.file}</b> → {DEPTS[dept].name}: <b>{c.added.length}</b> new lines ({rs(sum(c.added.map(r => r.amount)))}){c.added.length ? <> for {monthsText(c.added)}</> : ''}; <b>{c.skipped}</b> lines already on the site were skipped.</p>
              {!!c.added.length && <p className="text-white/75">Sorted by: {Object.entries(c.byHow).map(([h, n]) => `${h} ${n}`).join(' · ')}.</p>}
              {!!unclassified.length && <div className="rounded-lg p-3" style={{ background: 'rgba(255,190,60,.15)' }}>
                <b>{unclassified.length} lines are not classified</b> (no site columns and no similar line on the site). They are counted in every total under "Not classified".
                Fill Site Machine and Site Category in the file, or publish it so the department's name rules classify them:
                <ul className="list-disc ml-5 mt-1 text-white/80">{unclassified.slice(0, 8).map((r, i) => <li key={i}>{r.description} · {rs(r.amount)}</li>)}{unclassified.length > 8 && <li>and {unclassified.length - 8} more</li>}</ul></div>}
              {c.added.length > 0
                ? <button className="mi-open" onClick={add}>Add these {c.added.length} lines to the site <span>→</span></button>
                : <p className="text-white/70">Nothing new to add.</p>}
            </div>)}
          {batches.length > 0 && (
            <div className="mt-5 pt-4 border-t border-white/15 text-sm space-y-2">
              <div className="font-bold">Uploaded in this browser ({batches.length} file{batches.length > 1 ? 's' : ''})</div>
              <ul className="space-y-1.5">{batches.map(b => (
                <li key={b.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-3 py-2" style={{ background: 'rgba(255,255,255,.06)' }}>
                  <b className="break-all">{b.file}</b>
                  <span className="text-white/70">{DEPTS[b.dept].name} · {b.rows.length} lines · {b.rows.length ? monthsText(b.rows) : 'nothing new'} · {rs(sum(b.rows.map(r => r.amount)))}{b.added ? ` · added ${new Date(b.added).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : ''}</span>
                  <button className="dept-switch ml-auto" onClick={() => remove(b)}>Remove</button>
                </li>))}
              </ul>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {KEYS.filter(k => mine[k]).map(k => <Link key={k} to={`/${k}`} className="dept-switch">Open {DEPTS[k].name} →</Link>)}
                <button className="dept-switch" onClick={removeAll}>Remove all uploads</button>
              </div>
            </div>)}
        </Box>

        <Box>
          <h2 className="font-extrabold text-xl">2 · Publish for everyone</h2>
          <p className="text-sm text-white/70 mt-1">The site is built from the Excel files in its <b>data-input</b> folder, one file per department and year ({KEYS.map(k => `${DEPTS[k].name} ${view(k).years.join(', ')}`).join('; ')} are already there in this format). Every build reads all of them again.</p>
          <ol className="list-decimal ml-5 mt-3 space-y-1.5 text-sm text-white/85">
            <li>Put the file in <code>data-input/electrical/</code> or <code>data-input/mechanical/</code> (for example <code>electrical-{next}.xlsx</code>). A newer, fuller file of the same year can replace the old one.</li>
            <li>{REPO
              ? <>Online: {KEYS.map((k, i) => <span key={k}>{i ? ' or ' : ''}<a className="underline" href={folder(k)} target="_blank" rel="noreferrer">upload to {k}</a></span>)}, then <b>Commit changes</b>. The site rebuilds in about 3 minutes.</>
              : <>This site is not connected to a GitHub repository yet. On the computer: run <code>python scripts/build_data.py</code> and <code>npm run build</code> in the project folder.</>}</li>
            <li>Lines with blank site columns are classified by the department's name rules during the build (better than the browser, which only copies similar lines).</li>
          </ol>
          <p className="text-sm mt-3 rounded-lg p-3" style={{ background: 'rgba(255,190,60,.15)' }}>⚠ A public repository lets anyone open the uploaded files. Keep only the columns of the format (delete columns such as <i>User Name</i>).</p>
        </Box>

        <Box>
          <h2 className="font-extrabold text-xl">3 · Excel format ({next} and every year)</h2>
          <p className="text-sm text-white/70 mt-1">The SAP cost-line export plus the orange site columns. The drop-down lists in the template hold the machines and categories already on the site. A plain SAP export (no site columns) also works.</p>
          <div className="mt-3 text-sm"><b>Needed columns:</b> <span className="text-white/85">{REQUIRED.join(' · ')}</span> <span className="text-white/60">(Posting Date, Document Date, Material and Document type may be blank)</span></div>
          <div className="mt-2 text-sm"><b>Helpful:</b> <span className="text-white/70">{OPTIONAL.join(' · ')}</span></div>
          <table className="w-full text-sm mt-3"><tbody>
            {SITE_COLUMNS.map(col => <tr key={col} className="border-t border-white/10"><td className="py-1.5 pr-3 font-semibold whitespace-nowrap" style={{ color: '#f2a65a' }}>{col}</td><td className="text-white/80">{COLUMN_HELP[col]}</td></tr>)}
          </tbody></table>
          <p className="text-sm mt-3 text-white/70">Motor service: keep typing the register as today, one sheet per year (a new sheet named {next} is picked up by itself), and put the workbook in <code>data-input/motor/</code>.</p>
          <p className="text-xs mt-2 text-white/50">Months on the site: {KEYS.map(k => `${DEPTS[k].name} ${view(k).months.map(m => MONTHS[m - 1]).join(', ')} ${view(k).year}`).join(' · ')}</p>
        </Box>
      </div>
    </div>
  )
}
