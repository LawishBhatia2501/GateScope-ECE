# GateScope - ECE

[![GateScope checks](https://github.com/LawishBhatia2501/GateScope-ECE/actions/workflows/checks.yml/badge.svg)](https://github.com/LawishBhatia2501/GateScope-ECE/actions/workflows/checks.yml)

**[Open the live demo ↗](https://gatescope-ece.vercel.app)** · Start as a guest or sign in to save your progress.

Practice GATE Electronics and Communication Engineering questions by topic, take a timed paper and turn mistakes into a personal revision list.

![GateScope study desk with subject progress, sampling lab and daily goal](docs/desk.png)

## Start studying

The **15-year archive covers GATE EC 2012–2026**. Choose a full paper from any year, filter 325 questions from 2022–2026 by topic or study the 486 archived pages from 2012–2021. Choose **Continue as guest** for temporary practice. Sign in before starting if you want to keep your work.

1. Open **Study guide → Signals & Systems → Sampling theorem**. Change the two frequencies and watch the samples move.
2. Choose **Topic PYQs** to practice the four sampling questions. Check an answer for immediate feedback, or use **Timed set** to keep the key hidden.
3. Submit the set, expand a question and write down what you missed. **Revision** brings together missed questions, notes and bookmarks.
4. Take a full paper in **Mock tests**. For signed-in learners, the timer keeps running after closing the tab. Choose **Resume** on the study desk to continue.

| Area | Included |
| --- | --- |
| Study guide | 10 subject groups, 38 short chapters with worked examples and links to 136 topic labels |
| Earlier papers | Read the original layouts, jump between sessions, open available answer keys and save personal notes by page |
| Question bank | Search by subject, topic or question number. Filter by year, MCQ, MSQ, NAT, progress or bookmark |
| Practice | Original figures, image zoom, source links, calculator, review flags and autosave |
| Mock tests | 26 past-paper versions, 10 original practice forms, custom timed sets and a five-question sampling drill |
| Performance | Subject accuracy, saved reports, missed-question retries and daily goals |

## Full-length mock tests

In **Mock tests**, choose a year group or **10 original mocks**. Select **Start paper**, read both instruction pages and confirm when you are ready. The 180-minute timer starts at that point. The exam has 10 General Aptitude questions and 55 EC questions worth a combined 100 marks.

![GateScope exam with section tabs, time remaining, marking rules and question palette](docs/cbt.png)

- Use **Save & Next** or **Mark for Review & Next** to record an answer. A saved answer counts even when flagged. Direct jumps keep the last saved response and discard unsaved edits.
- Use the palette to track five question states, switch sections, open the question paper or use the calculator. Numerical questions include a keypad.
- Choose **Start over** on the study desk to reset an unfinished test. **Discard & switch** lets you move to a different paper. For full papers, you can still go back until you confirm the new exam. **Retake paper** on a result starts a fresh attempt and keeps your previous reports.
- **Submit** opens a section summary before final confirmation. Results show penalties, accepted answers and subject totals. Recent papers and original forms also suggest topics to revisit.
- The ten original forms include 650 prompts with solution notes. They draw from shared problem types with different parameters and choices. Each form allocates 15 marks to aptitude, 13 to engineering mathematics and 72 to core EC.

<details>
<summary>Explore the sampling lab</summary>

![Sampling frequency controls, worked example and related questions](docs/lab.png)

</details>

![Fifteen years of GATE EC papers](docs/archive.png)

Full exams change questions immediately and sync responses in the background. Keep the tab open if the footer shows pending changes. A temporary connection failure triggers retries. Reloading the same tab can restore queued saves for the same attempt. The server deadline still applies and only responses received before expiry count. Use **Save and submit** to include an edited final response.

## Review your progress

The desk offers a short retry set of up to ten recent mistakes. Correct answers drop out of this set. In Revision, filter incorrect and skipped questions separately, including questions from earlier papers.

Each full paper lists your last score, best score and number of attempts. Open **Last report** to review your answers or try the paper again. Use **Flagged**, **Incorrect**, **Skipped** or **Over 3 min** in a report to build a focused practice set. Filters appear when matching questions exist. Time per question includes revisits and time away while that question was open.

## Run locally

Use **Python 3.12** and **Node.js 22.12+** with npm for a source checkout. Download or clone the source, then run the following command in the project folder.

```sh
python3 start.py
```

On Windows, double-click **Start GateScope.bat** or run `py -3 start.py`. Wait for startup to finish and open [127.0.0.1:8765](http://127.0.0.1:8765). Keep the terminal open while studying. Stop the server with Ctrl+C.

The first run creates a virtual environment, installs dependencies, downloads the official papers and keys, renders questions locally and builds the frontend. Allow a few minutes and an internet connection. The prebuilt personal bundle contains the frontend and question images, so it needs only Python and a first-run package download. Use `python3 start.py --rebuild` after updating the frontend source or `--port 9000` to change ports.

### Data and privacy

For a local installation, progress lives in `study.sqlite` on the computer running the app. To back it up, stop the server and copy that file. Set `GATE_DB` to use a different path. Local accounts and scores are separate from the live demo. There is no automatic sync or password recovery.

**Guest mode** keeps answers, bookmarks and notes in memory until you refresh or leave. The grading endpoint checks submitted answers without creating a learner, session cookie or history record. Guest work cannot transfer into an account. Old anonymous cookies no longer grant access to saved records.

**GateScope accounts** accept a username or Gmail address and a separate GateScope password. A Gmail address here is an unverified account name. Never enter a Google password. Registered sessions last up to 30 days.

### Enable Google sign-in

GateScope only shows the Google button when a web client ID is configured. Password accounts and guest practice remain available if Google doesn't load.

1. Open [Google Auth Platform](https://console.cloud.google.com/auth/clients) and select or create a project. If prompted, complete **Get started** with the app name, support address and audience. For a public app choose **External**.
2. Under **Clients**, select **Create client → Web application**. Add `https://gatescope-ece.vercel.app` under **Authorized JavaScript origins**. Add `http://localhost:8765` separately for local testing. Use the deployment's actual origin for a fork.
3. Copy the public **Client ID** ending in `.apps.googleusercontent.com`. The Google Identity Services button uses a popup. It needs no redirect path, client secret or downloaded JSON file.
4. In Vercel, open the project’s **Settings → Environment Variables**, set `GOOGLE_CLIENT_ID` for Production and redeploy. For local use, set the same environment variable before starting the Python server.
5. In a private browser window, sign in with Google, bookmark a question, sign out and sign back in with the same Google account. Check that the bookmark returns. If Google restricts the app to test users, configure **Audience** before opening it to more learners.

GateScope verifies the token signature, issuer, audience, expiry and email verification status. A Google account uses its stable Google subject. A matching local username or Gmail address never merges accounts automatically.

### Storage and sessions

On the live demo, the FastAPI backend stores account and study data in Neon PostgreSQL. Session cookies use HTTPS and are unavailable to JavaScript. Sign-in and registration share a limit of 20 attempts per five minutes per client address. Use a unique password and avoid sensitive information in study notes.

### Deploy to Vercel

Import the repository as a Vite project and connect an isolated PostgreSQL database through `DATABASE_URL` in Vercel. Keep database credentials server-side. Give preview deployments a separate database if you enable them. The production function runs in Singapore. Vercel serves the public catalogue and pre-rendered archive images from its CDN. The personal state request runs separately so the guide and subject filters can open while progress syncs.

`scripts/vercel-build.sh` downloads official sources and prepares the question bank, builds the client and exports the public catalogue and archive images with `scripts/export_assets.py`. `api/index.py` exposes the Python backend. The first database request creates the tables. For local PostgreSQL testing, set `GATESCOPE_DATABASE_URL` to a disposable database and install `requirements.txt`.

## Development

React and TypeScript render the study desk. FastAPI serves the built client and a same-origin JSON API. SQLite serves local installations and PostgreSQL serves Vercel. Passwords are hashed with Argon2. Each autosave carries a version so a stale tab cannot overwrite a newer answer.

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

### Answer sources and coverage

- **2022–2026** use official final keys. The 325 questions have subject and topic tags for selective practice.
- **2012 and 2014–2021** use the answers included in the IISc archive. The 2015 exam view isolates the question images because the source pages also display answers. The archive reader still shows the complete pages.
- **2013 scores are provisional.** The archive contains four differently ordered booklets of the same paper and no separate final key. GateScope uses independently worked answers and flags that limitation before and after the test.
- In the 2012 and 2013 linked pairs, a wrong or missing first answer prevents credit for the second. The second answer carries no penalty. Section numbers in the palette can differ from the original printed numbers.

The earlier papers have section-level results. Their question locations and keys are recorded in `data/legacy.json` in GA-first order as page number, vertical position in PDF points, accepted answer and optional image or note reference. Original mocks and drills include solution notes. Most past-paper questions provide the accepted answer without a worked solution.

The [GATE mock test page](https://gate2027.iitm.ac.in/mock_test_links) is a reference for the exam experience. GateScope is an independent practice tool and reports raw marks. It does not calculate a normalized GATE score or predict rank.
