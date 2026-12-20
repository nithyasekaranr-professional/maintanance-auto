import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useApp } from '../theme'
import { dept } from '../departments'
import { MONTHS } from '../lib/metrics'

const LINKS = [['/', 'Summary', '◔'], ['/service', 'Service', '⚙'], ['/spare', 'Spare', '▣'], ['/machines', 'Machines', '⛭'], ['/months', 'Months', '▤']]

export function Layout() {
  const { mode, toggle, from, to, setRange } = useApp()
  const loc = useLocation()
  const root = `/${dept.key}`                          // the newest year's pages
  const newest = dept.years[dept.years.length - 1]
  const older = dept.year !== newest                   // an earlier year is on screen
  const sub = loc.pathname.slice(dept.base.length)     // e.g. "/spare"
  useEffect(() => { document.title = `Maintenance Cost Insights - ${dept.name} ${dept.year}` }, [])

  const links: string[][] = [
    ...LINKS,
    ...(dept.prev ? [['/compare', `${dept.prev.year} vs ${dept.year}`, '⇆']] : []),   // the viewed year against the one before it
    ...(dept.key === 'electrical' ? [['/motor', 'Motor service', '⟳']] : []),  // motor service register (own pages)
  ]
  const path = (p: string) => (p === '/motor' ? '/electrical/motor' : `${dept.base}${p === '/' ? '' : p}`)
  // switch year but stay on the same page where it exists in both years
  const yearPath = (y: number) => {
    const keep = /^\/(service|spare|machines|months)?$/.test(sub) ? sub : ''
    return y === newest ? `${root}${keep}` : `${root}/year/${y}${keep}`
  }

  return (
    <div className="min-h-screen pb-24 sm:pb-10">
      <header className={`hero ${dept.key === 'mechanical' ? 'mech' : ''} ${older ? 'y2025' : ''} sticky top-0 z-30 text-white overflow-hidden`}>
        <div className="relative z-10 max-w-[1400px] mx-auto px-4 sm:px-6 pt-4 pb-5">
          <div className="flex flex-wrap items-center gap-3 justify-between">
            <div className="flex items-center gap-3">
              <Link to="/" title="Back to department choice" className="w-10 h-10 rounded-xl grid place-items-center text-xl font-black" style={{ background: dept.key === 'mechanical' ? 'linear-gradient(135deg,#9fb1b7,#f2a600)' : 'linear-gradient(135deg,#f47230,#f2a600)' }}>{dept.icon}</Link>
              <div>
                <h1 className="font-extrabold text-lg sm:text-xl leading-none">Maintenance Cost Insights</h1>
                <p className="text-xs text-white/70 mt-1">{dept.name} department · {dept.period}{older && <b className="year-tag">earlier year</b>}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {dept.years.length > 1 && (
                <div className="year-seg" role="group" aria-label="Year">
                  {[...dept.years].reverse().map(y => <Link key={y} to={yearPath(y)} className={dept.year === y ? 'on' : ''}>{y}</Link>)}
                </div>)}
              <label className="text-xs text-white/70 hidden sm:block">Months</label>
              <select className="sel" aria-label="From month" value={from} onChange={e => setRange(+e.target.value, to)}>{dept.months.map(m => <option key={m} value={m}>{MONTHS[m - 1]}</option>)}</select>
              <span className="text-white/60">→</span>
              <select className="sel" aria-label="To month" value={to} onChange={e => setRange(from, +e.target.value)}>{dept.months.map(m => <option key={m} value={m}>{MONTHS[m - 1]}</option>)}</select>
              <Link to="/" className="dept-switch" title="Choose a department">⇄ Departments</Link>
              <button className="sel cursor-pointer" onClick={toggle} aria-label="Toggle theme">{mode === 'dark' ? '☀ Light' : '☾ Dark'}</button>
            </div>
          </div>
          <nav className="hidden sm:flex flex-wrap gap-1.5 mt-4">
            {links.map(([to_, l, ic]) => (
              <NavLink key={to_} to={path(to_)} end={to_ === '/'} className={({ isActive }) => `px-4 py-2 rounded-xl text-sm font-bold transition ${isActive ? 'bg-white text-[#12307a] shadow-lg' : 'text-white/80 hover:bg-white/10'} ${to_ === '/compare' ? 'nav-compare' : ''}`}>{ic} {l}</NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="max-w-[1400px] mx-auto px-3 sm:px-6 mt-5"><Outlet /></main>
      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-40 grid card !rounded-none !rounded-t-2xl p-1.5" style={{ gridTemplateColumns: `repeat(${links.length}, minmax(0, 1fr))` }}>
        {links.map(([to_, l, ic]) => (
          <NavLink key={to_} to={path(to_)} end={to_ === '/'} className={({ isActive }) => `text-center py-2 rounded-xl text-[11px] font-bold ${isActive ? 'bg-[var(--accent)] text-white' : 'sub'}`}><div className="text-base">{ic}</div>{to_ === '/compare' ? 'Compare' : to_ === '/motor' ? 'Motors' : l}</NavLink>
        ))}
      </nav>
    </div>
  )
}
