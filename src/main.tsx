import React from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { AppProvider } from './theme'
import { Layout } from './components/Layout'
import { DEPTS, seedRows, setDept, setRows, view, type DeptKey } from './departments'
import { loadBatches } from './upload/store'
import { rowsFor } from './upload/batches'
import { mergeUploads } from './upload/merge'
import Landing from './pages/Landing'
import UpdateData from './pages/UpdateData'
import Summary from './pages/Summary'
import Analysis from './pages/Analysis'
import Months from './pages/Months'
import Machines from './pages/Machines'
import Compare from './pages/Compare'
import MotorRoute from './motor/MotorApp'
import './index.css'

/**
 * /electrical/... or /mechanical/...: the newest year in the data.
 * /electrical/year/<y>/...: another year of the data, same pages.
 * .../compare: the viewed year against another year of the data (?with=<year>, default the year before).
 */
function DeptRoute() {
  const { dept: k, year: y } = useParams()
  if (!k || !(k in DEPTS)) return <Navigate to="/" replace />
  const key = k as DeptKey, newest = view(key)
  const year = y === undefined ? undefined : Number(y)
  if (year !== undefined && (!newest.years.includes(year) || year === newest.year)) return <Navigate to={`/${k}`} replace />
  setDept(key, year) // before any page of this department renders
  const here = view(key, year)
  return (
    <AppProvider key={`${k}-${here.year}`}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Summary />} />
          <Route path="service" element={<Analysis type="Service" />} />
          <Route path="spare" element={<Analysis type="Spare" />} />
          <Route path="machines" element={<Machines />} />
          <Route path="months" element={<Months />} />
          {here.years.length > 1 && <Route path="compare" element={<Compare />} />}
          <Route path="*" element={<Navigate to={here.base} replace />} />
        </Route>
      </Routes>
    </AppProvider>
  )
}

/** Motor service for another year of the register: /electrical/motor/year/<y>/... */
function MotorYearRoute() {
  const { year } = useParams()
  return <MotorRoute year={Number(year)} />
}

// lines uploaded in this browser join the site data before the first page is drawn
const ready = loadBatches().then(b => (Object.keys(DEPTS) as DeptKey[]).forEach(k => setRows(k, mergeUploads(seedRows(k), rowsFor(b, k)))))

ready.finally(() => createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <Routes>
        <Route index element={<Landing />} />
        <Route path="update" element={<UpdateData />} />
        {/* Motor service register: part of Electrical, with its own pages and data (nothing shared with the cost rows) */}
        <Route path="electrical/motor/year/:year/*" element={<MotorYearRoute />} />
        <Route path="electrical/motor/*" element={<MotorRoute />} />
        <Route path=":dept/year/:year/*" element={<DeptRoute />} />
        <Route path=":dept/*" element={<DeptRoute />} />
      </Routes>
    </HashRouter>
  </React.StrictMode>,
))
