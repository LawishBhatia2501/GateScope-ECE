"""Index official EC papers for local study. Question images stay out of Git."""

import json
import re
from pathlib import Path
from urllib.request import urlopen

import pymupdf as pdf
from PIL import Image

root = Path(__file__).resolve().parents[1]
sources = {
    2022: ("2022/ec_2022.pdf", "Answer_keys2022/ec_2022.pdf"),
    2023: ("2023/ec_2023.pdf", "Answer_keys2023/EC_ANS_GATE2023.pdf"),
    2024: ("2024/EC24S7.pdf", "2024/ECFinalAnswerKey.pdf"),
    2025: ("2025/EC2025.pdf", "2025_Key/EC_Keys.pdf"),
    2026: ("2026/QPs/EC.pdf", "2026/Keys/EC_Keys.pdf"),
}
base = "https://gate2026.iitg.ac.in/doc/download/"
cache = root / ".cache"
cache.mkdir(exist_ok=True)
out = root / "public/questions"
out.mkdir(parents=True, exist_ok=True)


def download(src):
    dest = cache / src.replace("/", "_")
    if not dest.exists():
        with urlopen(base + src, timeout=45) as stream:
            content = stream.read()
        if not content.startswith(b"%PDF"):
            raise ValueError(f"Unexpected download from {src}")
        dest.write_bytes(content)
    return pdf.open(dest)


def key_rows(doc):
    rows = {}
    for page in doc:
        words = sorted(page.get_text("words"), key=lambda w: w[1])
        lines = []
        for word in words:
            if not lines or word[1] - lines[-1][0][1] > 5:
                lines.append([])
            lines[-1].append(word)
        for line in lines:
            parts = [w[4] for w in sorted(line)]
            if len(parts) < 6 or not parts[0].isdigit():
                continue
            num, _session, kind, _area, *answer, marks = parts
            if kind not in ("MCQ", "NAT", "MSQ"):
                continue
            value = " ".join(answer).replace("*", "").replace(";", "").replace(",", "")
            rows[int(num)] = {"kind": kind, "answer": value, "marks": int(marks)}
    if len(rows) != 65 or sum(r["marks"] for r in rows.values()) != 100:
        raise ValueError(f"Check answer key of {doc.name} ({len(rows)} rows)")
    return rows


def import_paper(year, paper, key):
    qs = []
    rows = key_rows(download(key))
    labels = (root / f"data/{year}.txt").read_text(encoding="utf-8").splitlines()
    assert len(labels) == 65
    for i, page in enumerate(download(paper)):
        starts = sorted(
            (y, int(t[2:]))
            for x, y, _, _, t, *_ in page.get_text("words")
            if 74 < x < 100 and re.fullmatch(r"Q\.\d+", t)
        )
        if year in (2022, 2023):
            # Chapter headers repeat the first number of each section.
            starts = sorted((y - 12, num) for num, y in {n: y for y, n in starts}.items())
        for pos, (y, num) in enumerate(starts):
            assert num == len(qs) + 1, (year, i, num)
            bottom = starts[pos + 1][0] - 7 if pos + 1 < len(starts) else 779
            rect = pdf.Rect(
                55 if year < 2024 else 60, y - 7, 563 if year < 2024 else 543, bottom
            )
            pix = page.get_pixmap(matrix=pdf.Matrix(3, 3), clip=rect)
            image = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
            box = image.convert("L").point(lambda v: 255 if v < 170 else 0).getbbox()
            assert box
            image = image.crop(
                (0, max(0, box[1] - 10), image.width, min(box[3] + 10, image.height))
            )
            subject, topic = labels[num - 1].split(" ", 1)
            ident = f"{year}-{num}"
            image.save(out / f"{ident}.webp", quality=92, method=4)
            qs.append(
                dict(
                    id=ident,
                    year=year,
                    number=num,
                    subject=int(subject),
                    topic=topic,
                    page=i + 1,
                    source=base + paper,
                    key=base + key,
                    **rows[num],
                )
            )
    assert len(qs) == 65
    print(f"{year}: verified numbering and total marks", flush=True)
    return qs


if __name__ == "__main__":
    questions = [
        q
        for year in sorted(sources, reverse=True)
        for q in import_paper(year, *sources[year])
    ]
    (root / "data/papers.json").write_text(
        json.dumps(questions, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
