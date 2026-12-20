"""
One-time conversion: writes the 2025 and 2026 data already on the site (src/data/<dept>.json) as Excel files in the
site format (scripts/site_format.py), one file per department and year, into data-input/<dept>/.
From then on the site is built from those Excel files by scripts/build_data.py.

Usage:  python scripts/export_new_format.py
"""
import json, collections
from pathlib import Path
from site_format import write_workbook

APP = Path(__file__).resolve().parent.parent


def to_line(r, row_no):
    spare = r['type'] == 'Spare'
    adjust = r['isPurchase'] == 0 and r['amount'] > 0          # price-difference / adjustment line
    full = len(r['date']) == 10
    return {
        'Document Number': r['doc'], 'Posting Date': r['date'] if full else None, 'Document Date': r['docDate'] or None,
        'Period': r['month'], 'Fiscal Year': r['year'], 'Val.in rep.cur.': r['amount'], 'Total quantity': r['quantity'],
        'Posted unit of meas.': r['unit'] or None, 'Material': None, 'Material Description': r['description'] if spare else None,
        'Purchase order text': r['description'], 'Vendor Name': r['vendor'], 'Document type': 'RB' if adjust else 'WE',
        'Posting row': row_no, 'Column1': None, 'Name': None, 'Machine': r['machineInFile'] or None, 'Purpose': r['purposeInFile'] or None,
        'Object': None, 'Exp Nature': None,
        'Site Machine': r['mission'], 'Site Category': r['category'], 'Sub Category': r['subtype'] or None, 'Item Name': r['item'],
        'Site Purpose': r['purpose'], 'Cost Type': r['type'], 'Nature': r.get('nature') or 'Regular',
        'Equipment ID': r.get('equipment'), 'Man-days': r.get('manDays'), 'Verified Online': r['verifiedOnline'] or None,
    }


def lists_of(rows):
    return {'Site Machine': [r['mission'] for r in rows], 'Site Category': [r['category'] for r in rows], 'Site Purpose': [r['purpose'] for r in rows]}


if __name__ == '__main__':
    for dept in ['electrical', 'mechanical']:
        rows = json.load(open(APP / 'src' / 'data' / f'{dept}.json', encoding='utf-8'))
        out = APP / 'data-input' / dept
        out.mkdir(parents=True, exist_ok=True)
        by_year = collections.defaultdict(list)
        for r in rows:
            by_year[r['year']].append(r)
        for year, rs in sorted(by_year.items()):
            n = collections.Counter()
            lines = []
            for r in rs:
                n[r['doc']] += 1
                lines.append(to_line(r, n[r['doc']]))
            path = out / f'{dept}-{year}.xlsx'
            write_workbook(path, lines, lists_of(rows), f'{dept.title()} maintenance cost {year} - site format')
            print(f'{dept} {year}: {len(lines)} lines -> {path.relative_to(APP)}')
