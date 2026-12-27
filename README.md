# GateScope - ECE

[![GateScope checks](https://github.com/LawishBhatia2501/GateScope-ECE/actions/workflows/checks.yml/badge.svg)](https://github.com/LawishBhatia2501/GateScope-ECE/actions/workflows/checks.yml)

Practice GATE Electronics and Communication Engineering questions by topic, take a timed paper and turn mistakes into a personal revision list.

![GateScope study desk with subject progress, sampling lab and daily goal](docs/desk.png)

## Start studying

The **15-year archive covers GATE EC 2012–2026**. Practice 325 individually graded questions from 2022–2026 or work through 486 original paper and answer pages from 2012–2021 at your own pace. You can start as a guest. Create a local account to keep your progress across sign-ins.

1. Open **Study guide → Signals & Systems → Sampling theorem**. Change the two frequencies and watch the samples move.
2. Choose **Topic PYQs** to practice the four sampling questions. Check an answer for immediate feedback, or use **Timed set** to keep the key hidden.
3. Submit the set, expand a question and write down what you missed. **Revision** brings together missed questions, notes and bookmarks.
4. Take a full paper in **Mock tests**. The timer keeps running if you close the tab. You can resume from your study desk.

| Area | Included |
| --- | --- |
| Study guide | 10 subject groups, 38 short chapters with worked examples and links to 136 topic labels |
| Earlier papers | Read the original layouts, jump between sessions, open available answer keys and save personal notes by page |
| Question bank | Search by subject, topic or question number. Filter by year, MCQ, MSQ, NAT, progress or bookmark |
| Practice | Original figures, image zoom, source links, calculator, review flags and autosave |
| Mock tests | Five 180-minute papers, custom timed sets and a five-question sampling drill |
| Performance | Subject accuracy, saved reports, missed-question retries and daily goals |

<details>
<summary>Explore the sampling lab</summary>

![Sampling frequency controls, worked example and related questions](docs/lab.png)

</details>

![Fifteen years of GATE EC papers](docs/archive.png)

## Run locally

Use **Python 3.12** and **Node.js 22.12+** with npm for a source checkout. Download or clone the source, then run the following command in the project folder.

```sh
python3 start.py
```

On Windows, double-click **Start GateScope.bat** or run `py -3 start.py`. Wait for startup to finish and open [127.0.0.1:8765](http://127.0.0.1:8765). Keep the terminal open while studying. Stop the server with Ctrl+C.

The first run creates a virtual environment, installs dependencies, downloads the official papers and keys, renders questions locally and builds the frontend. Allow a few minutes and an internet connection. The prebuilt personal bundle contains the frontend and question images, so it needs only Python and a first-run package download. Use `python3 start.py --rebuild` after updating the frontend source or `--port 9000` to change ports.

### Data and privacy

Progress lives in `study.sqlite` on the computer running the app. To back it up, stop the server and copy that file. Set `GATE_DB` to use a different path. Guest access relies on a 30-day cookie. Register before clearing browser data or switching accounts. This local edition has no password recovery or hosted sync.

GateScope is intended to run on localhost. Before offering a public service, review content permissions, add login throttling and account recovery, enforce HTTPS and arrange durable database backups.

## Development

React and TypeScript render the study desk. FastAPI serves the built client and a same-origin JSON API. SQLite stores attempts and notes. Passwords are hashed with Argon2. Each autosave carries a version so a stale tab cannot overwrite a newer answer.

The server uses integer thirds for MCQ penalties and decimal comparisons for accepted NAT intervals. MSQs require an exact set. Alternate final keys and marks awarded to everyone are handled explicitly. Expired tests use the last saved answers, even when the next request arrives after the deadline.

After running the source launcher, start `npm run dev` in a second terminal for Vite with an API proxy. To run checks on Linux or macOS, use the following commands.

```sh
.venv/bin/python -m unittest discover -s tests
.venv/bin/ruff check backend scripts tests start.py
npm run build
npx playwright install chromium
npm test
```

The browser tests use a disposable database and port 8766. Set `CHROMIUM_PATH` to use an existing Chromium installation. On Windows, the virtual environment executables are under `.venv/Scripts/`.

## Sources and scope

- [IISc GATE 2024 bulk download](https://gate2024.iisc.ac.in/download/) for earlier EC papers, including both 2017 sessions
- [Official GATE question papers and answer keys](https://gate2026.iitg.ac.in/QPs-answer-keys.html) and [past papers](https://gate2026.iitg.ac.in/download.html)
- [Electronics and Communication Engineering syllabus](https://gate2026.iitg.ac.in/doc/GATE2026_Syllabus/EC_2026_Syllabus.pdf) and [exam pattern](https://gate2026.iitg.ac.in/question-paper-pattern.html)

The question papers and keys belong to their respective owners. GateScope is an independent study project. The source repository excludes the downloaded PDFs and rendered question images. The importer checks question numbering and total marks. Subject and topic assignments are editorial and can be adjusted in `data/<year>.txt` before rerunning `scripts/import_papers.py`.

The guide offers concise revision examples. Most previous-year questions show the accepted answer and a link to the final key. Detailed solutions are currently limited to the original drill and one sampling PYQ. The 2012–2021 papers support page-by-page study. They are excluded from the topic filters and automatic scoring. The 2013 source has no separate key and some 2015 answers are printed alongside the questions.
