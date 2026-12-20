"""Add new months to the site from the files in data-input/ - no other step needed.

    python scripts/update_data.py          (GitHub runs this by itself before every build)

data-input/electrical/*.xlsx   SAP cost-line export of the Electrical orders  (same layout as "raw data-electrical.xlsx")
data-input/mechanical/*.xlsx   SAP cost-line export of the Mechanical orders  (same layout as the "raw data" sheet of "mech data.xlsx")
data-input/motor/*.xlsx        the motor service register workbook (sheets 2024, 2025, 2026, ...)

What it does
  * SAP files: every line whose SAP document is not in the site yet is added to src/departments/<dept>/data.json.
    A file may hold only the new months (e.g. Nov-Dec) or the whole year again: lines already in the site are skipped,
    so nothing is counted twice. Only lines of the current data year (2026) are added; other years are reported.
  * Each new line is classified the same way as the lines already in the site:
      1. the same description is already in the site  -> copy its item, machine, category, purpose
      2. a very similar description (75% same words)  -> copy its category and purpose; machine from the name rules
      3. otherwise the department's name rules (the same rules used for the 2025 data)
  * Motor register: the newest workbook in data-input/motor is rebuilt with build_motor.py (all sheets), then the
    motor-vs-SAP payment check (build_recon.py) is run again.
  * The pages work out months, period labels, Jan-xx comparisons and savings bases from the data, so nothing else changes.

It stops with a clear message (and the site keeps its last good version) when a file is missing a column it needs.
"""
import ast, collections, datetime as dt, glob, json, os, re, subprocess, sys
from pathlib import Path
import openpyxl

HERE = Path(__file__).resolve().parent
APP = HERE.parent
INPUT = APP / 'data-input'
YEAR = 2026
EX = dt.date(1899, 12, 30)

REQUIRED = ['Document Number', 'Posting Date', 'Document Date', 'Period', 'Fiscal Year', 'Val.in rep.cur.', 'Total quantity',
            'Posted unit of meas.', 'Material', 'Material Description', 'Purchase order text', 'Vendor Name', 'Document type']
OPTIONAL = ['Posting row', 'Column1', 'Name', 'Machine', 'Purpose', 'Object', 'Exp Nature']

norm = lambda s: re.sub(r'\s+', ' ', str(s or '')).strip()
key = lambda s: re.sub(r'[^a-z0-9]+', ' ', str(s or '').lower()).strip()
tok = lambda s: {w for w in key(s).split() if len(w) > 1}


def excel_date(v):
    if v is None or v == '': return None
    if isinstance(v, dt.datetime): return v.date()
    if isinstance(v, dt.date): return v
    if isinstance(v, (int, float)): return EX + dt.timedelta(days=int(v))
    s = str(v).strip()
    for f in ('%d.%m.%Y', '%d-%m-%Y', '%d/%m/%Y', '%Y-%m-%d'):
        try: return dt.datetime.strptime(s, f).date()
        except ValueError: pass
    raise ValueError(f'cannot read the date "{s}"')


def read_sap(path):
    """rows of the first sheet that has the SAP header (the header may sit below a few title lines)"""
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    for ws in wb.worksheets:
        rows = ws.iter_rows(values_only=True)
        for n, r in enumerate(rows):
            if n > 15: break
            h = [norm(x) for x in r]
            if 'Document Number' in h and 'Val.in rep.cur.' in h:
                miss = [c for c in REQUIRED if c not in h]
                if miss:
                    sys.exit(f'STOP: {path.name}, sheet "{ws.title}" has no column {", ".join(miss)}. Export the SAP report with the same layout as before (see data-input/README.md).')
                out = []
                for r2 in rows:
                    if r2 and any(v not in (None, '') for v in r2):
                        row = {k: v for k, v in zip(h, r2) if k}
                        if str(row.get('Document Number') or '').strip().isdigit():   # notes / total lines have no document
                            out.append(row)
                return out
    sys.exit(f'STOP: {path.name} has no sheet with the SAP header ("Document Number", "Val.in rep.cur." ...).')


# ---------------------------------------------------------------- rule sets of each department
def electrical_rules():
    sys.path.insert(0, str(HERE))
    import build_electrical_2025 as E   # its main() only runs when called directly
    def classify(spare, desc, text):
        if not spare:
            cat, purpose = E.first(E.SERVICE, text) or ('Other service', 'Other service')
            item = (E.first(E.SERVICE_ITEM, text) or (None,))[0] or desc
            sub = ''
        else:
            hit = E.first(E.SPARE, text)
            cat, sub = hit if hit else ('Other Electrical Components', 'Not matched')
            purpose, item = E.SPARE_PURPOSE[cat], desc
        return dict(item=item, category=cat, subtype=sub, purpose=purpose), E.GENERAL['Spare' if spare else 'Service']
    machine = lambda text: (E.first(E.MACHINE, text) or (None,))[0]
    return classify, machine


