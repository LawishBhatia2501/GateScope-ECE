import { isTemporary } from "./attempt";
import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  Calculator,
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  FileText,
  Info,
  PanelRight,
  X,
} from "lucide-react";
import { type Q, type Run, type Report, subjects } from "./model";
import { useExamSync } from "./useExamSync";
import { Calc, Question, useWarmQuestions } from "./Exam";

const states = [
  "Not Visited",
  "Not Answered",
  "Answered",
  "Marked for Review",
  "Answered & Marked for Review",
];
const sectionNames = [
  "General Aptitude",
  "EC Electronics and Communication Engineering",
];
const provisional =
  "Practice estimate only. The published 2013 archive has no separate final key. GateScope uses independently worked answers for this booklet.";
export function titleFor(code: string) {
  if (code.startsWith("mock-")) return "Original mock " + code.slice(-2);
  const [year, set] = code.split("-");
  return (
    "GATE EC " +
    year +
    (set
      ? year === "2013"
        ? " · Booklet " + "ABCD"[+set - 1]
        : " · Session " + set
      : year === "2012"
        ? " · Booklet A"
        : "")
  );
}
export function Library({
  papers,
  history,
  active,
  review,
  resume,
  pick,
}: {
  papers: string[];
  history: Report[];
  active: Run | null;
  review: (r: Report) => void;
  resume: () => void;
  pick: (code: string) => void;
}) {
  const latest = active?.paper || history.find((r) => r.paper)?.paper;
  const [view, set] = useState(
    latest?.startsWith("mock")
      ? "original"
      : latest && +latest.slice(0, 4) < 2022
        ? "older"
        : "recent",
  );
  const tabs = [
    ["recent", "2022–2026"],
    ["older", "2012–2021"],
    ["original", "10 original mocks"],
  ];
  const choices = papers.filter((p) =>
    view === "original"
      ? p.startsWith("mock")
      : view === "recent"
        ? +p >= 2022
        : +p.slice(0, 4) < 2022,
  );
  return (
    <div className="stack">
      <div className="actions">
        {tabs.map(([k, t]) => (
          <button
            key={k}
            className={"btn " + (view === k ? "primary" : "")}
            onClick={() => set(k)}
          >
            {t}
          </button>
        ))}
      </div>
      {view === "older" && (
        <p>
          Versions of the 2013 paper rearrange the same questions. {provisional}
        </p>
      )}
      {view === "original" && (
        <p>
          Ten GateScope practice forms with worked answers. Related problems use
          different values and shuffled choices.
        </p>
      )}
      {choices.map((code) => {
        const past = history.filter((r) => r.paper === code);
        const current = active?.paper === code;
        return (
          <section key={code} className="panel row">
            <div className="flex">
              <span className="ico blue">
                <FileText />
              </span>
              <div>
                <h3>{titleFor(code)}</h3>
                <p>65 questions · 100 marks · 180 min</p>
                {code.startsWith("2013") && <small>Provisional scoring</small>}
                {past.length > 0 && (
                  <small>
                    Last {past[0].score} · Best{" "}
                    {Math.max(...past.map((r) => r.score))} / 100 ·{" "}
                    {past.length} {past.length === 1 ? "attempt" : "attempts"}
                  </small>
                )}
                {current && (
                  <small>
                    In progress ·{" "}
                    {Object.values(active.answers).filter(Boolean).length} saved
                  </small>
                )}
              </div>
            </div>
            <div className="actions">
              {current && (
                <button className="link" onClick={() => pick(code)}>
                  Start over
                </button>
              )}
              {past.length > 0 && (
                <button className="link" onClick={() => review(past[0])}>
                  Last report
                </button>
              )}
              <button
                className="btn primary"
                onClick={current ? resume : () => pick(code)}
              >
                {current
                  ? "Continue paper"
                  : past.length
                    ? "Retake paper"
                    : "Start paper"}{" "}
                <ChevronRight />
              </button>
            </div>
          </section>
        );
      })}
    </div>
  );
}
function heading() {
  return (
    <div className="cbtHeading">
      <img width="41" src="/logo.svg" alt="" />
      <div>
        <b>GRADUATE APTITUDE TEST IN ENGINEERING</b>
        <small>GateScope ECE · Independent practice examination</small>
      </div>
    </div>
  );
}
function Profile({ name }: { name: string }) {
  return (
    <div className="candidate">
      <CircleUserRound strokeWidth={1.2} />
      <strong>{name}</strong>
    </div>
  );
}
function Badge({ state, children }: { state: number; children: ReactNode }) {
  return <span className={"token token" + state}>{children}</span>;
}
function Rules() {
  return (
    <div className="rules">
      <h2>General Instructions</h2>
      <h3>Please read the following carefully.</h3>
      <ol>
        <li>
          The duration of this examination is <b>180 minutes</b>. The server
          sets the timer. The countdown at the top right shows the remaining
          time.
        </li>
        <li>
          At zero, the exam ends automatically. Only saved responses are scored.
          Closing this window does not pause the timer.
        </li>
        <li>
          The left panel shows one question at a time. Use the section tabs and
          the question palette to navigate.
        </li>
        <li>
          The palette shows the status of each question.
          <div className="statusGuide">
            {[
              "You have not visited the question yet.",
              "You visited the question without saving a response.",
              "You saved a response. It will be evaluated.",
              "You marked the question for review without answering.",
              "You saved a response and marked it for review. It will be evaluated.",
            ].map((t, i) => (
              <div key={t}>
                <Badge state={i}>{i + 1}</Badge>
                {t}
              </div>
            ))}
          </div>
        </li>
        <li>
          Use <b>Save &amp; Next</b> to store your response.{" "}
          <b>Mark for Review &amp; Next</b> saves any response and adds a review
          flag. Direct navigation discards unsaved edits.
        </li>
        <li>
          Use <b>Clear Response</b> to remove an answer, then save. Use the
          calculator at the top right and the on-screen keypad for numerical
          answers.
        </li>
      </ol>
    </div>
  );
}
function Marking({ code }: { code: string }) {
  return (
    <div className="rules">
      <h2>Paper Instructions</h2>
      <h3>{titleFor(code)}</h3>
      <p>
        The paper carries 100 marks. General Aptitude has 10 questions worth 15
        marks. Electronics and Communication Engineering includes Engineering
        Mathematics and has 55 questions worth 85 marks.
      </p>
      <ul>
        <li>
          For MCQs, select one option. A wrong answer costs one third of the
          question’s marks.
        </li>
        <li>
          For MSQs, select every correct option. Only the exact set earns marks.
        </li>
        <li>
          For NAT questions, enter a number within the accepted range. Follow
          the rounding instructions.
        </li>
        <li>
          Incorrect MSQs and NATs and unanswered questions carry no penalty.
          Questions designated MTA receive full marks for everyone.
        </li>
        {/^201[23]/.test(code) && (
          <li>
            The second answer in each linked pair earns marks only if the first
            is correct. The second answer has no penalty.
          </li>
        )}
        <li>
          Questions are organized by section. The printed question number can
          differ from the palette number. Follow the paper shown.
        </li>
      </ul>
      {code.startsWith("2013") && <p className="notice">{provisional}</p>}
      <p>
        {code.startsWith("mock-")
          ? "This is original GateScope practice material."
          : "This simulation uses archived GATE questions."}{" "}
        You can submit early after checking the response summary.
      </p>
    </div>
  );
}
export function Instructions({
  code,
  name,
  back,
  begin,
  busy,
  alerts,
}: {
  code: string;
  name: string;
  back: () => void;
  begin: () => void;
  busy: boolean;
  alerts: ReactNode;
}) {
  const [next, step] = useState(false),
    [agree, accept] = useState(false);
  return (
    <div className="cbt intro">
      {heading()}
      <div className="introGrid">
        <section>
          <h1>Instructions</h1>
          <div className="introScroll" key={String(next)}>
            {next ? <Marking code={code} /> : <Rules />}
          </div>
          <div className="introBottom">
            {alerts}
            {next && (
              <label>
                <input
                  type="checkbox"
                  checked={agree}
                  onChange={(e) => accept(e.target.checked)}
                />{" "}
                I have read and understood the instructions. I am ready to
                begin.
              </label>
            )}
            <div className="row">
              <button
                onClick={() => (next ? step(false) : back())}
                className="examBtn"
              >
                <ChevronLeft />
                {next ? "Previous" : "Mock tests"}
              </button>
              {next ? (
                <button
                  className="examBtn blueBtn"
                  disabled={!agree || busy}
                  onClick={begin}
                >
                  I am ready to begin
                </button>
              ) : (
                <button className="examBtn" onClick={() => step(true)}>
                  Next <ChevronRight />
                </button>
              )}
            </div>
          </div>
        </section>
        <div className="introSide">
          <Profile name={name} />
        </div>
      </div>
      <div className="examFoot">GateScope · {titleFor(code)}</div>
    </div>
  );
}
function status(a: Run, id: string) {
  const flag = a.flags.includes(id);
  return flag
    ? a.answers[id]
      ? 4
      : 3
    : a.answers[id]
      ? 2
      : a.visited?.includes(id)
        ? 1
        : 0;
}
const count = (a: Run, ids: string[], i: number) =>
  ids.filter((id) => status(a, id) === i).length;
