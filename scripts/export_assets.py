"""Render public study materials once for Vercel's static CDN."""

import json
import sys
from concurrent.futures import ProcessPoolExecutor
from io import BytesIO
from pathlib import Path

from PIL import Image

from backend.archive import INDEX, PAPERS, question_image, render
from backend.engine import CATALOG


def export(job):
    directory, kind, code, count = job
    folder = directory / "archive" / kind / code
    folder.mkdir(exist_ok=True, parents=True)
    load = question_image if kind == "item" else render
    for number in range(1, count + 1):
        response = load(code, number)
        dest = folder / f"{number}.jpg"
        if response.media_type == "image/jpeg":
            dest.write_bytes(response.body)
        else:
            with Image.open(BytesIO(response.body)) as im:
                im.convert("RGB").save(dest, quality=95)
    return count


if __name__ == "__main__":
    directory = Path(sys.argv[1])
    directory.mkdir(parents=True, exist_ok=True)
    (directory / "catalog.json").write_text(
        json.dumps(CATALOG, ensure_ascii=False, separators=(",", ":")), encoding="utf8"
    )
    jobs = [(directory, "item", code, len(rows)) for code, rows in INDEX.items()]
    jobs.extend((directory, "paper", code, p["pages"]) for code, p in PAPERS.items())
    # PyMuPDF requires process isolation.
    with ProcessPoolExecutor(max_workers=2) as workers:
        print("Published", sum(workers.map(export, jobs)), "archive images")
