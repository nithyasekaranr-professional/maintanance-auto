# Maintenance Insights – automatic version: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A copy of the maintenance site in `maintenance-auto/` that keeps only data-driven parts, works for any year in the data, and adds a 2027 Excel format page and an upload page.

**Architecture:** Copy `maintenance-insights/` (no node_modules, dist, .git, data-input files). Replace the fixed-year department objects with views built from rows that carry a `year`. Uploaded Excel is read in the browser (SheetJS), classified against the existing rows, stored in IndexedDB and merged before the first render. The GitHub route (`scripts/update_data.py` + deploy.yml) stays, without the year limit.

**Tech Stack:** React 18, TypeScript, Vite 5, Tailwind 3, ECharts 6, react-router 6 (hash), vitest; SheetJS `xlsx` 0.20.3 (CDN tarball); Python 3 + openpyxl for scripts.

**Spec:** `docs/superpowers/specs/2026-12-20-auto-insights-design.md`

## Global Constraints
- `maintenance-insights/` is never modified.
- No year literal (2024–2027) in `src/` outside tests, comments and the motor/date-repair Python script.
- No sentence on a page states a fact that is not computed from the rows (no plan.json, no hints, no fixed advice).
- `npm run build` output must open from the folder (keep vite.config.ts as it is).
- Required SAP columns stay exactly: Document Number, Posting Date, Document Date, Period, Fiscal Year, Val.in rep.cur., Total quantity, Posted unit of meas., Material, Material Description, Purchase order text, Vendor Name, Document type.
- 2027 columns (optional, win over rules when filled): `Site Machine`, `Site Category`, `Cost Type` (Service/Spare), `Nature` (Regular/One-time), `Equipment ID`, `Man-days`.

## Review Focus
- A 2027 file with only January: newest year = 2027 with one month; Compare uses Jan only for both years.
- The same SAP file uploaded twice (or a full-year file after a partial one): no line counted twice.
- An upload with a missing required column: clear message naming the column; nothing stored.
- A year with no Purpose column / no dates (2025 files): Purpose tab and billing-lag parts hidden for that year only.
- Removing uploaded data returns the site to the seeded data exactly.

---

### Task 1: Scaffold the copy and strip the frozen parts
**Files:** create `maintenance-auto/` from the copy; delete `src/pages/Savings.tsx`, `src/lib/livePlan.ts(+test)`, `src/departments/*/plan.json`, `src/motor/recon*`, `src/motor/ReconPanel.tsx`, `scripts/build_recon.py`, `src/lib/compare.ts` option part.
- [ ] Copy; `npm install`; add `xlsx` from `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`.
- [ ] Remove `savingHint` and every caller (Drawers AboutCard hint, describeItem.hint, compareExplain action from hints, RepeatServicing hint/advice), Savings route/link, recon panel in motor Vendors.
- [ ] `RepeatServicing` reads the computed list (`repeatServicing(rows, generalMissions)` moved to `src/lib/repeat.ts`).
- [ ] Summary tile 6 caption: "biggest lever" only when manpower is the largest service purpose.
- [ ] Run `npx vitest run` and `npm run build`: pass (drop tests of deleted code only).

### Task 2: Year-aware data model
**Files:** create `src/data/electrical.json`, `src/data/mechanical.json` (seed = 2025 + 2026 rows with `year`), `src/lib/years.ts`, test `src/lib/years.test.ts`; modify `src/departments/*`, `src/lib/metrics.ts` (Row gets `year: number`, optional `equipment?: string`, `manDays?: number`, `unclassified?: boolean`).
**Interfaces (produces):**
- `yearsIn(rows: Row[]): number[]` (ascending)
- `view(key: DeptKey, year?: number): DeptConfig` – rows of that year; `months`, `period`, `purposeTab` (any `purposeInFile`), `noDates` (no `date`), `prev` = view of year−1 when present; `base` = `/key` for newest year else `/key/year/<y>`.
- `setRows(key: DeptKey, rows: Row[])` – replaces the department's rows (used by uploads).
- Tests: `yearsIn` sorts unique; `view('electrical')` is the newest year; a 2027 row makes 2027 the newest and 2026 its `prev`; `purposeTab` false for a year without purposes.

