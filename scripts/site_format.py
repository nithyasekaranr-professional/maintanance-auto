"""
The site's Excel format (used for every year: the 2025 and 2026 data were converted to it, and 2027 is typed in it).

= the SAP cost-line export columns + the "site" columns. When the site columns are filled they decide how a line is
shown (machine, category, purpose ...). When they are blank, scripts/build_data.py works them out with the
department's name rules, the same way as before.

Writes workbooks with three sheets: Data (one header row, then the lines), Lists (the drop-down values) and Guide.
"""
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter

SAP_REQUIRED = ['Document Number', 'Posting Date', 'Document Date', 'Period', 'Fiscal Year', 'Val.in rep.cur.', 'Total quantity',
                'Posted unit of meas.', 'Material', 'Material Description', 'Purchase order text', 'Vendor Name', 'Document type']
SAP_OPTIONAL = ['Posting row', 'Column1', 'Name', 'Machine', 'Purpose', 'Object', 'Exp Nature']
SITE = ['Site Machine', 'Site Category', 'Sub Category', 'Item Name', 'Site Purpose', 'Cost Type', 'Nature', 'Equipment ID', 'Man-days', 'Verified Online']
COLUMNS = SAP_REQUIRED + SAP_OPTIONAL + SITE

# column -> (needed?, what it does, example)
GUIDE = {
    'Document Number': ('Needed', 'SAP document of the posting. A document already on the site is never added twice.', '225785109'),
    'Posting Date': ('Needed column (value may be blank)', 'Date the cost was posted. Blank = only the month is known (no billing delay shown).', '31.01.2027'),
    'Document Date': ('Needed column (value may be blank)', 'Invoice / document date. Posting minus document date = billing delay.', '29.01.2027'),
    'Period': ('Needed', 'Month number 1-12. This decides the month on the site.', '1'),
    'Fiscal Year': ('Needed', 'Year of the posting. A new year appears on the site by itself.', '2027'),
    'Val.in rep.cur.': ('Needed', 'Amount in rupees. Minus = return / credit.', '547832'),
    'Total quantity': ('Needed', 'Quantity (used for unit cost). 0 or blank when not known.', '800'),
    'Posted unit of meas.': ('Needed', 'Unit (M, EA, DAY ...). DAY lines give manpower man-days.', 'M'),
    'Material': ('Needed column (value may be blank)', 'Material code. Filled = spare part, blank = service (unless Cost Type says otherwise).', '15002114'),
    'Material Description': ('Needed', 'Name of the spare part.', 'LAPP 18Cx1sqmm cable'),
    'Purchase order text': ('Needed', 'PO line text. For a service this is the description of the work.', 'LAPP 18Cx1sqmm cable'),
    'Vendor Name': ('Needed', 'Vendor / contractor.', 'SRI MEENAKSHI ELECTRICALS'),
    'Document type': ('Needed column (value may be blank)', 'SAP document type. RB / SD with quantity 0 = price-difference or adjustment line.', 'WE'),
    'Posting row': ('Helpful', 'Line number inside the document.', '1'),
    'Column1': ('Helpful', 'Extra description (used when the PO text is empty).', ''),
    'Name': ('Helpful', 'Header text of the document (invoice number, service name).', 'INV NUM:JGE/09/26-27'),
    'Machine': ('Helpful', 'Machine / area as typed in SAP (free text).', 'Jargal Batching'),
    'Purpose': ('Helpful', 'Purpose as typed in SAP (Project, Breakdown ...). Shown on the Purpose tab.', 'Breakdown'),
    'Object': ('Helpful', 'Order number. 400063 / 400064 = one-time order.', '400064'),
    'Exp Nature': ('Helpful', 'Regular or one time, as in SAP.', 'Electrical One time'),
    'Site Machine': ('Site column (drop-down)', 'Machine the cost belongs to on the site. Pick from the list; a new name is allowed and becomes a new machine.', 'Jargal furnace and batching'),
    'Site Category': ('Site column (drop-down)', 'Category on the site (Cables, Bearings, AMC ...).', 'Cables, Lugs and Glands'),
    'Sub Category': ('Site column', 'Finer group inside the category (spares).', 'Power cables'),
    'Item Name': ('Site column', 'Short, clean name of the item or job. Blank = the description.', 'LAPP 18C x 1 sqmm cable'),
    'Site Purpose': ('Site column (drop-down)', 'What the cost was for (manpower, AMC, repair ...). Blank = the usual purpose of the category.', 'Cables and wiring'),
    'Cost Type': ('Site column (drop-down)', 'Service or Spare. Blank = from the Material column.', 'Spare'),
    'Nature': ('Site column (drop-down)', 'Regular or One-time. Blank = from Exp Nature / Object.', 'Regular'),
    'Equipment ID': ('Site column', 'Tag of the motor / pump / machine (for exact repeat counting).', 'PUMP-07'),
    'Man-days': ('Site column', 'Man-days billed on a manpower line.', '26'),
    'Verified Online': ('Site column', 'Note when the item was checked online (shown in the item details).', 'Yes - OEM part'),
}

