"""
Writes the empty site-format templates the team fills for a new year (public/format-<dept>.xlsx):
the Data sheet with one example line, drop-down lists taken from the data already on the site, and the Guide.
Run after build_data.py (GitHub does both before every build), so the lists always hold the newest machines and categories.

Usage:  python scripts/make_format.py
"""
import json, collections
from pathlib import Path
from site_format import write_workbook
from export_new_format import lists_of, to_line

APP = Path(__file__).resolve().parent.parent

if __name__ == '__main__':
    for dept in ['electrical', 'mechanical']:
        rows = json.load(open(APP / 'src' / 'data' / f'{dept}.json', encoding='utf-8'))
        newest = max(r['year'] for r in rows)
        # the example: the most common kind of line of the newest year, written as a new year's line
        common = collections.Counter((r['mission'], r['category']) for r in rows if r['year'] == newest).most_common(1)[0][0]
        ex = dict(to_line(next(r for r in rows if (r['mission'], r['category']) == common and r['year'] == newest), 1))
        ex.update({'Fiscal Year': newest + 1, 'Document Number': 'EXAMPLE - replace with your lines'})
        for k in ('Posting Date', 'Document Date'):
            if ex[k]: ex[k] = f'{ex[k][8:10]}.{ex[k][5:7]}.{newest + 1}'
        path = APP / 'public' / f'format-{dept}.xlsx'
        write_workbook(path, [ex], lists_of(rows), f'{dept.title()} maintenance cost - site format (any year)')
        print(f'{dept}: template -> {path.relative_to(APP)} ({len(set(r["mission"] for r in rows))} machines, {len(set(r["category"] for r in rows))} categories in the lists)')
