# Add new months to the site

Upload an Excel file into the right folder. GitHub then updates the site by itself in about 3 minutes; nothing else is needed.

| Folder | What to upload |
|---|---|
| `electrical/` | SAP cost-line export of the Electrical orders (400031 / 400064) |
| `mechanical/` | SAP cost-line export of the Mechanical orders (400029 / 400063) |
| `motor/` | The motor service register workbook (one sheet per year) |

**How to upload:** open the folder on GitHub > **Add file** > **Upload files** > drag the `.xlsx` in > **Commit changes**.
The site also has a page for this: main page > **Update data**.

**Format:** see `public/data-upload-format.xlsx` (also downloadable from the Update data page).
Keep only the columns listed there and delete the others (for example *User Name*): **this repository is public, so anyone can open the files here.**

**What happens**
* SAP files may hold only the new months or the whole year again: lines already on the site are skipped, so nothing is counted twice. Only 2026 lines are added.
* New lines are classified like the ones already on the site (same description → same machine and category; otherwise the department's name rules).
* Months, period labels, the 2025 comparison and the savings amounts follow the data.
* The motor register replaces the old one, and the motor-vs-SAP payment check is run again.

**If it fails** (red cross under GitHub > Actions) the site keeps its last version. Open the run to read the reason, fix the file and upload it again.
Run it on a computer with `python scripts/update_data.py` (needs `pip install openpyxl`).
