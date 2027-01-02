import importlib.util
import pathlib
import tempfile
import unittest
import zipfile

ROOT = pathlib.Path(__file__).resolve().parents[1]

def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

class AIStudioPackageTests(unittest.TestCase):
    def test_generated_preview_package_passes_verifier(self):
        generator = load_module('prepare_ai_studio', ROOT / 'scripts/prepare-ai-studio.py')
        verifier = load_module('verify_ai_studio', ROOT / 'scripts/verify-ai-studio-package.py')
        with tempfile.TemporaryDirectory() as tmp:
            output = pathlib.Path(tmp) / 'preview.zip'
            files = generator.collect()
            self.assertGreaterEqual(len(files), 30)
            # Build the archive using the same public entry point.
            import subprocess, sys
            subprocess.run([sys.executable, str(ROOT / 'scripts/prepare-ai-studio.py'), str(output)], check=True)
            count, size = verifier.verify(output)
            self.assertGreaterEqual(count, 30)
            self.assertGreater(size, 10000)

    def test_preview_manifest_has_no_admin_sdk_or_cloud_mode(self):
        generator = load_module('prepare_ai_studio', ROOT / 'scripts/prepare-ai-studio.py')
        with tempfile.TemporaryDirectory() as tmp:
            output = pathlib.Path(tmp) / 'preview.zip'
            import subprocess, sys
            subprocess.run([sys.executable, str(ROOT / 'scripts/prepare-ai-studio.py'), str(output)], check=True)
            with zipfile.ZipFile(output) as archive:
                import json
                manifest = json.loads(archive.read('package.json'))
                self.assertNotIn('firebase-admin', manifest.get('dependencies', {}))
                self.assertNotIn('firebase-admin', manifest.get('optionalDependencies', {}))
                self.assertEqual(manifest['scripts']['start'], 'node src/preview-start.mjs')
                self.assertEqual(manifest['version'], '1.0.0-rc.17-dev')
                self.assertEqual(manifest['packageManager'], 'npm@10.9.2')
                self.assertEqual(manifest['dependencies'], {'firebase': '11.0.0', 'qrcode': '1.5.4'})

if __name__ == '__main__':
    unittest.main()
