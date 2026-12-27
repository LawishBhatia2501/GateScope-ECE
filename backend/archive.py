"""Read only the locally imported, allowlisted EC papers."""

import json
from threading import Lock

import pymupdf
from fastapi import APIRouter, HTTPException, Response

from .engine import ROOT

PAPERS = {p["id"]: p for p in json.loads((ROOT / "data/archive.json").read_text())}
NOTE_IDS = {
    f"paper-{key}-{page}"
    for key, doc in PAPERS.items()
    for page in range(1, doc["pages"] + 1)
}
router = APIRouter()
render_lock = Lock()


@router.get("/api/paper/{code}/{number}")
def render(code: str, number: int):
    doc = PAPERS.get(code)
    if doc is None or not 1 <= number <= doc["pages"]:
        raise HTTPException(404, "Unknown paper or page")
    path = ROOT / "papers" / f"{code}.pdf"
    if not path.is_file():
        raise HTTPException(503, "Run scripts/import_archive.py to prepare the archive.")
    # Only one PDF operation at a time within a worker.
    with render_lock, pymupdf.open(path) as pdf:
        page = pdf[number - 1]
        scale = min(2.5, 1600 / page.rect.width, 2400 / page.rect.height)
        pixels = page.get_pixmap(matrix=pymupdf.Matrix(scale, scale))
        content = pixels.tobytes("jpeg", jpg_quality=92)
    return Response(
        content,
        media_type="image/jpeg",
        headers={"Cache-Control": "private, max-age=86400"},
    )
