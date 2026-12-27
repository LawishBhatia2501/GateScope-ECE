"""Prepare earlier EC papers from the IISc GATE 2024 public download archive."""

import json
import shutil
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
INDEX = json.loads((ROOT / "data/archive.json").read_text())
URL = "https://drive.usercontent.google.com/download?id=1jzpMz2n-ScHzV0G60XH0ph447r2RAlAP&export=download&confirm=t"


def prepare():
    archive = ROOT / ".cache/ec-archive.zip"
    archive.parent.mkdir(exist_ok=True)
    folder = ROOT / "papers"
    folder.mkdir(exist_ok=True)
    if not archive.exists():
        tmp = archive.with_suffix(".partial")
        with urlopen(URL, timeout=120) as src, tmp.open("wb") as dest:
            shutil.copyfileobj(src, dest)
        with ZipFile(tmp) as check:
            if "EC/EC2012.pdf" not in check.namelist():
                raise ValueError("Unexpected GATE archive")
        tmp.replace(archive)
    with ZipFile(archive) as bundle:
        for row in INDEX:
            code = row["id"]
            name = "EC" + code[-1] + "-2017" if "-" in code else "EC" + code
            data = bundle.read(f"EC/{name}.pdf")
            with pymupdf.open(stream=data, filetype="pdf") as doc:
                if len(doc) != row["pages"]:
                    raise ValueError(f"Verify the page count of {code}")
                for page in doc:
                    page.get_pixmap(matrix=pymupdf.Matrix(0.1, 0.1))
            (folder / f"{code}.pdf").write_bytes(data)
            print(f"Verified {code} ({row['pages']} pages)", flush=True)


if __name__ == "__main__":
    prepare()