def mechanical_rules():
    want = {'GEN_STOCK', 'GEN_MAINT', 'MACHINE', 'SPARE', 'SPARE2', 'SPARE_PURPOSE', 'SERVICE', 'ITEM_FIX', 'first'}
    tree = ast.parse((HERE / 'build_mechanical.py').read_text(encoding='utf-8'))
    keep = [n for n in tree.body if (isinstance(n, ast.Assign) and any(getattr(t, 'id', None) in want for t in n.targets))
            or (isinstance(n, ast.FunctionDef) and n.name in want)]
    R = {'re': re}
    exec(compile(ast.Module(body=keep, type_ignores=[]), 'build_mechanical.py (rules)', 'exec'), R)
    assert not (want - set(R)), f'rules not found in build_mechanical.py: {want - set(R)}'
    first = R['first']

    def classify(spare, desc, text):
        if spare:
            s = first(R['SPARE'], desc)
            if s and s[0] is None:  # a valve: which system is it?  (same rule as build_mechanical.py)
                if re.search(r'proportional|check valve|dcv,rd', desc, re.I): s = ('Hydraulics', 'Hydraulic valves, motors and gauges')
                elif re.search(r'solenoid|5/2|3/2|valve,sol|dcv|pinch|angle seat|switch,ds|inline slide|flow control|no/off|pneu', desc, re.I): s = ('Pneumatics', 'Solenoid valves, diaphragms and DCVs')
                else: s = ('Pipes, Valves and Fittings', 'Valves')
            s = s or first(R['SPARE2'], desc) or ('Workplace and General Items', 'Workplace, trolley and general items')
            cat, sub = s
            got = dict(item=desc, category=cat, subtype=sub, purpose=R['SPARE_PURPOSE'][cat])
        else:
            s = first(R['SERVICE'], desc)
            if s[1] == 'Other service': s = first(R['SERVICE'], text)
            fixed, cat, purpose = s
            item = fixed or desc
            fx = first(R['ITEM_FIX'], item)
            if fx and not fixed: item = fx[0]
            got = dict(item=item[:1].upper() + item[1:], category=cat, subtype='', purpose=purpose)
        return got, (R['GEN_STOCK'] if spare else R['GEN_MAINT'])
    machine = lambda text: (first(R['MACHINE'], text) or (None,))[0]
    return classify, machine


