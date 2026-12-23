# Compare: pick the two years · Uploads: remove one file

Approved in chat on 2026-12-23 ("yes build both changes and push").

## Why
- With three or more years (for example 2027 arriving), Compare only showed the viewed year against the year before it. People want to choose the pair, e.g. 2025 vs 2027.
- Several files can be uploaded in the browser, but "Remove uploaded data" wiped all of them. People want to remove one file and keep the rest.

## Goals
- Compare page: `Compare [year ▼] with [year ▼]`, any two years in the data. Default = the viewed year and the nearest earlier year (nearest later one when the viewed year is the oldest).
- The earlier of the two years is always grey, the later one coloured; every KPI, chart, table, drawer and explanation follows the chosen pair.
- Still only the months both years have (and the header month boxes still narrow it). Unequal months are never compared.
- Nav button reads "⇆ Compare" and shows whenever the data has 2+ years.
- Update page lists each upload: file, department, lines, months, date added, [Remove]. Remove asks first and names the file; "Remove all" also asks.
- Uploads made before this change appear as one entry "Earlier uploads" per department.
- If a later upload had lines skipped because they were already in the file being removed, the question says so and tells you to upload that later file again.

## Non-goals
- Motor service compare (it already shows all its years together).
- Comparing more than two years at once, or different month ranges per year.

## Approaches
1. **Chosen:** the first year is the viewed year (changing it moves to that year's Compare page, so the header month boxes keep working); the second year is a `?with=` value in the address. Small change, links can be shared.
2. Both years in the address, independent of the viewed year: the header month boxes would refer to a third year; confusing.
3. A free month range per year: breaks the never-compare-unequal-months rule.

Uploads: store a list of batches (one per file) in the same IndexedDB store; pure helpers do the list logic so it is unit-tested; the store stays thin.

## Builder's calls
- Pure helpers: `otherYear` / `orderPair` in `lib/compare.ts`; `upload/batches.ts` for the batch list; `toRows` also returns `skippedDocs`.
- `window.confirm` for the remove questions.

## Addendum (2026-12-23): three years
Asked in chat: "add 3-year compare in auto". An optional third box: `compare [2027] with [2026] and [— / 2025]` (`?and=`).
- Only the months all three years have are compared.
- The newest two years keep the "change" (newest vs the one before); the oldest year is shown alongside (lightest grey) with its own "Change on <oldest>" column, KPI line and drawer stat.
- Lists show things bought in the newest two years; things bought only in the oldest year are not listed (said under the chart).
- Changing the first year keeps the same three years; picking the third year as the second swaps them.
