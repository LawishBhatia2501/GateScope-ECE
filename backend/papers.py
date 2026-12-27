"""Metadata for legacy EC papers, in GA-first order. Coordinates use PDF points."""

import json
from pathlib import Path

from .originals import originals

ROOT = Path(__file__).resolve().parents[1]
INDEX = json.loads((ROOT / "data/legacy.json").read_text())
NOTES = {
    6: "Provisional. Of the listed angles, 18° is the largest within 10% relative error. The exact cutoff is not offered.",
    38: "The CDFs are equal, so all four non-strict inequalities hold.",
    53: "Provisional. The magnitude of the parallel reflection coefficient is approximately 0.23. The sign depends on the polarization reference.",
}


def legacy():
    for code, rows in INDEX.items():
        year = int(code[:4])
        source = code if year == 2017 else code[:4]
        for i, (page, _, answer, *extra) in enumerate(rows):
            number = i + 1
            printed = (
                (i + 56 if i < 10 else i - 9)
                if year in (2012, 2013, 2017)
                else (number if year == 2015 else (number if i < 10 else number - 10))
            )
            ident = f"ec-{code}-{number}"
            q = {
                "id": ident,
                "year": year,
                "number": number,
                "paper": code,
                "legacy": True,
                "subject": 9 if i < 10 else 10,
                "topic": "General Aptitude" if i < 10 else "EC paper",
                "kind": "MCQ" if answer[0].isalpha() else "NAT",
                "marks": 1 if i < 5 or 10 <= i < 35 else 2,
                "answer": answer,
                "page": page,
                "printed": printed,
                "source": f"/api/paper/{source}/{page}",
            }
            if year == 2013 and extra:
                q["why"] = NOTES[extra[0]]
            if year in (2012, 2013) and printed in (53, 55):
                q["requires"] = f"ec-{code}-{number - 1}"
            yield q


def load_questions():
    recent = json.loads((ROOT / "data/papers.json").read_text(encoding="utf8"))
    for q in recent:
        q["paper"] = str(q["year"])
    drills = json.loads((ROOT / "data/drills.json").read_text(encoding="utf8"))
    yield from recent
    yield from drills
    yield from legacy()
    yield from originals()
