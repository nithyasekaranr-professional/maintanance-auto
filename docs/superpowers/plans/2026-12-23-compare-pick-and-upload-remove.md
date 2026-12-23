# Compare pick + per-file remove Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Choose any two years on Compare; remove one uploaded file at a time.
**Architecture:** Pure helpers (tested) + thin UI changes. Compare keeps the viewed year as one side and takes the other from `?with=`.
**Tech Stack:** React 18, TypeScript, react-router 6 (HashRouter), vitest, IndexedDB.
**Spec:** docs/superpowers/specs/2026-12-23-compare-pick-and-upload-remove-design.md

## Global Constraints
- Only months both years have are compared. No year literals in source (automation guard test).
- Earlier year grey, later year coloured.

## Review Focus
- Viewed year is the oldest → default other year is the nearest later year, and the page still renders.
- `?with=` names a year not in the data, or the viewed year → falls back to the default.
- Removing a batch only changes its own department.
- Legacy per-department upload arrays still load (as "Earlier uploads").
- Same file uploaded twice → second batch empty, not stored.

### Task 1: Compare year choice
**Files:** Modify `src/lib/compare.ts`, `src/pages/Compare.tsx`, `src/main.tsx`, `src/components/Layout.tsx`; Test `src/lib/compare.test.ts`
- [ ] Tests: `otherYear([2025,2026,2027], 2027)` → 2026; `otherYear([2025,2026,2027], 2025)` → 2026; `otherYear(ys, 2027, 2025)` → 2025; `otherYear(ys, 2027, 2027)` → 2026; `otherYear(ys, 2027, 2019)` → 2026; `otherYear([2026], 2026)` → undefined; `orderPair(2025, 2027)` and `orderPair(2027, 2025)` → `[2025, 2027]`.
- [ ] Run, see them fail; implement; run, pass.
- [ ] Compare.tsx: other = view(k, otherYear(years, dept.year, ?with)); rows of the viewed year = header-filtered rows; months = commonMonths(header months, other.months); [older, newer] = orderPair; pass years to explainChange; two selects.
- [ ] main.tsx: compare route when years ≥ 2; Layout: "Compare" label when years ≥ 2.
- [ ] `npx vitest run`, `npx tsc --noEmit` pass; commit.

### Task 2: Upload batches
**Files:** Create `src/upload/batches.ts`, `src/upload/batches.test.ts`; Modify `src/upload/classify.ts`, `src/upload/store.ts`, `src/pages/UpdateData.tsx`, `src/upload/classify.test.ts`
- [ ] Tests: `fromLegacy({electrical: rows})` → one batch file "Earlier uploads", dept electrical; empty arrays → none. `rowsFor(batches,'electrical')` → only electrical rows, in order. `removeBatch(batches, id)` → left without it, and `reupload` lists later same-department batches whose `skippedDocs` hit the removed rows' documents (with how many lines). `toRows` returns `skippedDocs` for lines already on the site.
- [ ] Run, fail; implement; pass.
- [ ] store.ts: `loadBatches` (batches key + legacy keys merged, migrated once), `saveBatches`, `loadUploads(k)` = rowsFor; `clearUploads` unchanged.
- [ ] UpdateData: add() stores a batch; list with Remove (confirm naming file, lines, months, re-upload warning); Remove all (confirm).
- [ ] vitest, tsc, build pass; commit.

### Task 3: Check in the browser, push
- [ ] Dev server + Playwright: upload the two TEST files, remove one, check the numbers; Compare 2025 vs 2027.
- [ ] Push to main; check the deploy run and the live page.
