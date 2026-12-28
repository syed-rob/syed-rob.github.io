"""Tag every script, style, picture and resume link with a fingerprint of the file, like style.css?v=1a2b3c4d.

Browsers keep files for a while. When a file changes, its tag changes too, so
visitors get the new one right away. Run this after editing anything in css/, js/, data/ or images/,
or replacing the resume:

    python tools/stamp.py
"""
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LINK = re.compile(r'((?:src|href)=")((?:\.\./)?(?:(?:css|js|data|images|vendor)/[^"?]+|Syed-Rob-Resume\.pdf))(?:\?v=\w+)?(")')


def stamp(page):
    """The page's HTML with an up-to-date tag on every link."""
    def tag(match):
        content = (page.parent / match[2]).read_bytes()
        return f"{match[1]}{match[2]}?v={hashlib.sha256(content).hexdigest()[:8]}{match[3]}"
    return LINK.sub(tag, page.read_text())


def pages():
    return [ROOT / "index.html", *sorted((ROOT / "projects").glob("*.html"))]


if __name__ == "__main__":
    for page in pages():
        page.write_text(stamp(page))
