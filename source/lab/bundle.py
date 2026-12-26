"""Create an independent self-contained demo using only the standard library."""
from pathlib import Path
from base64 import b64encode
import sys

root = Path(__file__).resolve().parents[1]
dist = root / "dist"
html = (dist / "index.html").read_text(encoding="utf-8")
css = (dist / "style.css").read_text(encoding="utf-8")
uri = "data:image/jpeg;base64," + b64encode((dist / "assets/basin.jpg").read_bytes()).decode("ascii")
css = css.replace("assets/basin.jpg", uri)
html = html.replace('<link rel="stylesheet" href="style.css">', "<style>" + css + "</style>")
for name in ("forest.js", "engine.js", "app.js"):
    source = (dist / name).read_text(encoding="utf-8")
    assert "</script>" not in source
    html = html.replace(f'<script src="{name}"></script>', "<script>" + source + "</script>")
assert '<script src=' not in html and 'href="style.css"' not in html and uri in html
target = Path(sys.argv[1]) if len(sys.argv)>1 else root.parent / "index.html"
target.write_text(html, encoding="utf-8")
print("Wrote", target.name, target.stat().st_size, "bytes")
