import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { DEPTS, view, type DeptKey } from '../departments'
import { ALL as MOTOR } from '../motor/model'
import { MONTHS, rs, sum } from '../lib/metrics'
import { span } from '../lib/period'

const REPO = 'https://github.com/nithyasekaranr-professional/maintanance'
const upload = (folder: string) => `${REPO}/upload/main/data-input/${folder}`

const NEEDED = ['Document Number', 'Posting Date', 'Document Date', 'Period', 'Fiscal Year', 'Val.in rep.cur.', 'Total quantity', 'Posted unit of meas.',
  'Material', 'Material Description', 'Purchase order text', 'Vendor Name', 'Document type']
const HELPFUL = ['Posting row', 'Column1', 'Name', 'Machine', 'Purpose', 'Object', 'Exp Nature']

/** How to add new months: upload the Excel file on GitHub, the site rebuilds itself (scripts/update_data.py runs before every build). */
export default function UpdateData() {
  useEffect(() => { document.documentElement.dataset.theme = 'dark'; document.title = 'Update data - Maintenance Cost Insights' }, [])
  const lastMotor = MOTOR.filter(j => j.year === Math.max(...MOTOR.map(x => x.year)))
  const motorTo = Math.max(...lastMotor.map(j => j.month))
  const cards = [
    ...(Object.keys(DEPTS) as DeptKey[]).map(k => view(k)).map(d => ({ key: d.key, title: `${d.icon} ${d.name} cost (SAP)`, now: `${span(d.months)} ${d.year} · ${d.rows.length} lines · ${rs(sum(d.rows.map(r => r.amount)))}`,
      what: `SAP cost-line export of the ${d.name} orders (${d.key === 'electrical' ? '400031 / 400064' : '400029 / 400063'}) - only the new months, or the whole year again.`, folder: d.key })),
    { key: 'motor', title: '⟳ Motor service register', now: `up to ${MONTHS[motorTo - 1]} ${lastMotor[0]?.year ?? ''} · ${MOTOR.length} jobs`, what: 'The whole register workbook, as it is typed today (one sheet per year). It replaces the old one.', folder: 'motor' },
  ]
  return (
    <div className="mi-landing min-h-screen text-white">
      <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <Link to="/" className="dept-switch">← Main page</Link>
          <a href="data-upload-format.xlsx" download className="dept-switch">⬇ Download the Excel format</a>
        </div>
        <div>
          <h1 className="font-black text-3xl sm:text-4xl">Add new months</h1>
          <p className="text-white/70 mt-2">Upload the Excel file and the site updates itself in about 3 minutes, keeping everything already here. Lines already on the site are skipped, so nothing is counted twice.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {cards.map(c => (
            <div key={c.key} className="rounded-2xl p-5 border border-white/15" style={{ background: 'rgba(255,255,255,.06)' }}>
              <div className="font-extrabold text-lg">{c.title}</div>
              <div className="text-xs text-white/60 mt-1">On the site now: {c.now}</div>
              <p className="text-sm text-white/80 mt-3">{c.what}</p>
              <a href={upload(c.folder)} target="_blank" rel="noreferrer" className="mi-open mt-4 inline-flex">Upload {c.key === 'motor' ? 'register' : 'file'} <span>↗</span></a>
            </div>))}
        </div>

        <div className="rounded-2xl p-5 border border-white/15" style={{ background: 'rgba(255,255,255,.05)' }}>
          <h2 className="font-extrabold text-xl">Steps</h2>
          <ol className="list-decimal ml-5 mt-2 space-y-1.5 text-sm text-white/85">
            <li>Make the file: SAP export with the columns below (or the motor register as it is). The Excel format above shows the layout and an example.</li>
            <li>Press <b>Upload</b> for the right department. GitHub opens the upload folder (sign in with an account that can edit the project).</li>
            <li>Drag the <b>.xlsx</b> into the page and press <b>Commit changes</b>.</li>
            <li>Wait about 3 minutes and reload this site. The header shows the new period, e.g. <b>Jan - Dec 2026</b>.</li>
            <li>To see progress or a problem: <a className="underline" href={`${REPO}/actions`} target="_blank" rel="noreferrer">GitHub › Actions</a>. Green tick = done. Red cross = the file was not in the right format; the site keeps its last version, so fix the file and upload it again.</li>
          </ol>
        </div>

        <div className="rounded-2xl p-5 border border-white/15" style={{ background: 'rgba(255,255,255,.05)' }}>
          <h2 className="font-extrabold text-xl">Columns of the SAP file (Electrical and Mechanical)</h2>
          <p className="text-sm text-white/70 mt-1">The same names as the SAP report already uses. Order does not matter.</p>
          <div className="mt-3 text-sm"><b>Needed:</b> <span className="text-white/85">{NEEDED.join(' · ')}</span></div>
          <div className="mt-2 text-sm"><b>Helpful:</b> <span className="text-white/70">{HELPFUL.join(' · ')}</span></div>
          <p className="text-sm mt-3 rounded-lg p-3" style={{ background: 'rgba(255,190,60,.15)' }}>⚠ The upload folder can be opened by anyone with the link. Delete every other column (for example <b>User Name</b>) before uploading.</p>
        </div>

        <div className="rounded-2xl p-5 border border-white/15 text-sm text-white/80 space-y-1.5" style={{ background: 'rgba(255,255,255,.05)' }}>
          <h2 className="font-extrabold text-xl text-white">What the site does with it</h2>
          <p>• New lines are sorted into machine, category and purpose the same way as the lines already here: the same description gets the same answer; anything new goes through the department's name rules. A new part that fits no rule shows as "Other" and is listed in the update log.</p>
          <p>• Months, period labels, the same-months 2025 comparison and the savings amounts follow the data. The savings idea texts stay as written for Jan-Oct; their amounts are scaled to the new months.</p>
          <p>• Lines of any year are added; a new year shows up in the year switch by itself.</p>
          <p>• A new motor register also re-runs the payment check against SAP (Motor service › Vendors).</p>
        </div>
      </div>
    </div>
  )
}
