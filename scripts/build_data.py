"""Build the site data from the Excel files in data-input/ - every year, every time.

    python scripts/build_data.py          (GitHub runs this by itself before every build)

data-input/electrical/*.xlsx   Electrical cost lines in the site format (scripts/site_format.py) or the plain SAP export
data-input/mechanical/*.xlsx   Mechanical cost lines, same
data-input/motor/*.xlsx        the motor service register workbook (one sheet per year)

What it does
  * Reads every file of a department (any year), skips a line seen twice, and writes src/data/<dept>.json.
    Each line keeps its Fiscal Year, so a 2027 file adds the year 2027 to the site by itself.
  * When the site columns (Site Machine, Site Category ...) are filled, they are used as they are.
    When they are blank, the line is classified like the lines already built:
      1. the same description already built       -> same item, machine, category, purpose
      2. a very similar description (75% same words) -> same category and purpose; machine from the name rules
      3. otherwise the department's name rules
  * Motor register: the newest workbook in data-input/motor is rebuilt with build_motor.py (all sheets).

It stops with a clear message (and the site keeps its last good version) when a file is missing a column it needs.
"""
import ast, collections, datetime as dt, glob, json, os, re, subprocess, sys
from pathlib import Path
import openpyxl

HERE = Path(__file__).resolve().parent
APP = HERE.parent
INPUT = APP / 'data-input'
EX = dt.date(1899, 12, 30)

sys.path.insert(0, str(HERE))
from site_format import SAP_REQUIRED as REQUIRED, SAP_OPTIONAL as OPTIONAL, SITE  # noqa: E402

norm = lambda s: re.sub(r'\s+', ' ', str(s or '')).strip()
txt = lambda s: str(s or '').strip()          # text kept as typed (inner spaces too)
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
    try:
        return _read_sap(wb, path)
    finally:
        wb.close()                               # read-only workbooks keep the file open until closed


def _read_sap(wb, path):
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
# Electrical keeps the quantity of a return line (negative) for unit costs; Mechanical counts returns without a quantity.
RETURN_QTY = {'electrical': True, 'mechanical': False}


def line_of(r, got, mission, how, adjust, year, return_qty=True):
    """one site row from one Excel line (got = item/category/subtype/purpose)"""
    amt = round(float(r['Val.in rep.cur.'] or 0), 2)
    qty = float(r['Total quantity'] or 0)
    spare = got['type'] == 'Spare'
    pdate, ddate = excel_date(r.get('Posting Date')), excel_date(r.get('Document Date'))
    month = int(r['Period'])
    ddate = ddate or pdate
    nat = norm(r.get('Nature')) or norm(r.get('Exp Nature'))
    # a real quantity: same sign as the amount (returns are negative), and not just the amount typed again
    real_qty = qty if (qty != 0 and amt != 0 and (qty > 0) == (amt > 0) and abs(qty - amt) >= 1 and not adjust and (amt > 0 or return_qty)) else 0.0
    row = {
        'year': year, 'date': pdate.isoformat() if pdate else f'{year}-{month:02d}', 'docDate': ddate.isoformat() if ddate else '',
        'lagDays': (pdate - ddate).days if pdate and ddate else 0, 'month': month,
        'doc': int(r['Document Number']), 'vendor': txt(r.get('Vendor Name')) or 'Accounting adjustment (no vendor)',
        'description': got['description'], 'item': got['item'], 'machineInFile': norm(r.get('Machine')) or norm(r.get('Name')), 'mission': mission,
        'purpose': got['purpose'], 'purposeInFile': norm(r.get('Purpose')), 'quantity': qty, 'unit': norm(r.get('Posted unit of meas.')),
        'amount': amt, 'type': got['type'], 'category': got['category'], 'subtype': got['subtype'], 'verifiedOnline': norm(r.get('Verified Online')),
        'realQty': real_qty, 'realQtyAmount': amt if real_qty else 0.0, 'isReturn': 1 if amt < 0 else 0,
        'isPurchase': 1 if (amt > 0 and not adjust) else 0, 'firstTimeItemInDoc': 0, 'firstTimeCategoryInDoc': 0,
        'nature': 'One-time' if (re.search(r'one.?time', nat, re.I) or r.get('Object') in (400063, 400064)) else 'Regular',
    }
    if norm(r.get('Equipment ID')): row['equipment'] = norm(r.get('Equipment ID'))
    if norm(r.get('Man-days')): row['manDays'] = float(r['Man-days'])
    row['_how'] = how
    return row


