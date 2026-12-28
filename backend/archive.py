"""Read only the locally imported, allowlisted EC papers."""

import json
from io import BytesIO
from threading import Lock

from fastapi import APIRouter, HTTPException, Response

from .engine import ROOT
from .papers import INDEX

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
    import pymupdf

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


def shared_start(doc, rows, first):
    """Find the common diagram or statement preceding a pair of questions."""
    marker = (
        "Common Data for Questions "
        if first < 62
        else "Statement for Linked Answer Questions "
    ) + str(first - 10)
    page, y = rows[first - 1][:2]
    for j in [page, page - 1]:
        hits = doc[j - 1].search_for(marker)
        if hits:
            return j, hits[0].y0
    return page, y


@router.get("/api/item/{code}/{number}")
def question_image(code: str, number: int):
    """Show a single question, including shared data for older linked pairs."""
    import pymupdf
    from PIL import Image

    rows = INDEX.get(code)
    if not rows or not 1 <= number <= 65:
        raise HTTPException(404, "Unknown question")
    year = code[:4]
    path = ROOT / "papers" / ((code if year == "2017" else year) + ".pdf")
    if not path.is_file():
        raise HTTPException(503, "Paper is not installed")
    with render_lock, pymupdf.open(path) as doc:
        pg, y, _, *extra = rows[number - 1]
        if year == "2015":
            # Every question is a separate embedded image. The four answer markers
            # and the numerical solution in the parent PDF must stay hidden.
            # The embedded JPX format cannot be displayed in Chromium or Firefox.
            pixmap = pymupdf.Pixmap(doc, extra[0])
            return Response(
                pixmap.tobytes("png"),
                media_type="image/png",
                headers={"Cache-Control": "private, max-age=86400"},
            )
        start = (pg, y)
        stop = min(
            ((r[0], r[1]) for r in rows if (r[0], r[1]) > start), default=(pg + 1, 0)
        )
        if year in ("2012", "2013"):
            if 58 <= number <= 65:
                first = 58 + 2 * ((number - 58) // 2)
                pg, y = shared_start(doc, rows, first)
            if number in (57, 59, 61, 63):
                stop = shared_start(doc, rows, number + 1)
        # Include any page continuation. End before the next question or the key.
        margin = 9 if year != "2019" else 13
        end = stop[0] if stop[1] > 112 and year in ("2017", "2020") else stop[0] - 1
        # Shared data may begin on the page before the requested question.
        tiles = []
        for j in range(pg, max(start[0], end) + 1):
            page = doc[j - 1]
            box = page.rect
            box.y0 = max(0, y - margin) if j == pg else 0
            if j == stop[0]:
                box.y1 = min(box.y1, stop[1] - margin)
            if box.height < 8:
                continue
            pix = page.get_pixmap(matrix=pymupdf.Matrix(2.1, 2.1), clip=box)
            tile = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
            # Keep all ink, including options close to the bottom of the page.
            if j != stop[0] and year not in ("2017", "2020"):
                mask = tile.convert("L").point(lambda v: 255 if v < 155 else 0)
                region = mask.getbbox()
                if region and region[3] < tile.height - 150:
                    tile = tile.crop((0, 0, tile.width, region[3] + 35))
            tiles.append(tile)
        full = Image.new(
            "RGB", (max(t.width for t in tiles), sum(t.height for t in tiles)), "white"
        )
        offset = 0
        for t in tiles:
            full.paste(t, (0, offset))
            offset += t.height
        buf = BytesIO()
        full.save(buf, format="JPEG", quality=94)
        return Response(
            buf.getvalue(),
            media_type="image/jpeg",
            headers={"Cache-Control": "private, max-age=86400"},
        )
