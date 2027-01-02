import pathlib, subprocess, sys, unittest
ROOT = pathlib.Path(__file__).resolve().parents[1]
class ExpertWorksheetTests(unittest.TestCase):
    def test_worksheet_matches_catalog(self):
        r = subprocess.run([sys.executable, '-I', str(ROOT/'scripts/expert-review-worksheet.py'), '--check'], capture_output=True, text=True)
        self.assertEqual(r.returncode, 0, r.stderr or r.stdout)
if __name__ == '__main__':
    unittest.main()