def build_dept(dept, rules, input_dir=None, out_path=None):
    """Every line of every file in data-input/<dept> -> src/data/<dept>.json. Returns the rows."""
    input_dir = Path(input_dir or INPUT / dept)
    out_path = Path(out_path or APP / 'src' / 'data' / f'{dept}.json')
    files = sorted(p for p in input_dir.glob('*.xlsx') if not p.name.startswith('~$'))
    if not files:
        sys.exit(f'STOP: no Excel file in {input_dir}. The site is built from these files - put the data back and run again.')
    seen, lines = set(), []
    for f in files:
        for r in read_sap(f):
            row_id = (int(r['Document Number']), r.get('Posting row'), round(float(r['Val.in rep.cur.'] or 0), 2),
                      norm(r.get('Material Description')), norm(r.get('Purchase order text')))
            if row_id in seen: continue          # the same line in two files
            seen.add(row_id)
            lines.append(r)

    classify, machine_of = rules()
    def desc_of(r, spare):
        d = txt(r.get('Purchase order text')) or txt(r.get('Material Description')) or txt(r.get('Column1')) or txt(r.get('Name'))
        if spare and txt(r.get('Material Description')): d = txt(r.get('Material Description'))
        return d
    def spare_of(r):
        t = norm(r.get('Cost Type'))
        return t.lower().startswith('spare') if t else bool(r.get('Material'))

    built, by_desc, ref, purpose_of = [], {}, [], collections.defaultdict(collections.Counter)
    # 1. lines whose site columns say where they belong: used as they are
    rest = []
    for i, r in enumerate(lines):
        r['_i'] = i
        spare = spare_of(r)
        cat, machine = norm(r.get('Site Category')), norm(r.get('Site Machine'))
        if not cat or not machine:
            rest.append(r); continue
        desc = desc_of(r, spare)
        got = dict(description=desc, item=txt(r.get('Item Name')) or desc, category=cat, subtype=norm(r.get('Sub Category')),
                   purpose=norm(r.get('Site Purpose')), type='Spare' if spare else 'Service')
        x = line_of(r, got, machine, 'site columns', str(r.get('Document type') or '') in ('RB', 'SD') and float(r['Total quantity'] or 0) == 0, int(r['Fiscal Year']), RETURN_QTY.get(dept, True))
        x['_i'] = i
        built.append(x)
    for x in built:
        by_desc.setdefault((x['type'], key(x['description'])), x)
        ref.append((tok(x['description']) | tok(x['item']), x))
        purpose_of[x['category']][x['purpose']] += 1
    col = collections.defaultdict(collections.Counter)
    for x in built:
        if x['machineInFile']: col[key(x['machineInFile'])][x['mission']] += 1
    col_map = {k: c.most_common(1)[0][0] for k, c in col.items() if c.most_common(1)[0][1] >= 0.8 * sum(c.values()) and sum(c.values()) >= 2}
    spell = {key(x['vendor']): x['vendor'] for x in built}

    # 2. the other lines: same description -> similar description -> name rules; a filled site column still wins
    for r in rest:
        spare = spare_of(r)
        typ = 'Spare' if spare else 'Service'
        desc = desc_of(r, spare)
        text = f'{desc} | {norm(r.get("Name"))}'
        adjust = str(r.get('Document type') or '') in ('RB', 'SD')
        same = by_desc.get((typ, key(desc)))
        if same:
            got = {k: same[k] for k in ('item', 'category', 'subtype', 'purpose')}
            mission, how = same['mission'], 'same description'
        else:
            got, general = classify(spare, desc, text)
            mcol = norm(r.get('Machine'))
            machine = col_map.get(key(mcol)) or (machine_of(mcol) if mcol else None) or machine_of(text)
            t = tok(desc)
            sim, near = max(((len(t & a) / len(t | a), x) for a, x in ref if x['type'] == typ), key=lambda p: p[0], default=(0, None)) if t else (0, None)
            if near is not None and sim >= 0.75:
                got.update({k: near[k] for k in ('category', 'subtype', 'purpose')})
                mission, how = machine or near['mission'], 'similar description'
            else:
                mission, how = machine or general, 'name rules'
        if norm(r.get('Site Category')):
            c = norm(r.get('Site Category'))
            got.update(category=c, subtype=norm(r.get('Sub Category')), purpose=norm(r.get('Site Purpose')) or (purpose_of[c].most_common(1)[0][0] if purpose_of[c] else c))
        if norm(r.get('Site Machine')): mission = norm(r.get('Site Machine'))
        if txt(r.get('Item Name')): got['item'] = txt(r.get('Item Name'))
        if adjust and float(r['Total quantity'] or 0) == 0:
            got['category'], got['purpose'] = ('Billing Adjustments', 'Billing correction') if spare else ('Billing adjustment', 'Billing correction')
        got.update(description=desc, type=typ)
        if norm(r.get('Vendor Name')): r['Vendor Name'] = spell.get(key(r['Vendor Name'])) or norm(r['Vendor Name'])
        x = line_of(r, got, mission, how, adjust, int(r['Fiscal Year']), RETURN_QTY.get(dept, True))
        x['_i'] = r['_i']
        built.append(x)
        by_desc.setdefault((typ, key(desc)), x)

    # keep the order of the files (year by year, as typed), and mark the first line of an item / category in a document
    built.sort(key=lambda x: x['_i'])
    for x in built: x.pop('_i')
    seen_i, seen_c = set(), set()
    for x in built:
        ki, kc = (x['doc'], x['item']), (x['doc'], x['category'])
        if x['isPurchase'] and ki not in seen_i: x['firstTimeItemInDoc'] = 1; seen_i.add(ki)
        if x['isPurchase'] and kc not in seen_c: x['firstTimeCategoryInDoc'] = 1; seen_c.add(kc)
    how = collections.Counter(x.pop('_how') for x in built)
    years = collections.Counter(x['year'] for x in built)
    print(f'{dept}: {len(files)} file(s) · {len(built)} lines (Rs {sum(x["amount"] for x in built):,.0f}) · years {dict(sorted(years.items()))} · classified by {dict(how)}')
    unmatched = [x['description'] for x in built if x['subtype'] == 'Not matched']
    if unmatched: print(f'  {len(unmatched)} spare lines matched no rule (shown as "Other"): {unmatched[:10]}')
    out_path.parent.mkdir(parents=True, exist_ok=True)
    json.dump(built, open(out_path, 'w', encoding='utf-8'), ensure_ascii=False)
    return built


def build_motor():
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
    build_dept('electrical', electrical_rules)
    build_dept('mechanical', mechanical_rules)
    build_motor()
    print('done')
