#!/usr/bin/env python3
"""Regression cases for generated-site URL resolution, without dependencies."""

import importlib.util
from pathlib import Path
import sys
import tempfile
import unittest

spec = importlib.util.spec_from_file_location("check_site", Path(__file__).with_name("check-site.py"))
checker = importlib.util.module_from_spec(spec)
sys.modules[spec.name] = checker
spec.loader.exec_module(checker)


class SiteLinksTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)

    def write(self, path, content=""):
        target = self.root / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content, encoding="utf-8")

    def test_pretty_routes_absolute_links_encoded_fragments_and_assets(self):
        self.write("index.html", '<a href="https://example.test/papers/?year=2026#caf%C3%A9">Paper</a>')
        self.write("papers/index.html", '<h1 id="café">Paper</h1><a href="../">Home</a>'
                   '<img src="../images/photo.jpg" srcset="../images/photo.jpg 1x, ../images/photo@2x.jpg 2x">'
                   '<link href="../assets/main.css" rel="stylesheet">')
        self.write("assets/main.css", '/* url(missing.png) */ @font-face {src: url("../fonts/site.woff2?#font")}')
        for path in ("images/photo.jpg", "images/photo@2x.jpg", "fonts/site.woff2"):
            self.write(path)
        errors, count = checker.check_site(self.root, "https://example.test")
        self.assertEqual(errors, [])
        self.assertGreaterEqual(count, 6)

    def test_missing_target_and_fragment_fail_but_remote_links_are_ignored(self):
        self.write("index.html", '<a href="/missing/">Missing</a><a href="#missing">Bad fragment</a>'
                   '<img src="/missing.png"><a href="https://elsewhere.test/missing">Remote</a>'
                   '<script src="//cdn.test/a.js"></script><a href="mailto:a@example.test">Mail</a>'
                   '<img src="data:image/png;base64,AAA"><a href="#">Top</a>')
        errors, count = checker.check_site(self.root)
        self.assertEqual(len(errors), 3)
        self.assertTrue(any("fragment #missing" in error for error in errors))

    def test_baseurl_accepts_prefixed_urls_and_rejects_accidental_root_links(self):
        self.write("index.html", '<a href="/preview/papers/#paper">Good</a><img src="/logo.svg">Bad')
        self.write("papers/index.html", '<h1 id="paper">Paper</h1><a href="../">Home</a>')
        self.write("logo.svg")
        errors, count = checker.check_site(self.root, baseurl="/preview/")
        self.assertEqual(len(errors), 1)
        self.assertIn("outside baseurl", errors[0])

    def test_empty_build_is_not_a_success(self):
        errors, count = checker.check_site(self.root)
        self.assertEqual(count, 0)
        self.assertIn("No HTML pages", errors[0])

    def test_meta_refresh_self_loop_is_rejected_even_after_matching_canonical(self):
        for target in ("/news/", "https://example.test/news/", "index.html"):
            with self.subTest(target=target):
                self.write("news/index.html", f'<link rel="canonical" href="{target}">'
                           f'<meta http-equiv="Refresh" content="0; URL=\'{target}\'">')
                self.write("old-news/index.html", '<meta http-equiv="refresh" content="0;url=/news/">')
                errors, count = checker.check_site(self.root, "https://example.test")
                self.assertEqual(len(errors), 1)
                self.assertIn("news/index.html", errors[0])
                self.assertIn("redirect loop", errors[0])


if __name__ == "__main__":
    unittest.main()