DARK, LIGHT, SITE_FILL = PatternFill('solid', fgColor='1F3A6E'), PatternFill('solid', fgColor='6F8CC4'), PatternFill('solid', fgColor='E8862A')


def write_workbook(path, rows, lists, title):
    """rows: list of dicts keyed by COLUMNS. lists: {'Site Machine': [...], 'Site Category': [...], 'Site Purpose': [...]}"""
    wb = Workbook()
    ws = wb.active
    ws.title = 'Data'
    ws.append(COLUMNS)
    for i, c in enumerate(COLUMNS, 1):
        cell = ws.cell(row=1, column=i)
        cell.font = Font(bold=True, color='FFFFFF')
        cell.fill = SITE_FILL if c in SITE else DARK if c in SAP_REQUIRED else LIGHT
        cell.alignment = Alignment(wrap_text=True, vertical='center')
        ws.column_dimensions[get_column_letter(i)].width = 30 if c in ('Material Description', 'Purchase order text', 'Site Machine', 'Item Name', 'Site Category', 'Site Purpose') else 15
    for r in rows:
        ws.append([r.get(c) for c in COLUMNS])
    ws.freeze_panes = 'B2'

    ls = wb.create_sheet('Lists')
    fixed = {'Cost Type': ['Service', 'Spare'], 'Nature': ['Regular', 'One-time']}
    all_lists = {**{k: sorted(set(v)) for k, v in lists.items()}, **fixed}
    last = max(len(rows) + 2000, 2000)
    for j, (name, values) in enumerate(all_lists.items(), 1):
        ls.cell(row=1, column=j, value=name).font = Font(bold=True)
        for i, v in enumerate(values, 2):
            ls.cell(row=i, column=j, value=v)
        col = get_column_letter(j)
        dv = DataValidation(type='list', formula1=f"=Lists!${col}$2:${col}${len(values) + 1}", allow_blank=True,
                            showErrorMessage=name in fixed, errorStyle='stop' if name in fixed else 'information')
        dv.error = 'Pick a value from the list.'
        ws.add_data_validation(dv)
        dc = get_column_letter(COLUMNS.index(name) + 1)
        dv.add(f'{dc}2:{dc}{last}')
        ls.column_dimensions[col].width = 42

    g = wb.create_sheet('Guide')
    g.append([title])
    g['A1'].font = Font(bold=True, size=14)
    g.append(['One row per SAP cost line. Keep the column names exactly as in the Data sheet (the order does not matter).'])
    g.append(['Dark blue = needed, light blue = helpful, orange = site columns: fill them from the drop-downs and the site uses them as they are.'])
    g.append([])
    g.append(['Column', 'Needed?', 'What it does', 'Example'])
    for c in g[5]:
        c.font = Font(bold=True)
    for c in COLUMNS:
        g.append([c, *GUIDE[c]])
    for col, w in zip('ABCD', (24, 32, 90, 30)):
        g.column_dimensions[col].width = w
    wb.save(path)