# ---------------------------------------------------------------- one department
def update_dept(dept, rules):
    files = sorted(p for p in (INPUT / dept).glob('*.xlsx') if not p.name.startswith('~$'))
    path = APP / 'src' / 'departments' / dept / 'data.json'
    data = json.load(open(path, encoding='utf-8'))
    if not files:
        print(f'{dept}: no file in data-input/{dept} - nothing to add'); return 0
    have_docs = {x['doc'] for x in data}
    by_desc = {}
    for x in data: by_desc.setdefault((x['type'], key(x['description'])), x)
    ref = [(tok(x['description']) | tok(x['item']), x) for x in data]
    classify, machine_of = rules()
    # vendor spelling already used on the site (the Electrical file is in capitals, Mechanical as in SAP)
    spell = {key(x['vendor']): x['vendor'] for x in data}
    caps = sum(x['vendor'] == x['vendor'].upper() for x in data) > 0.8 * len(data)
    vendor_of = lambda v: spell.get(key(v)) or (norm(v).upper() if caps else norm(v))
    # the file's Machine column: when a value always led to the same machine on the site, keep doing that
    col = collections.defaultdict(collections.Counter)
    for x in data:
        if x['machineInFile']: col[key(x['machineInFile'])][x['mission']] += 1
    col_map = {k: c.most_common(1)[0][0] for k, c in col.items() if c.most_common(1)[0][1] >= 0.8 * sum(c.values()) and sum(c.values()) >= 2}

    seen, new, other_year, already = set(), [], collections.Counter(), 0
    for f in files:
        for r in read_sap(f):
            doc = int(r['Document Number'])
            row_id = (doc, r.get('Posting row'), round(float(r['Val.in rep.cur.'] or 0), 2), norm(r.get('Material Description')), norm(r.get('Purchase order text')))
            if row_id in seen: continue          # the same line in two files
            seen.add(row_id)
            if int(r['Fiscal Year'] or 0) != YEAR: other_year[r['Fiscal Year']] += 1; continue
            if doc in have_docs: already += 1; continue
            new.append(r)

    added = []
    for r in sorted(new, key=lambda r: (excel_date(r['Posting Date']), int(r['Document Number']), r.get('Posting row') or 0)):
        amt = round(float(r['Val.in rep.cur.'] or 0), 2)
        qty = float(r['Total quantity'] or 0)
        spare = bool(r.get('Material'))
        typ = 'Spare' if spare else 'Service'
        desc = norm(r.get('Purchase order text')) or norm(r.get('Material Description')) or norm(r.get('Column1')) or norm(r.get('Name'))
        if spare and norm(r.get('Material Description')): desc = norm(r.get('Material Description'))
        name = norm(r.get('Name'))
        text = f'{desc} | {name}'
        adjust = str(r.get('Document type') or '') in ('RB', 'SD')

        same = by_desc.get((typ, key(desc)))
        if same:                                  # 1. seen before: classify it the same way
            got = {k: same[k] for k in ('item', 'category', 'subtype', 'purpose')}
            mission, how = same['mission'], 'same description'
        else:
            got, general = classify(spare, desc, text)
            mcol = norm(r.get('Machine'))
            machine = col_map.get(key(mcol)) or (machine_of(mcol) if mcol else None) or machine_of(text)
            t = tok(desc)
            sim, near = max(((len(t & a) / len(t | a), x) for a, x in ref if x['type'] == typ), key=lambda p: p[0], default=(0, None)) if t else (0, None)
            if near is not None and sim >= 0.75:   # 2. nearly the same: its category / purpose, machine from the name
                got.update({k: near[k] for k in ('category', 'subtype', 'purpose')})
                mission, how = machine or near['mission'], 'similar description'
            else:                                  # 3. name rules
                mission, how = machine or general, 'name rules'
        if adjust and qty == 0:
            got['category'], got['purpose'] = ('Billing Adjustments', 'Billing correction') if spare else ('Billing adjustment', 'Billing correction')
        pdate, ddate = excel_date(r['Posting Date']), excel_date(r['Document Date']) or excel_date(r['Posting Date'])
        nat = str(r.get('Exp Nature') or '').lower()
        real_qty = qty if (qty > 0 and amt > 0 and abs(qty - amt) > 1e-6 and not adjust) else 0.0
        row = {
            'date': pdate.isoformat(), 'docDate': ddate.isoformat(), 'lagDays': (pdate - ddate).days, 'month': int(r['Period']),
            'doc': int(r['Document Number']), 'vendor': vendor_of(r.get('Vendor Name')) if norm(r.get('Vendor Name')) else 'Accounting adjustment (no vendor)',
            'description': desc, 'item': got['item'], 'machineInFile': norm(r.get('Machine')) or name, 'mission': mission,
            'purpose': got['purpose'], 'purposeInFile': norm(r.get('Purpose')), 'quantity': qty, 'unit': norm(r.get('Posted unit of meas.')),
            'amount': amt, 'type': typ, 'category': got['category'], 'subtype': got['subtype'], 'verifiedOnline': '',
            'realQty': real_qty, 'realQtyAmount': amt if real_qty else 0.0, 'isReturn': 1 if amt < 0 else 0,
            'isPurchase': 1 if (amt > 0 and not adjust) else 0, 'firstTimeItemInDoc': 0, 'firstTimeCategoryInDoc': 0,
            'nature': 'One-time' if ('one time' in nat or r.get('Object') in (400063, 400064)) else 'Regular',
        }
        row['_how'] = how
        added.append(row)

    seen_i = {(x['doc'], x['item']) for x in data if x['firstTimeItemInDoc']}
    seen_c = {(x['doc'], x['category']) for x in data if x['firstTimeCategoryInDoc']}
    for o in added:
        ki, kc = (o['doc'], o['item']), (o['doc'], o['category'])
        if o['isPurchase'] and ki not in seen_i: o['firstTimeItemInDoc'] = 1; seen_i.add(ki)
        if o['isPurchase'] and kc not in seen_c: o['firstTimeCategoryInDoc'] = 1; seen_c.add(kc)

    how = collections.Counter(o.pop('_how') for o in added)
    months = collections.Counter(o['month'] for o in added)
    print(f'{dept}: {len(files)} file(s) · {len(added)} new lines added (Rs {sum(o["amount"] for o in added):,.0f}) · '
          f'{already} lines already in the site · months added {dict(sorted(months.items()))} · classified by {dict(how)}')
    if other_year: print(f'  note: {sum(other_year.values())} lines of other years were not added: {dict(other_year)} (the site shows {YEAR}).')
    unmatched = [o['description'] for o in added if o['subtype'] == 'Not matched']
    if unmatched: print(f'  {len(unmatched)} spare lines matched no rule (shown as "Other"): {unmatched[:10]}')
    if added:
        data = sorted(data + added, key=lambda x: (x['date'], x['doc']))
        json.dump(data, open(path, 'w', encoding='utf-8'), ensure_ascii=False)
    return len(added)


def update_motor():
    files = [p for p in (INPUT / 'motor').glob('*.xlsx') if not p.name.startswith('~$')]
    if not files:
        print('motor: no register in data-input/motor - motor pages unchanged'); return False
    # newest register = the one Excel saved last (the date inside the file; file times are all the same on GitHub)
    saved = lambda p: openpyxl.load_workbook(p, read_only=True).properties.modified or dt.datetime.min
    files.sort(key=saved)
    if len(files) > 1: print(f'motor: {len(files)} registers found, using the newest saved one')
    print(f'motor: rebuilding from {files[-1].name}')
    subprocess.run([sys.executable, str(HERE / 'build_motor.py'), str(files[-1])], check=True)
    return True


if __name__ == '__main__':
    n = update_dept('electrical', electrical_rules) + update_dept('mechanical', mechanical_rules)
    m = update_motor()
    if n or m:
        subprocess.run([sys.executable, str(HERE / 'build_recon.py')], check=True)
    print('done')
