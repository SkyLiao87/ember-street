"""Build a self-contained copy of Ember Street straight from the playable source."""

import base64
import json
import re
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parent


def inline_asset(path, mime):
    data = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{data}"


def build(destination):
    html = (ROOT / "index.html").read_text()
    def embed_illustration(match):
        image = inline_asset(ROOT / "assets" / match[1], "image/webp")
        return f'src="{image}"'

    html = re.sub(r'src="assets/([\w-]+\.webp)"', embed_illustration, html)
    css = (ROOT / "style.css").read_text()
    css = css.replace('url("assets/street-items.svg")',
                      f'url("{inline_asset(ROOT / "assets/street-items.svg", "image/svg+xml")}")')
    html = html.replace('<link rel="stylesheet" href="style.css" />', f"<style>\n{css}</style>")
    daylight = (ROOT / "daylight.css").read_text()
    html = html.replace('<link rel="stylesheet" id="daylightStyle" href="daylight.css" media="not all" />',
                        '<style id="daylightStyle" media="not all">'+daylight+'</style>')
    tags = re.findall(r'<script defer src="([^"]+)"></script>', html)
    scripts = []
    for name in tags:
        html = html.replace(f'<script defer src="{name}"></script>', "")
        source = (ROOT / name).read_text()
        if name == "watch-audio.js":
            clip = inline_asset(ROOT / "assets/watch-foley.mp3", "audio/mpeg")
            source = source.replace('"assets/watch-foley.mp3"', json.dumps(clip))
        if name == "paint.js":
            images = {p.stem: inline_asset(p, "image/png") for p in sorted((ROOT / "assets").glob("*.png"))}
            source = source.replace('"assets/" + n + ".png"', f"{json.dumps(images)}[n]")
        if name == "game.js":
            for path in (ROOT / "assets").glob("*.txt"):
                source = source.replace(
                    f'target="_blank" rel="noopener" href="assets/{path.name}"',
                    f'download="{path.name}" href="{inline_asset(path, "text/plain")}"',
                )
        if "</script" in source.lower() or '"assets/' in source:
            raise ValueError(f"Could not inline {name}")
        scripts.append(f"<script>\n{source}</script>")
    if not scripts:
        raise ValueError("No game scripts in index.html")
    destination.write_text(html.replace("</body>", "\n".join(scripts) + "\n  </body>"))


if __name__ == "__main__":
    build(Path(sys.argv[1]))
