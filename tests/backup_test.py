import pathlib, tempfile, unittest, sys
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'scripts'))
from backup import transfer
class BackupTests(unittest.TestCase):
    def test_roundtrip_and_tamper(self):
        with tempfile.TemporaryDirectory() as t:
            p=pathlib.Path(t); s=p/'source'; s.mkdir(); (s/'case.json').write_text('{}')
            self.assertEqual(transfer(s,p/'backup'),1)
            self.assertEqual(transfer(p/'backup',p/'restore',True),1)
            self.assertEqual((p/'restore'/'case.json').read_text(),'{}')
            with self.assertRaises(ValueError): transfer(p/'backup',p/'restore',True)
            (p/'backup'/'content'/'case.json').write_text('{"changed":true}')
            with self.assertRaises(ValueError): transfer(p/'backup',p/'bad',True)
            self.assertFalse((p/'bad').exists())
    def test_symlink(self):
        with tempfile.TemporaryDirectory() as t:
            p=pathlib.Path(t); s=p/'source'; s.mkdir(); (s/'link.json').symlink_to('/etc/passwd')
            with self.assertRaises(ValueError): transfer(s,p/'backup')
