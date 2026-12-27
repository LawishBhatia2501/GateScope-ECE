import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Expand,
  FileText,
  Layers,
  X,
} from "lucide-react";
import papers from "../data/archive.json";
import { type Journal, years, description } from "./model";

const oldYears = Array.from(
  new Set(papers.map((p) => Number(p.id.slice(0, 4)))),
);
const title = (id: string) =>
  id.includes("-") ? id.slice(0, 4) + " · Session " + id.slice(-1) : id;

export function Archive({
  browse,
  journal,
  save,
}: {
  browse: (year: number) => void;
  journal: Journal;
  save: (data: object) => Promise<void>;
}) {
  const [code, open] = useState("");
  const [page, change] = useState(1);
  const [zoom, expand] = useState(false);
  const [failed, fail] = useState(false);
  const [busy, lock] = useState(false);
  const [error, notify] = useState("");
  const [draft, write] = useState("");
  const paper = papers.find((p) => p.id === code);
  const id = "paper-" + code + "-" + page;
  const dirty = draft !== (journal[id]?.note || "");
  const url = "/api/paper/" + code + "/" + page;
  function jump(next: string, n = 1) {
    if (
      busy ||
      (dirty && !window.confirm("Leave without saving your answer notes?"))
    )
      return;
    open(next);
    change(n);
    fail(false);
    notify("");
    write(journal["paper-" + next + "-" + n]?.note || "");
    window.scrollTo(0, 0);
  }
  async function store() {
    lock(true);
    notify("");
    try {
      await save({ question: id, note: draft });
    } catch (e) {
      notify(description(e));
    } finally {
      lock(false);
    }
  }
  if (!paper)
    return (
      <>
        <div className="title row">
          <div>
            <h1>15-year archive</h1>
            <p>GATE EC · 2012–2026 · Choose a year to begin.</p>
          </div>
          <span className="badge">
            <Layers />
            15 years
          </span>
        </div>
        <h2>Topic practice</h2>
        <p>
          Practice by question or create a timed set. Each paper has 65
          questions and a final key.
        </p>
        <div className="yearGrid">
          {years.map((y) => (
            <button
              key={y}
              className="panel yearCard"
              onClick={() => browse(y)}
            >
              <div className="row">
                <span className="ico blue">
                  <FileText />
                </span>
                <ArrowRight />
              </div>
              <h3>{y}</h3>
              <small>65 questions</small>
            </button>
          ))}
        </div>
        <h2 className="mt">Earlier papers</h2>
        <p>
          Read complete pages, save answer notes and check the included keys
          where available. For timed practice and scoring, choose Mock tests.
        </p>
        <div className="yearGrid">
          {oldYears.map((y) => {
            const files = papers.filter((p) => p.id.startsWith(String(y)));
            const notes = Object.keys(journal).filter(
              (k) => k.startsWith("paper-" + y) && journal[k].note,
            ).length;
            return (
              <button
                key={y}
                className="panel yearCard"
                onClick={() => jump(files[0].id, files[0].starts[0])}
              >
                <div className="row">
                  <span className="ico teal">
                    <BookOpen />
                  </span>
                  <ArrowRight />
                </div>
                <h3>{y}</h3>
                <small>
                  {files.reduce((n, p) => n + p.pages, 0)} pages
                  {notes ? " · " + notes + " with notes" : ""}
                </small>
              </button>
            );
          })}
        </div>
        <a
          className="link mt"
          href="https://gate2024.iisc.ac.in/download/"
          target="_blank"
          rel="noreferrer"
        >
          Source · IISc GATE paper archive <ArrowRight />
        </a>
      </>
    );
  const group = paper.starts.filter((start) => start <= page).length - 1;
  const key = paper.keys[Math.max(0, group)];
  const start = paper.starts[Math.max(0, group)];
  const saved = Array.from({ length: paper.pages }, (_, i) => i + 1).filter(
    (n) => journal["paper-" + code + "-" + n]?.note,
  );
  const controls = (
    <div className="row">
      <button
        className="btn"
        aria-label="Previous page"
        disabled={page === 1}
        onClick={() => jump(code, page - 1)}
      >
        <ChevronLeft />
      </button>
      <select
        aria-label="Page number"
        value={page}
        onChange={(e) => jump(code, +e.target.value)}
      >
        {Array.from({ length: paper.pages }, (_, i) => (
          <option key={i} value={i + 1}>
            Page {i + 1} of {paper.pages}
          </option>
        ))}
      </select>
      <button
        className="btn"
        aria-label="Next page"
        disabled={page === paper.pages}
        onClick={() => jump(code, page + 1)}
      >
        <ChevronRight />
      </button>
    </div>
  );
  return (
    <>
      <button className="link" onClick={() => jump("")}>
        <ArrowLeft />
        All years
      </button>
      <div className="title row mt">
        <div>
          <h1>GATE EC {title(code)}</h1>
          <p>Full paper · Study mode</p>
        </div>
        <select
          aria-label="Archive paper"
          value={code}
          onChange={(e) => jump(e.target.value)}
        >
          {papers.map((p) => (
            <option key={p.id} value={p.id}>
              {title(p.id)}
            </option>
          ))}
        </select>
      </div>
      <div className="layout reader">
        <section className="panel">
          {controls}
          {failed ? (
            <p role="alert">
              Page unavailable. Run the archive importer or open the{" "}
              <a href="https://gate2024.iisc.ac.in/download/">
                official archive
              </a>
              .
            </p>
          ) : (
            <button
              className="sheet"
              aria-label="Enlarge page"
              onClick={() => expand(true)}
            >
              <img
                key={url}
                src={url}
                onError={() => fail(true)}
                alt={"GATE EC " + title(code) + " page " + page}
              />
            </button>
          )}
          <button className="link mt" onClick={() => expand(true)}>
            <Expand />
            Enlarge
          </button>
        </section>
        <section className="panel">
          <h3>Paper navigation</h3>
          {paper.starts.length > 1 && (
            <div className="actions mt">
              {paper.starts.map((n, i) => (
                <button
                  className={"btn " + (i === group ? "primary" : "")}
                  key={n}
                  onClick={() => jump(code, n)}
                >
                  Set {i + 1}
                </button>
              ))}
            </div>
          )}
          {key ? (
            <button
              className="link mt"
              onClick={() => jump(code, page >= key ? start : key)}
            >
              {page >= key ? "Back to questions" : "View answer key"}{" "}
              <ArrowRight />
            </button>
          ) : (
            <p>
              {code === "2015"
                ? "This paper includes answers alongside some questions."
                : "The source includes four booklet codes and no separate key."}
            </p>
          )}
          <hr />
          <h3>Answer notes</h3>
          <p>Page {page} · Save your responses or working here.</p>
          <textarea
            className="mt"
            aria-label="Page notes"
            maxLength={2000}
            value={draft}
            disabled={busy}
            onChange={(e) => write(e.target.value)}
            placeholder="Q1 — B, Q2 — 4.25…"
          />
          <button
            className="btn primary wide mt"
            disabled={busy || !dirty}
            onClick={store}
          >
            {busy ? "Saving…" : !dirty && draft ? "Saved" : "Save notes"}
          </button>
          {error && <p role="alert">{error}</p>}
          {saved.length > 0 && (
            <>
              <h3 className="mt">Pages with notes</h3>
              <div className="actions mt">
                {saved.map((n) => (
                  <button className="btn" key={n} onClick={() => jump(code, n)}>
                    {n}
                  </button>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
      {zoom && (
        <div className="zoom" role="dialog" aria-label="Paper page">
          <button className="btn" onClick={() => expand(false)}>
            <X />
            Close
          </button>
          <img src={url} alt={"GATE EC " + title(code) + " page " + page} />
        </div>
      )}
    </>
  );
}