### Task 3: Routes, header year switch, Compare for any two years
**Files:** modify `src/main.tsx`, `src/components/Layout.tsx`, `src/pages/Compare.tsx`, `src/lib/compareExplain.ts`, `src/pages/Landing.tsx`, `src/index.css`.
- Routes: `:dept/year/:year/*`, `:dept/*`; compare at `/:dept/compare` (newest vs previous) and `/:dept/year/:y/compare`.
- Header: year segment listing `yearsIn` (newest first); "Compare" link when `prev` exists, label `"<prev> vs <year>"`.
- Compare: every "2025"/"2026" label → `prev.year`/`dept.year`; months = months of the viewed year that the previous year also has.
- [ ] `grep -rnE "202[4-7]" src --include=*.tsx --include=*.ts | grep -v test` → only comments.

### Task 4: Motor service for any year
**Files:** modify `src/motor/model.ts`, `context.tsx`, `MotorApp.tsx`, `compareDetail.tsx`, `pages/Compare.tsx`, `detail.tsx`; delete `prev.ts`.
- `YEARS` = years in the data, newest first; `CURRENT` = newest; `LIKE_MONTHS` = months present in every year compared; year switch always shown; compare years = all years in the data.
- [ ] Existing motor tests updated to these names pass.

### Task 5: Browser upload
**Files:** create `src/upload/readExcel.ts`, `src/upload/sap.ts`, `src/upload/classify.ts`, `src/upload/store.ts`, `src/pages/Upload.tsx`, tests `src/upload/sap.test.ts`, `classify.test.ts`.
**Interfaces:**
- `readSheets(buf: ArrayBuffer): unknown[][][]` (SheetJS, raw values, dates as Date)
- `parseSap(table: unknown[][]): { rows: Record<string, unknown>[]; missing: string[] }` – header may sit in the first 15 rows.
- `toRows(sap, existing: Row[]): { added: Row[]; skipped: number; byHow: Record<string, number> }` – same mapping as `update_data.py`; dedupe by document number already present; 2027 columns win; then same description; then ≥0.75 word overlap; else `unclassified: true`, mission = department's general group, category `Not classified`.
- `store.load(): Promise<Record<DeptKey, Row[]>>`, `store.save(key, rows)`, `store.clear()`.
- Tests: missing column reported by name; second upload of the same rows adds 0; a row with `Site Machine` uses it; same-description row copies category and machine; unknown row is `unclassified`; `Fiscal Year` 2027 gives `year: 2027`.
- Upload page: department picker, drop zone, result summary (lines added, skipped, by how, years/months added, not-classified list), "Remove uploaded data", and the "Publish for everyone" steps (GitHub folder link from `src/site.ts`, public-repo warning).
- `main.tsx`: `await store.load()` then `setRows` before render.

### Task 6: 2027 Excel format
**Files:** create `scripts/make_format.py`, `public/format-2027-electrical.xlsx`, `public/format-2027-mechanical.xlsx`, `src/pages/Format.tsx`.
- Sheets: "Data" (required + helpful + 2027 columns, one example row, drop-downs via data validation from "Lists"), "Lists" (machines, categories from the data, Service/Spare, Regular/One-time), "Guide".
- Format page: column table (name, needed?, what it does, example), download buttons, link to Upload.
- [ ] Open each file with openpyxl: validations present; Data header equals the column list.

### Task 7: GitHub route for any year
**Files:** modify `scripts/update_data.py`, `.github/workflows/deploy.yml`, `data-input/README.md`; test `scripts/test_update_data.py`.
- Remove the `YEAR` filter; `year` = Fiscal Year; write to `src/data/<dept>.json`; read 2027 columns (win over rules); drop the recon step.
- [ ] Test: a 2027 workbook in a temp input dir adds lines with `year: 2027`; running twice adds 0.

### Task 8: End-to-end check
- [ ] `npx vitest run`, `npm run build` pass.
- [ ] In the browser (dev server): landing → Electrical → year switch shows 2025/2026; upload a 2027 test file → 2027 appears as newest, Compare "2026 vs 2027" opens; remove uploaded data → back to 2026.
