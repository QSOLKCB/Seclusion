"""Keep the static entry points and current documentation in sync with the package."""
import json
from pathlib import Path
import re
import unittest


ROOT = Path(__file__).resolve().parents[1]


class ReleaseMetadataTests(unittest.TestCase):
    def test_current_version(self):
        version = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))['version']
        self.assertRegex(version, r'^\d+\.\d+\.\d+$')
        for name in ('index.html', 'shift/index.html', 'README.md', 'ROADMAP.md', 'ROADMAP-V2.md'):
            with self.subTest(path=name):
                text = (ROOT / name).read_text(encoding='utf-8')
                if name.endswith('.html'):
                    titles = re.findall(r'<title>(.*?)</title>', text, re.DOTALL)
                    self.assertEqual(len(titles), 1)
                    text = titles[0]
                    self.assertNotIn('candidate', text.lower())
                # The first version identifies the build. Later versions document history.
                match = re.search(r'\bv(\d+\.\d+\.\d+)\b', text)
                self.assertIsNotNone(match)
                self.assertEqual(match.group(1), version)
