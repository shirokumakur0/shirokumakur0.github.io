#!/usr/bin/env python3
"""Check generated HTML links, fragments, and HTML/CSS asset references offline.

Run after Jekyll: python3 scripts/check-site.py _site
Use --baseurl /preview when building a project site or a preview below a path.
External URLs are left to the separate scheduled link check.
"""

import argparse
from dataclasses import dataclass
from html.parser import HTMLParser
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urljoin, urlsplit


@dataclass(frozen=True)
class Reference:
    source: Path
    line: int
    url: str
    redirect: bool = False


class PageParser(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.source = source
        self.ids = set()
        self.references = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if attrs.get("id"):
            self.ids.add(attrs["id"])
        if tag == "a" and attrs.get("name"):
            self.ids.add(attrs["name"])
        for attr in ("href", "src", "poster"):
            if attrs.get(attr):
                self.references.append(Reference(self.source, self.getpos()[0], attrs[attr]))
        if tag == "meta" and attrs.get("http-equiv", "").lower() == "refresh":
            refresh = re.search(r"(?:^|;)\s*url\s*=\s*(.*?)\s*$", attrs.get("content", ""), re.I)
            if refresh:
                self.references.append(Reference(self.source, self.getpos()[0],
                                                 refresh[1].strip("\"'"), redirect=True))
        if attrs.get("srcset") and not attrs["srcset"].lstrip().startswith("data:"):
            for candidate in attrs["srcset"].split(","):
                parts = candidate.split()
                if parts:
                    self.references.append(Reference(self.source, self.getpos()[0], parts[0]))
        if attrs.get("style"):
            self.references.extend(css_references(self.source, attrs["style"], self.getpos()[0] - 1))

    handle_startendtag = handle_starttag


def css_references(source, content, line_offset=0):
    # Preserve line numbers while ignoring comments, including sample URLs.
    content = re.sub(r"/\*.*?\*/", lambda match: "\n" * match[0].count("\n"), content, flags=re.S)
    pattern = r"url\(\s*(['\"]?)(.*?)\1\s*\)"
    for match in re.finditer(pattern, content, flags=re.S | re.I):
        yield Reference(source, line_offset + content.count("\n", 0, match.start()) + 1, match[2].strip())


def check_site(root, site_url="https://shirokumakur0.github.io", baseurl=""):
    root = Path(root).resolve()
    if not root.is_dir():
        return [f"Build directory does not exist: {root}"], 0
    site = urlsplit(site_url)
    if site.scheme not in ("https", "http") or not site.netloc:
        return ["--site-url must be an absolute HTTP(S) URL"], 0
    baseurl = "/" + baseurl.strip("/") if baseurl.strip("/") else ""
    origin = f"{site.scheme}://{site.netloc}"
    pages = {}
    references = []
    for path in sorted(root.rglob("*.html")):
        parser = PageParser(path)
        parser.feed(path.read_text(encoding="utf-8"))
        pages[path] = parser.ids
        references.extend(parser.references)
    if not pages:
        return [f"No HTML pages found in {root}; run the Jekyll build first."], 0
    for path in sorted(root.rglob("*.css")):
        references.extend(css_references(path, path.read_text(encoding="utf-8")))

    errors = []
    checked = 0
    seen = set()
    for ref in references:
        url = ref.url.strip()
        if not url or url.startswith("//"):
            continue
        parsed = urlsplit(url)
        if parsed.scheme and parsed.scheme not in ("https", "http"):
            continue
        if parsed.netloc and parsed.netloc.lower() != site.netloc.lower():
            continue
        source_url = origin + baseurl + "/" + ref.source.relative_to(root).as_posix()
        resolved = urlsplit(urljoin(source_url, url))
        web_path = unquote(resolved.path)
        message = None
        if baseurl and web_path != baseurl and not web_path.startswith(baseurl + "/"):
            message = f"link is outside baseurl {baseurl!r}"
        else:
            local_path = web_path[len(baseurl):].lstrip("/")
            target = (root / local_path).resolve()
            if not target.is_relative_to(root):
                message = "link escapes the build directory"
            else:
                if target.is_dir():
                    target = target / "index.html"
                elif not target.exists() and not target.suffix:
                    target = target.with_suffix(".html")
                if not target.is_file():
                    message = "target does not exist"
                elif ref.redirect and target == ref.source:
                    message = "meta refresh redirects to itself (redirect loop)"
                else:
                    fragment = unquote(resolved.fragment).split(":~:text=", 1)[0]
                    if fragment and target in pages and fragment not in pages[target]:
                        message = f"fragment #{fragment} does not exist"
        # A canonical link may legitimately point to itself; it must not hide a
        # later meta refresh to the same URL during deduplication.
        key = (ref.source, url, ref.redirect)
        if key in seen:
            continue
        seen.add(key)
        checked += 1
        if message:
            errors.append(f"{ref.source.relative_to(root)}:{ref.line}: {url!r}: {message}")
    return errors, checked


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", nargs="?", default="_site")
    parser.add_argument("--site-url", default="https://shirokumakur0.github.io",
                        help="Same-origin absolute links are checked as local links.")
    parser.add_argument("--baseurl", default="", help="Path prefix used for this Jekyll build.")
    args = parser.parse_args()
    errors, count = check_site(args.directory, args.site_url, args.baseurl)
    if errors:
        print("Internal link/asset check failed:", file=sys.stderr)
        for error in errors:
            print(f"  {error}", file=sys.stderr)
        print(f"{len(errors)} problem(s), {count} internal reference(s) checked.", file=sys.stderr)
        return 1
    print(f"Passed: {count} internal link/asset reference(s), including HTML fragments and redirects.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
