#!/usr/bin/env python3
"""Build OSS-Hiring-Radar.zip from this project folder (for the Devpost upload).

The zip has one top-level folder, OSS-Hiring-Radar/, and holds every file in the
project folder except .git/, __pycache__/, node_modules/ and *.zip files, so the
archive never contains itself. The zip is a snapshot: run this script again after
you change a file. Run from the project folder:

    python scripts/make_zip.py [out.zip]
"""

from __future__ import annotations

import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOP = "OSS-Hiring-Radar"
OUT = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / f"{TOP}.zip"
SKIP_DIRS = {".git", "__pycache__", "node_modules"}


def main() -> int:
    if OUT.exists():
        OUT.unlink()
    count = 0
    total = 0
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for path in sorted(ROOT.rglob("*")):
            rel = path.relative_to(ROOT)
            if any(part in SKIP_DIRS for part in rel.parts):
                continue
            if not path.is_file():
                continue
            if path.suffix.lower() == ".zip" or path.resolve() == OUT:
                continue
            z.write(path, f"{TOP}/{rel.as_posix()}")
            count += 1
            total += path.stat().st_size
    print(f"wrote {OUT.name}: {count} files, {total} bytes in, {OUT.stat().st_size} bytes zip")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
