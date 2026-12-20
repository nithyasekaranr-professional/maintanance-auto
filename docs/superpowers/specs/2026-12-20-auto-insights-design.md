# Maintenance Insights – automatic version (design)

Date: 2026-12-20 · Approved by the user ("run it") on the design given in chat.

## Intent
A second website, in its own folder (`maintenance-auto/`), with the same look and click-through workflow as
`maintenance-insights/`, holding **only the parts that update themselves from the data**. Purpose: show the team
head how far the maintenance analysis runs by itself when a new Excel (for example 2027) is uploaded, with no
code written. The current site stays untouched.

## Goals
- Same design: colours, theme switch, animated main page, header, menus, cards, charts, drawers.
- Same workflow and subdivision: Summary → Service / Spare / Machines / Months / Vendors / Manpower → click a bar →
  detail drawer (item, vendor, machine, month) → its bill lines.
- Years come from the data. A **year switch** lists every year present (2025, 2026, 2027 …); the newest is the default.
  No year is written in the code.
- **Compare** page: the viewed year against the year before it, same months only (the months both years have).
- Every sentence on a page is built from the data (or is a neutral label). No fixed advice or fixed claims.
- **2027 Excel format** section: download templates (Electrical, Mechanical) with drop-down columns.
- **Upload** section: (1) drop an Excel → analysed in the browser at once and kept in that browser;
  (2) "Publish for everyone": the GitHub folder route of the current site, with any year accepted.

## Non-goals / left out on purpose (not automatic)
- Savings page (fixed ideas, "why" texts, % ranges, methods), savings hints in drawers and compare explanations.
- The fixed repeat-servicing list (replaced by the list counted from the data, which already exists as code).
- The "2025 data" on/off option (replaced by the always-visible year switch).
- Fixed claims such as "Manpower is the single biggest lever": kept only when the data says so.

## Anti-goals
- Changing anything in `maintenance-insights/`.
- A number on screen that does not come from the data.
- Classifying uploaded lines silently wrong: lines the browser cannot classify are marked "not classified".

## Constraints
- Same stack as the current site (React 18, Vite, Tailwind, ECharts, react-router hash routes) so the code is reused.
- `dist/index.html` must still open by double-click (single classic script, already handled in vite.config.ts).
- The current GitHub repository is public: the upload page keeps the warning that uploaded files are visible.
- Browser upload must not need a server: Excel is read in the browser (SheetJS), stored in IndexedDB.

## Approaches considered
1. **Copy the current site and make it year-agnostic (picked).** Reuses every page, chart and rule; the work is
   removing frozen parts, turning "2025/2026" into "previous/viewed year", and adding upload + format pages.
2. Generic "any data" dashboard with column matching. Most flexible, but loses the department-specific pages
   (manpower, motor, purposes) the user wants to keep; much more new code.
3. Keep the current site and add an "automatic mode" flag. Mixes frozen and automatic parts in one site, which the
   user asked not to do.

## How it works
- **Data:** one file per department holding all years (`src/data/electrical.json`, `mechanical.json`); each row
  gets a `year` field. Seeded from the current site's 2025 and 2026 files. Motor register and payment check are
  copied as they are (they already hold years 2024–2026).
- **Department config** keeps the department-specific rules (machine groups, general groups, manpower purpose);
  everything year-related (months, period label, purpose tab, dates/billing lag, previous year) is worked out from
  the rows of the chosen year.
- **Routes:** `#/electrical/...` = newest year; `#/electrical/year/2025/...` = another year;
  `#/electrical/compare` = viewed year vs the year before. Same for Mechanical and Motor service.
- **Browser upload:** reads the SAP columns (same required columns as today) plus the optional 2027 columns
  (Site Machine, Site Category, Cost Type, Nature, Equipment ID, Man-days). Lines already present (same document)
  are skipped. Classification: the 2027 columns win; otherwise same description → same machine/category as before;
  otherwise a nearly-same description (≥ 75 % word overlap); otherwise "not classified" (general group).
  Uploaded lines are stored in the browser and merged at start; a "Remove uploaded data" button clears them.
- **Publish for everyone:** `scripts/update_data.py` (copy of the current one) accepts any year, writes `year`,
  reads the 2027 columns, and keeps the full name rules. `deploy.yml` runs it before the build, as today.
  The page shows the steps; the link to the GitHub upload folder comes from one setting (`src/site.ts`).
- **2027 format:** `scripts/make_format.py` builds `public/format-2027-electrical.xlsx` and
  `format-2027-mechanical.xlsx` (columns, an example row, drop-down lists taken from the current data, a guide sheet).

## Left to the builder
- Exact wording of labels; small layout choices inside the existing design.
- Which existing tests to keep (all that still apply) and new tests for: year model, browser classifier,
  Excel reader, update script with a 2027 file.
