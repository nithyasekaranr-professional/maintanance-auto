"""Checks the data builder:  python -m unittest scripts/test_build_data.py  (from the project folder)"""
import json, shutil, sys, tempfile, unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import build_data as B  # noqa: E402
from site_format import write_workbook  # noqa: E402

APP = HERE.parent


def sap(doc, desc, year=2027, month=1, amount=1000.0, material=None, **site):
    return {'Document Number': doc, 'Posting Date': f'20.0{month}.{year}', 'Document Date': f'15.0{month}.{year}', 'Period': month,
            'Fiscal Year': year, 'Val.in rep.cur.': amount, 'Total quantity': 2, 'Posted unit of meas.': 'EA', 'Material': material,
            'Material Description': desc if material else None, 'Purchase order text': desc, 'Vendor Name': 'New Vendor',
            'Document type': 'WE', 'Posting row': 1, **site}


class RoundTrip(unittest.TestCase):
    """The site is built from the Excel files: building them again gives back the data the site had."""

    def check(self, dept, rules):
        before = json.load(open(APP / 'src' / 'data' / f'{dept}.json', encoding='utf-8'))
        with tempfile.TemporaryDirectory() as t:
            after = B.build_dept(dept, rules, out_path=Path(t) / 'out.json')
        self.assertEqual(len(after), len(before))
        diffs = [(i, k, b.get(k), a.get(k)) for i, (b, a) in enumerate(zip(before, after)) for k in set(b) | set(a) if b.get(k) != a.get(k)]
        self.assertEqual(diffs[:10], [])

    def test_electrical(self): self.check('electrical', B.electrical_rules)
    def test_mechanical(self): self.check('mechanical', B.mechanical_rules)


class NewYear(unittest.TestCase):
    """A 2027 file (site columns blank or filled) adds the year 2027; the same file twice adds nothing twice."""

    def test_2027(self):
        with tempfile.TemporaryDirectory() as t:
            d = Path(t)
            shutil.copy(APP / 'data-input' / 'electrical' / 'electrical-2026.xlsx', d)
            lines = [sap(990000001, 'Zqx unknown widget 77', material=15000001),
                     sap(990000002, 'Monthly manpower charges', **{'Site Machine': 'Plant-wide manpower', 'Site Category': 'Manpower', 'Cost Type': 'Service', 'Man-days': 26})]
            write_workbook(d / 'electrical-2027.xlsx', lines, {'Site Machine': [], 'Site Category': [], 'Site Purpose': []}, 'test')
            shutil.copy(d / 'electrical-2027.xlsx', d / 'electrical-2027-again.xlsx')
            rows = B.build_dept('electrical', B.electrical_rules, input_dir=d, out_path=d / 'out.json')
        new = [r for r in rows if r['year'] == 2027]
        self.assertEqual(len(new), 2)
        self.assertEqual(new[0]['month'], 1)
        self.assertEqual(new[0]['type'], 'Spare')
        self.assertTrue(new[0]['category'])              # name rules gave it a category
        self.assertEqual((new[1]['mission'], new[1]['category'], new[1]['manDays']), ('Plant-wide manpower', 'Manpower', 26.0))

    def test_no_files_stops(self):
        with tempfile.TemporaryDirectory() as t, self.assertRaises(SystemExit):
            B.build_dept('electrical', B.electrical_rules, input_dir=t, out_path=Path(t) / 'out.json')


if __name__ == '__main__':
    unittest.main()
