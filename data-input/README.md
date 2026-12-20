# The data of the site

The site is built from the Excel files in these folders, every year, every time (`scripts/build_data.py`).
Nothing else holds data: add a file and the site shows it; remove a file and its lines are gone.

| Folder | Files |
|---|---|
| `electrical/` | Electrical cost lines, one file per year (`electrical-2025.xlsx`, `electrical-2026.xlsx`, then `electrical-2027.xlsx` ...) |
| `mechanical/` | Mechanical cost lines, the same way |
| `motor/` | The motor service register workbook (one sheet per year; the newest saved workbook is used) |

**Format:** the site format (template: `public/format-electrical.xlsx`, `public/format-mechanical.xlsx`, also on the site's
"Update data" page). It is the SAP cost-line export plus orange *site columns* (Site Machine, Site Category ...).
A plain SAP export also works: blank site columns are filled by the department's name rules.
2025 and 2026 were converted to this format from the earlier site data (`scripts/export_new_format.py`), line for line.

**A new year or new months:** add a file (or replace the year's file with a fuller one). Lines that appear twice are counted once.
The year switch, months, compare and drop-down lists follow the data by themselves.

**If the build stops** it names the file and the missing column; the site keeps its last version until the file is fixed.