function Keypad({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  function append(k: string) {
    const v =
      k === "⌫"
        ? value.slice(0, -1)
        : k === "±"
          ? value.startsWith("-")
            ? value.slice(1)
            : "-" + value
          : value + k;
    if (/^-?\d*\.?\d*$/.test(v) && v.length <= 30) onChange(v);
  }
  return (
    <div className="natpad">
      <input
        inputMode="decimal"
        aria-label="Numerical answer"
        value={value}
        onChange={(e) => {
          if (/^-?\d*\.?\d*$/.test(e.target.value)) onChange(e.target.value);
        }}
        maxLength={30}
      />
      {["7", "8", "9", "4", "5", "6", "1", "2", "3", "±", "0", ".", "⌫"].map(
        (k) => (
          <button key={k} onClick={() => append(k)}>
            {k}
          </button>
        ),
      )}
    </div>
  );
}
export function CBT({
  initial,
  name,
  map,
  offset,
  exit,
}: {
  initial: Run;
  name: string;
  map: Record<string, Q>;
  offset: number;
  exit: (r?: Report, parked?: Run) => Promise<void>;
}) {
  const {
    a,
    draft,
    change,
    busy,
    saving,
    syncError,
    conflict,
    retry,
    move,
    finish,
  } = useExamSync(initial, offset, exit);
  useWarmQuestions(a, map);
  const [error, warn] = useState(""),
    [popup, show] = useState(""),
    [calc, openCalc] = useState(false),
    [collapsed, collapse] = useState(() => innerWidth < 860);
  const remaining = () =>
    Math.max(0, Math.ceil((initial.end - Date.now() - offset) / 1000));
  const [seconds, tick] = useState(remaining);
  const main = useRef<HTMLDivElement>(null);
  const id = a.ids[a.index],
    q = map[id],
    dirty = (a.answers[id] || "") !== draft;
  const section = a.index < 10 ? 0 : 1;
  const sections = [a.ids.slice(0, 10), a.ids.slice(10)];
  const ids = sections[section];
  const time =
    Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  useEffect(() => {
    const i = setInterval(() => tick(remaining()), 350);
    return () => clearInterval(i);
  }, []);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (popup) show("");
      else if (calc) openCalc(false);
      else if (innerWidth < 860) collapse(true);
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [popup, calc]);
  const expired = useRef(false);
  useEffect(() => {
    if (!seconds && !busy && !expired.current) {
      expired.current = true;
      show("");
      finish("submit");
    }
  }, [seconds, busy]);
  function navigate(index: number, mode = "jump") {
    if (busy || !seconds) return;
    const next = {
      ...a,
      index,
      answers: { ...a.answers },
      flags: a.flags.filter((i) => i !== id),
    };
    if (mode === "jump") {
      next.flags = a.flags;
    } else {
      if (draft && q.kind === "NAT" && !/^-?(?:\d+\.?\d*|\.\d+)$/.test(draft)) {
        warn("Enter a complete number or clear the response.");
        return;
      }
      if (draft) next.answers[id] = draft;
      else delete next.answers[id];
      if (mode === "review" || (mode === "submit" && a.flags.includes(id)))
        next.flags.push(id);
    }
    warn("");
    move(next);
    if (mode === "submit") finish("submit");
    if (main.current) main.current.scrollTop = 0;
    if (innerWidth < 860) collapse(true);
  }
  const after = a.index === 64 ? 0 : a.index + 1;
  const marks = q.kind !== "MCQ" || q.requires ? "0" : q.marks + "/3";
  const close = () => show("");
  return (
    <div className={"cbt running " + (collapsed ? "fold" : "")}>
      {heading()}
      <div className="topstrip">
        <strong>{a.title}</strong>
        <button onClick={() => show("instructions")}>
          <Info />
          Instructions
        </button>
        <button onClick={() => show("paper")}>
          <FileText />
          Question Paper
        </button>
        <button aria-label="Exam options" onClick={() => show("leave")}>
          <X />
        </button>
      </div>
      <div className="examGrid">
        <div className="live">
          <div className="subjectstrip">
            <b>EC Electronics and Communication Engineering</b>
            <button aria-label="Calculator" onClick={() => openCalc(!calc)}>
              <Calculator />
            </button>
            <button
              aria-label="Toggle question palette"
              onClick={() => collapse(!collapsed)}
            >
              <PanelRight />
            </button>
          </div>
          <div className="sectrow">
            <b>Sections</b>
            <strong className={seconds < 300 ? "danger" : ""}>
              Time Left : {time}
            </strong>
          </div>
          <div className="sectTabs">
            {sectionNames.map((n, i) => (
              <button
                key={n}
                aria-pressed={section === i}
                onClick={() => navigate(i ? 10 : 0)}
              >
                {n}
                <Info />
              </button>
            ))}
          </div>
          <div className="questionbar">
            <b>Question Type: {q.kind}</b>
            <span>
              Marks for correct answer: <b>{q.marks}</b> | Negative Marks:{" "}
              <em>{marks}</em>
            </span>
          </div>
          {syncError && (
            <div className="alert" role="alert">
              {syncError}
              {conflict ? (
                <button onClick={() => location.reload()}>Reload</button>
              ) : (
                <button onClick={() => retry()}>Retry now</button>
              )}
            </div>
          )}
          {error && (
            <div role="alert" className="alert">
              {error}
              <button onClick={() => location.reload()}>Reload</button>
            </div>
          )}
          <div className="workarea" ref={main}>
            <h2>
              Question No. {section ? a.index - 9 : a.index + 1}{" "}
              {q.legacy && <small>Printed Q{q.printed}</small>}
            </h2>
            <div className="stem" inert={busy}>
              <Question key={id} q={q} exam priority />
              {q.kind === "NAT" ? (
                <Keypad value={draft} onChange={change} />
              ) : (
                <div className="examOptions">
                  {["A", "B", "C", "D"].map((letter, i) => (
                    <label key={letter}>
                      <input
                        name="response"
                        type={q.kind === "MCQ" ? "radio" : "checkbox"}
                        checked={draft.includes(letter)}
                        onChange={() =>
                          change(
                            q.kind === "MCQ"
                              ? letter
                              : draft.includes(letter)
                                ? draft.replace(letter, "")
                                : [...draft, letter].sort().join(""),
                          )
                        }
                      />{" "}
                      <span>
                        {letter}
                        {q.options ? ". " + q.options[i] : ""}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="examControls">
            <button
              className="examBtn"
              disabled={busy}
              onClick={() => navigate(after, "review")}
            >
              Mark for Review &amp; Next
            </button>
            <button
              className="examBtn"
              disabled={busy}
              onClick={() => change("")}
            >
              Clear Response
            </button>
            <button
              className="examBtn blueBtn"
              disabled={busy}
              onClick={() => navigate(after, "save")}
            >
              Save &amp; Next
            </button>
            <button
              className="examBtn mobileSubmit"
              disabled={busy}
              onClick={() => show("submit")}
            >
              Submit
            </button>
          </div>
        </div>
        {!collapsed && (
          <section className="examSide">
            <Profile name={name} />
            <div className="legend">
              {states.map((s, i) => (
                <div key={s}>
                  <Badge state={i}>{count(a, ids, i)}</Badge>
                  {s}
                  {i === 4 ? " (will be evaluated)" : ""}
                </div>
              ))}
            </div>
            <h3>{sectionNames[section]}</h3>
            <b>Choose a Question</b>
            <div className="questionGrid">
              {ids.map((k, i) => (
                <button
                  key={k}
                  aria-current={k === id}
                  aria-label={
                    "Question " + (i + 1) + ", " + states[status(a, k)]
                  }
                  onClick={() => navigate(a.ids.indexOf(k))}
                >
                  <Badge state={status(a, k)}>{i + 1}</Badge>
                </button>
              ))}
            </div>
            <div className="submitbar">
              <button
                className="examBtn blueBtn"
                disabled={busy}
                onClick={() => show("submit")}
              >
                Submit
              </button>
            </div>
          </section>
        )}
      </div>
      <div className="examFoot" aria-live="polite">
        {busy
          ? "Finishing…"
          : dirty
            ? "Unsaved response · Use Save & Next or Mark for Review & Next"
            : saving
              ? "Syncing responses…"
              : isTemporary(a)
                ? "Guest · Refreshing clears your test"
                : "GateScope · " +
                  (a.paper?.startsWith("2013")
                    ? "Provisional key"
                    : "Practice examination")}
      </div>
      {calc && <Calc close={() => openCalc(false)} />}
      {popup && (
        <div className="cbtOverlay">
          <div className="cbtDialog" role="dialog">
            <div className="row">
              <h2>
                {
                  (
                    {
                      submit: "Exam Summary",
                      instructions: "Instructions",
                      paper: "Question Paper",
                      leave: "Exam options",
                      discard: "Discard this attempt?",
                    } as Record<string, string>
                  )[popup]
                }
              </h2>
              <button aria-label="Close" onClick={close}>
                <X />
              </button>
            </div>
            {popup === "instructions" && (
              <>
                <Rules />
                <Marking code={a.paper!} />
              </>
            )}
            {popup === "paper" && (
              <div className="paperPreview">
                {a.ids.map((qid, i) => (
                  <div key={qid}>
                    <button
                      className="link"
                      onClick={() => {
                        close();
                        navigate(i);
                      }}
                    >
                      {i < 10 ? "GA" : "EC"} · Q{i < 10 ? i + 1 : i - 9}
                    </button>
                    <Question q={map[qid]} exam />
                    {map[qid].options?.map((o, j) => (
                      <p key={j}>
                        {"ABCD"[j]}. {o}
                      </p>
                    ))}
                  </div>
                ))}
              </div>
            )}
            {popup === "leave" && (
              <>
                <p>
                  Your timer continues after you return to the study desk.
                  Unsaved edits will be lost.
                </p>
                <div className="actions mt">
                  <button className="examBtn" onClick={() => show("discard")}>
                    Discard session
                  </button>
                  <button
                    className="examBtn blueBtn"
                    onClick={() => {
                      close();
                      finish("park");
                    }}
                  >
                    Study desk
                  </button>
                </div>
              </>
            )}
            {popup === "discard" && (
              <>
                <p>This removes the active test and all its responses.</p>
                <button
                  className="examBtn"
                  onClick={() => {
                    close();
                    finish("discard");
                  }}
                >
                  Confirm discard
                </button>
              </>
            )}
            {popup === "submit" && (
              <>
                <div className="tableWrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Section</th>
                        {states.map((s) => (
                          <th key={s}>{s}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {sections.map((group, j) => (
                        <tr key={j}>
                          <td>{j ? "EC" : "GA"}</td>
                          {states.map((s, i) => (
                            <td key={s}>{count(a, group, i)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p>
                  {Object.values(a.answers).filter(Boolean).length} of 65
                  responses saved. Saved answers marked for review count toward
                  your score.
                </p>
                {saving && (
                  <p>Syncing changes. Submission will wait for the server.</p>
                )}
                {dirty && (
                  <p className="notice">
                    Your current edit is unsaved. Save and submit to include it,
                    or return to the exam to keep working.
                  </p>
                )}
                <div className="actions mt">
                  <button className="examBtn" onClick={close}>
                    Return to exam
                  </button>
                  <button
                    className="examBtn blueBtn"
                    onClick={() => {
                      close();
                      if (dirty) navigate(a.index, "submit");
                      else finish("submit");
                    }}
                  >
                    {dirty ? "Save and submit" : "Confirm submission"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
export function Breakdown({
  report,
  map,
}: {
  report: Report;
  map: Record<string, Q>;
}) {
  const groups = new Map<
    string,
    { score: number; max: number; loss: number; miss: number }
  >();
  for (const id of report.ids) {
    const q = map[id],
      v = report.revealed[id],
      name = subjects[q.subject] || "Electronics & Communication";
    const g = groups.get(name) || { score: 0, max: 0, loss: 0, miss: 0 };
    g.score += v.thirds;
    g.max += q.marks;
    g.loss += Math.max(0, -v.thirds);
    if (v.thirds <= 0) g.miss++;
    groups.set(name, g);
  }
  return (
    <div className="panel mt">
      <h3>Score breakdown</h3>
      {report.paper?.startsWith("2013") && (
        <p className="notice">{provisional}</p>
      )}
      <div className="tableWrap">
        <table>
          <thead>
            <tr>
              <th>Subject</th>
              <th>Score</th>
              <th>Penalty</th>
              <th>Missed</th>
            </tr>
          </thead>
          <tbody>
            {[...groups]
              .sort(
                (a, b) =>
                  b[1].max - b[1].score / 3 - (a[1].max - a[1].score / 3),
              )
              .map(([key, g]) => (
                <tr key={key}>
                  <td>{key}</td>
                  <td>
                    {+(g.score / 3).toFixed(2)} / {g.max}
                  </td>
                  <td>{+(g.loss / 3).toFixed(2)}</td>
                  <td>{g.miss}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {report.ids.some((id) => !map[id].legacy) && (
        <p>
          Topics to revisit ·{" "}
          {[
            ...new Set(
              report.ids
                .filter((id) => report.revealed[id].thirds <= 0)
                .sort(
                  (x, y) =>
                    Number(!!report.answers[y]) - Number(!!report.answers[x]),
                )
                .map((id) => map[id].topic),
            ),
          ]
            .slice(0, 6)
            .join(", ") || "None"}
        </p>
      )}
    </div>
  );
}
