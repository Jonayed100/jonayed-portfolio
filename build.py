"""
Build the portfolio as a static website.

The site has one page and no forms, so it doesn't need a running server.
This script asks the Flask app for its page once and saves the result,
together with the CSS and JS, into the `public/` folder. Any static host
(Render Static Site, GitHub Pages, Netlify...) can then serve that folder,
and the site is always online with no start-up wait.

Run:
    python build.py
Then open public/index.html, or serve the folder:
    python -m http.server 8000 --directory public

You still edit the content in app.py exactly as before; the build picks
up the changes the next time it runs (Render runs it on every push).
"""

from __future__ import annotations

import shutil
from pathlib import Path

from app import app

ROOT = Path(__file__).resolve().parent
OUT = ROOT / "public"


def build() -> None:
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()

    with app.test_client() as client:
        response = client.get("/")
        if response.status_code != 200:
            raise SystemExit(f"The page failed to render (HTTP {response.status_code}).")
        (OUT / "index.html").write_bytes(response.data)

    shutil.copytree(ROOT / "static", OUT / "static")

    files = sorted(p.relative_to(OUT).as_posix() for p in OUT.rglob("*") if p.is_file())
    print(f"Built {len(files)} files into {OUT.name}/:")
    for name in files:
        print(f"  {name}")


if __name__ == "__main__":
    build()
