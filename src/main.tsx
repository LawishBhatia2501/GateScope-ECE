import { SignIn } from "./SignIn";
import { beginAttempt } from "./attempt";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Bookmark,
  ChartNoAxesColumn,
  ChevronRight,
  Clock3,
  FileText,
  GraduationCap,
  History,
  House,
  Layers,
  Library,
  ListFilter,
  Menu,
  Moon,
  Pencil,
  Play,
  RotateCcw,
  Search,
  Sun,
  Target,
  Timer,
  UserRound,
  X,
} from "lucide-react";
import {
  type State,
  type Page,
  type Run,
  type Report,
  type Q,
  type Verdict,
  type Journal,
  api,
  subjects,
  symbols,
  years,
  label,
  names,
  missed,
  description,
  date,
  duration,
} from "./model";
import { guide } from "./guide";
import { Exam, Question, Feedback, imageUrl } from "./Exam";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/manrope";
import "./app.css";
import "./cbt.css";
import {
  CBT,
  Instructions,
  Library as Papers,
  titleFor,
  Breakdown,
} from "./CBT";
import {
  ReviewTools,
  selectedQuestions,
  type ReviewFilter,
} from "./ReviewTools";
import { Archive } from "./Archive";

const nav = [
  ["desk", "Study desk", House],
  ["bank", "PYQ bank", Library],
  ["archive", "15-year archive", Layers],
  ["lab", "Study guide", BookOpen],
  ["mock", "Mock tests", Timer],
  ["revision", "Revision", Bookmark],
  ["history", "Performance", ChartNoAxesColumn],
] as const;
const source = "https://gate2026.iitg.ac.in/";
const colors = ["blue", "teal", "amber", "purple", "pink", "sky"];
const pyqs = (q: Q) => !!q.year && !q.legacy;
const today = (time: number) =>
  new Date(time).toDateString() === new Date().toDateString();
function Wave({
  sampling,
  frequency = 4,
}: {
  sampling?: number;
  frequency?: number;
}) {
  const rate = sampling ?? 13;
  const y = (x: number) =>
    sampling
      ? 131 - 72 * Math.cos((2 * Math.PI * frequency * (x - 10)) / 442)
      : 131 -
        75 * Math.sin((x - 30) * 0.039) * (0.67 - 0.32 * Math.cos(x * 0.016));
  const points = Array.from({ length: 460 }, (_, i) => i + "," + y(i)).join(
    " ",
  );
  return (
    <svg
      className="wave"
      viewBox="0 0 460 260"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <pattern
          id="square"
          width="21"
          height="21"
          patternUnits="userSpaceOnUse"
        >
          <path d="M21 0H0V21" fill="none" stroke="#9db7ff" opacity=".25" />
        </pattern>
        <linearGradient id="fog" x1="0" x2="0" y1="0" y2="1">
          <stop stopColor="#60dfef" stopOpacity=".32" />
          <stop offset="1" stopColor="#5987ff" stopOpacity=".03" />
        </linearGradient>
      </defs>
      <rect width="460" height="260" fill="url(#square)" />
      <path d="M0 131H460" stroke="#bfd9ff" opacity=".65" />
      <polygon points={"0,131 " + points + " 460,131"} fill="url(#fog)" />
      <polyline
        points={points}
        stroke="#92b9ff"
        strokeWidth="2.6"
        fill="none"
      />
      {Array.from({ length: rate + 1 }, (_, i) => {
        const x = 10 + (i * 442) / rate;
        return (
          <g key={i}>
            <path
              d={"M" + x + " 131V" + y(x)}
              stroke="#69efd2"
              strokeWidth="1.4"
            />
            <circle cx={x} cy={y(x)} fill="#a8ffe0" stroke="#297689" r="4.5" />
          </g>
        );
      })}
      <text x="305" y="42" fill="#b4dcff" fontFamily="monospace" fontSize="13">
        x[n] = x(nTₛ)
      </text>
    </svg>
  );
}
function TopicIcon({ i }: { i: number }) {
  const Icon = symbols[i] || FileText;
  return (
    <span className={"ico " + colors[i % colors.length]}>
      <Icon />
    </span>
  );
}
const catalogPromise = api<Q[]>("catalog");
type Selection = Parameters<typeof beginAttempt>[0];
const selectionFor = (run: Run): Selection => ({
  title: run.title,
  ids: run.ids,
  paper: run.paper,
  minutes: run.end ? Math.round((run.end - run.started) / 60000) : 0,
});
function App() {
  const [s, set] = useState<State>(),
    [page, setPage] = useState<Page>("desk"),
    [report, setReport] = useState<Report>(),
    [error, err] = useState(""),
    [busy, lock] = useState(false),
    [menu, openMenu] = useState(false);
  const [modal, open] = useState(""),
    [dark, theme] = useState(localStorage.getItem("mode") === "dark"),
    [query, search] = useState(""),
    [subject, choose] = useState(-1),
    [topic, pickTopic] = useState(""),
    [year, pickYear] = useState(0),
    [type, pickType] = useState(""),
    [filter, apply] = useState(""),
    [limit, size] = useState(10),
    [mins, minutes] = useState(20),
    [chapter, chapterSet] = useState(0),
    [freq, tune] = useState(4),
    [sample, sampleAt] = useState(12),
    [replacement, offer] = useState<Selection>(),
    [checking, check] = useState(true),
    [clientId, google] = useState<string>();
  const guest = useRef(false);
  const delta = useRef(0);
  const [reviewFilter, filterReview] = useState<ReviewFilter>("All");
  const [pendingPaper, prepare] = useState("");
  useEffect(() => {
    if (!pendingPaper || !s) return;
    const first = s.catalog.find((q) => q.paper === pendingPaper);
    if (first && !first.text) {
      const image = new Image();
      image.src = imageUrl(first);
    }
  }, [pendingPaper, s?.catalog]);
  function go(next: Page) {
    openMenu(false);
    open("");
    setPage(next);
    window.scrollTo(0, 0);
  }
  function inspect(r: Report) {
    filterReview("All");
    setReport(r);
    go("report");
  }
  async function enterGuest() {
    guest.current = true;
    err("");
    try {
      set({
        name: null,
        active: null,
        history: [],
        journal: {},
        target: 10,
        expired: false,
        serverTime: Date.now(),
        catalog: await catalogPromise,
      });
    } catch (e) {
      err(description(e));
    }
  }
  async function loadProfile() {
    const data = await api<
      Omit<State, "catalog"> & { googleClientId?: string }
    >("state?compact=true");
    if (guest.current) return;
    google(data.googleClientId);
    if (!data.name) return;
    delta.current = data.serverTime - Date.now();
    const catalog = await catalogPromise;
    if (guest.current) return;
    set({ ...data, catalog });
    if (data.expired) inspect(data.history[0]);
  }
  useEffect(() => {
    catalogPromise.catch(() => {});
    loadProfile()
      .catch((e) => {
        if (!guest.current) err(description(e));
      })
      .finally(() => check(false));
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) location.reload();
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);
  async function leaveExam(r?: Report, parked?: Run) {
    if (r) {
      set(
        (prev) =>
          prev && {
            ...prev,
            active: null,
            history: prev.name ? [r, ...prev.history] : [],
          },
      );
      inspect(r);
    } else {
      set((prev) => prev && { ...prev, active: parked ?? null });
      go("desk");
    }
  }
  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    if (s?.name) localStorage.setItem("mode", dark ? "dark" : "light");
  }, [dark, s?.name]);
  useEffect(() => {
    const listener = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        open("");
        openMenu(false);
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
  async function act(f: () => Promise<void>) {
    if (busy) return;
    lock(true);
    err("");
    try {
      await f();
    } catch (e) {
      err(description(e));
    } finally {
      lock(false);
    }
  }
  if (!s)
    return (
      <SignIn
        signedIn={loadProfile}
        checking={checking}
        problem={error}
        clientId={clientId}
        guest={enterGuest}
      >
        <Wave />
      </SignIn>
    );
  const { catalog, history, journal, active, name } = s;
  const map = Object.fromEntries(catalog.map((q) => [q.id, q])) as Record<
    string,
    Q
  >;
  const bank = catalog.filter(pyqs),
    drills = catalog.filter((q) => !q.year && !q.paper);
  const log: Record<string, Verdict> = {};
  for (const r of history.slice().reverse()) Object.assign(log, r.revealed);
  const queue = catalog.filter(
    (q) =>
      missed(log[q.id]) ||
      journal[q.id]?.bookmark ||
      journal[q.id]?.note?.trim(),
  );
  const mistakes = [...new Set(history.flatMap((r) => r.ids))]
    .filter((id) => log[id]?.result === "wrong")
    .map((id) => map[id]);
  const revisionYears = [
    ...new Set(queue.map((q) => q.year).filter(Boolean)),
  ].sort((a, b) => b - a);
  const reviewed = (qs: Q[]) =>
    qs.filter((q) => log[q.id] && log[q.id].result !== "blank").length;
  const attempted = history
    .flatMap((r) => Object.values(r.revealed))
    .filter((v) => ["correct", "wrong"].includes(v.result));
  const accuracy = attempted.length
    ? Math.round(
        (attempted.filter((v) => v.result === "correct").length * 100) /
          attempted.length,
      ) + "%"
    : "—";
  const daily = new Set(
    history
      .filter((h) => today(h.finished))
      .flatMap((h) => h.ids.filter((i) => h.answers[i])),
  ).size;
  const items = (page === "revision" ? queue : bank).filter(
    (q) =>
      (subject < 0 || q.subject === subject) &&
      (!year || year === q.year) &&
      (!topic || topic === q.topic) &&
      (!type || q.kind === type) &&
      (!filter ||
        (filter === "saved"
          ? journal[q.id]?.bookmark
          : filter === "notes"
            ? journal[q.id]?.note?.trim()
            : filter === "unseen"
              ? !log[q.id]
              : filter === "wrong" || filter === "blank"
                ? log[q.id]?.result === filter
                : missed(log[q.id]))) &&
      [q.topic, subjects[q.subject], label(q), q.year, q.text]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  function browse(i = -1, t = "", y = 0, to: Page = "bank") {
    choose(i);
    pickTopic(t);
    pickYear(y);
    pickType("");
    apply("");
    search("");
    go(to);
  }
  function navigate(p: Page) {
    if (p === "revision" || p === "bank") browse(-1, "", 0, p);
    else go(p);
  }
  function launch(selection: Selection) {
    act(async () => {
      const a = await beginAttempt(selection, !name, active || undefined);
      delta.current = a.started - Date.now();
      set((prev) => prev && { ...prev, active: a });
      prepare("");
      go("session");
    });
  }
  function chooseAttempt(selection: Selection) {
    if (active) {
      offer(selection);
      open("resume");
    } else if (selection.paper) prepare(selection.paper);
    else launch(selection);
  }
  function paperSelection(code: string): Selection {
    return {
      title: titleFor(code),
      paper: code,
      minutes: 180,
      ids: catalog.filter((q) => q.paper === code).map((q) => q.id),
    };
  }
  function start(qs: Q[], time = 0, title = "Topic practice") {
    chooseAttempt({ ids: qs.map((q) => q.id), minutes: time, title });
  }
  function custom() {
    size(Math.min(10, items.length));
    minutes(Math.min(180, Math.ceil((Math.min(10, items.length) * 180) / 65)));
    open("custom");
  }
  async function updateBook(data: object) {
    if (!name) {
      const { question, ...fields } = data as {
        question?: string;
        bookmark?: boolean;
        note?: string;
      };
      if (question)
        set(
          (prev) =>
            prev && {
              ...prev,
              journal: {
                ...prev.journal,
                [question]: { ...prev.journal[question], ...fields },
              },
            },
        );
      return;
    }
    const book = await api<Journal>("journal", data);
    set((prev) => prev && { ...prev, journal: book });
  }
  function star(q: Q) {
    let saved = !!journal[q.id]?.bookmark;
    return (
      <button
        aria-label={saved ? "Remove bookmark" : "Bookmark question"}
        aria-pressed={saved}
        className={"icon " + (saved ? "marked" : "")}
        onClick={() =>
          act(() => updateBook({ question: q.id, bookmark: !saved }))
        }
      >
        <Bookmark fill={saved ? "currentColor" : "none"} />
      </button>
    );
  }
  function title(h: string, sub: string, button?: React.ReactNode) {
    return (
      <div className="row title">
        <div>
          <h1>{h}</h1>
          <p>{sub}</p>
        </div>
        {button}
      </div>
    );
  }
  function past(r: Report) {
    return (
      <button key={r.token} className="row past" onClick={() => inspect(r)}>
        <span>
          <b>{r.title}</b>
          <small>
            {date(r.finished)} · {r.ids.length} questions
          </small>
        </span>
        <span className="score">
          {r.score} / {r.maximum} <ChevronRight />
        </span>
      </button>
    );
  }
  const topics = Array.from(
    new Set(
      (page === "revision" ? queue : bank)
        .filter((q) => subject < 0 || q.subject === subject)
        .map((q) => q.topic),
    ),
  ).sort();
  const focus = subject < 0 || !guide[subject] ? 0 : subject;
  const activeChapter =
    guide[focus][Math.min(chapter, guide[focus].length - 1)];
  const chapterBank = bank.filter(
    (q) => q.subject === focus && activeChapter[4].includes(q.topic),
  );
  const selected = drills.concat(
    bank.filter((q) => q.topic === "Sampling theorem"),
  );
  const elapsed = report
    ? Math.max(0, Math.round((report.finished - report.started) / 1000))
    : 0;
  const missList = report
    ? report.ids
        .filter((id) => missed(report.revealed[id]))
        .map((id) => map[id])
    : [];
  const completedPapers = new Set(
    history.flatMap((r) => (r.paper ? [r.paper] : [])),
  ).size;
  const visibleIds = report ? selectedQuestions(report, reviewFilter) : [];
  const authButton = (
    <button
      className="btn"
      onClick={() => {
        open("account");
      }}
    >
      <UserRound />
      {name || "Leave guest"}
    </button>
  );
  const alerts = error && (
    <div className="alert" role="alert">
      {error}
      <button onClick={() => err("")}>
        <X />
      </button>
    </div>
  );
  if (pendingPaper)
    return (
      <Instructions
        code={pendingPaper}
        name={name || "Guest learner"}
        busy={busy}
        alerts={alerts}
        back={() => prepare("")}
        begin={() => launch(paperSelection(pendingPaper))}
      />
    );
  if (page === "session" && active?.paper)
    return (
      <CBT
        name={name || "Guest learner"}
        initial={active}
        offset={delta.current}
        map={map}
        exit={leaveExam}
      />
    );
  if (page === "session" && active)
    return (
      <Exam
        initial={active}
        offset={delta.current}
        map={map}
        star={star}
        exit={leaveExam}
        alerts={alerts}
      />
    );
  return (
    <>
      {menu && (
        <button
          className="veil"
          aria-label="Close menu"
          onClick={() => openMenu(false)}
        />
      )}
      <aside className={menu ? "open" : ""}>
        <button className="brand" onClick={() => go("desk")}>
          <img src="/logo.svg" width="37" height="37" alt="" />
          <strong>
            Gate<span>Scope</span>
            <small>ECE</small>
          </strong>
        </button>
        <div className="eyebrow">Workspace</div>
        <nav>
          {nav.map(([id, text, Icon]) => (
            <button
              className={
                page === id || (page === "report" && id === "history")
                  ? "active"
                  : ""
              }
              key={id}
              onClick={() => navigate(id)}
            >
              <Icon />
              {text}
              {id === "revision" && queue.length > 0 && (
                <span className="badge">{queue.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="asidebottom">
          <div className="eyebrow">GATE resources</div>
          {[
            [
              FileText,
              "EC syllabus",
              "doc/GATE2026_Syllabus/EC_2026_Syllabus.pdf",
            ],
            [Layers, "Past papers", "download.html"],
            [GraduationCap, "Exam pattern", "question-paper-pattern.html"],
          ].map(([Icon, text, path]) => (
            <a
              key={String(path)}
              href={source + path}
              target="_blank"
              rel="noreferrer"
            >
              <Icon />
              {String(text)}
              <ArrowUpRight />
            </a>
          ))}
          <button className="profile flex" onClick={() => open("account")}>
            <div className="avatar">
              {name ? name.slice(0, 2).toUpperCase() : <UserRound />}
            </div>
            <span>
              <b>{name || "Guest learner"}</b>
              <small>{name ? "Account settings" : "Temporary session"}</small>
            </span>
            <ChevronRight />
          </button>
        </div>
      </aside>
      <main>
        <header>
          <div className="row frame">
            <div className="flex">
              <button
                className="mobile icon"
                aria-label="Menu"
                onClick={() => openMenu(true)}
              >
                <Menu />
              </button>
              <span className="crumb">GATE EC</span>
              <ChevronRight className="dim" />
              <b>
                {page === "report"
                  ? "Results"
                  : nav.find((n) => n[0] === page)?.[1]}
              </b>
            </div>
            <div className="flex">
              <button
                aria-label="Toggle color theme"
                className="icon"
                onClick={() => theme(!dark)}
              >
                {dark ? <Sun /> : <Moon />}
              </button>
              {authButton}
            </div>
          </div>
        </header>
        <div className="frame content">
          {alerts}
          {active && (
            <div className="banner row">
              <div>
                <b>{active.title} in progress</b>
                <small>
                  {active.end
                    ? "The timer continues while you browse."
                    : name
                      ? "Your answers have been saved."
                      : "Guest answers last until you refresh or leave."}
                </small>
              </div>
              <div className="actions">
                <button
                  className="btn"
                  onClick={() => chooseAttempt(selectionFor(active))}
                >
                  <RotateCcw /> Start over
                </button>
                <button className="btn primary" onClick={() => go("session")}>
                  Resume <ArrowRight />
                </button>
              </div>
            </div>
          )}
          {page === "desk" && (
            <>
              {title(
                name ? "Welcome, " + name : "Your study desk",
                "Electronics & Communication Engineering",
                <button className="btn" onClick={() => browse()}>
                  <Search />
                  Find a question
                </button>,
              )}
              <div className="layout">
                <section>
                  <div className="hero">
                    <Wave />
                    <div className="heroBody">
                      <span className="overline">
                        <Activity /> Topic lab <i /> Signals & Systems
                      </span>
                      <h2>Sampling theorem</h2>
                      <p>Explore Nyquist rate, reconstruction and aliasing.</p>
                      <div className="actions">
                        <button
                          className="btn mint"
                          onClick={() => {
                            choose(0);
                            chapterSet(1);
                            go("lab");
                          }}
                        >
                          Study topic <ArrowRight />
                        </button>
                        <button
                          className="plain"
                          onClick={() => start(drills, 0, "Sampling practice")}
                        >
                          <Play />
                          Try 5 questions
                        </button>
                      </div>
                    </div>
                  </div>
                  <div className="row section">
                    <h2>Practice by subject</h2>
                    <button className="link" onClick={() => browse()}>
                      {bank.length} graded PYQs <ArrowRight />
                    </button>
                  </div>
                  <div className="subjects">
                    {subjects.map((g, i) => {
                      const list = bank.filter((q) => q.subject === i);
                      return (
                        <button
                          key={g}
                          className="subject"
                          onClick={() => browse(i)}
                        >
                          <TopicIcon i={i} />
                          <div>
                            <b>{g}</b>
                            <small>
                              {list.length} PYQs · {reviewed(list)} reviewed
                            </small>
                          </div>
                          <ChevronRight />
                        </button>
                      );
                    })}
                  </div>
                </section>
                <div className="stack">
                  <section className="panel goal">
                    <div className="row">
                      <h3>Daily goal</h3>
                      <button
                        className="icon"
                        aria-label="Edit daily goal"
                        onClick={() => open("goal")}
                      >
                        <Pencil />
                      </button>
                    </div>
                    <div className="flex goalData">
                      <div
                        className="ring"
                        style={
                          {
                            "--amount":
                              Math.min(100, (daily / s.target) * 100) + "%",
                          } as React.CSSProperties
                        }
                      >
                        <span>
                          <Target />
                        </span>
                      </div>
                      <div>
                        <strong>
                          {daily} <em>/ {s.target}</em>
                        </strong>
                        <small>Questions attempted</small>
                      </div>
                    </div>
                    <div className="row stats">
                      <div>
                        <small>PYQs reviewed</small>
                        <b>
                          {reviewed(bank)} / {bank.length}
                        </b>
                      </div>
                      <div>
                        <small>Accuracy</small>
                        <b>{accuracy}</b>
                      </div>
                    </div>
                  </section>
                  {!!mistakes.length && (
                    <section className="panel">
                      <div className="row">
                        <h3>Retry mistakes</h3>
                        <span className="badge">
                          {mistakes.length} incorrect
                        </span>
                      </div>
                      <p>
                        Start with your most recent mistakes. Correct answers
                        leave this list.
                      </p>
                      <button
                        className="btn wide mt"
                        onClick={() =>
                          start(mistakes.slice(0, 10), 0, "Retry mistakes")
                        }
                      >
                        <RotateCcw />
                        Retry {Math.min(10, mistakes.length)}{" "}
                        {mistakes.length === 1 ? "question" : "questions"}
                      </button>
                    </section>
                  )}
                  <section className="panel mini">
                    <div className="row">
                      <span className="ico blue">
                        <Timer />
                      </span>
                      <span className="badge">
                        <Clock3 />
                        10 min
                      </span>
                    </div>
                    <h3>Sampling mini mock</h3>
                    <p>5 original questions · 8 marks</p>
                    <div className="flex pills">
                      {["MCQ", "MSQ", "NAT"].map((t) => (
                        <span key={t} className="tag">
                          {t}
                        </span>
                      ))}
                    </div>
                    <button
                      className="btn primary wide"
                      onClick={() => start(drills, 10, "Sampling mini mock")}
                    >
                      <Play /> Start mini mock
                    </button>
                  </section>
                  <section className="panel">
                    <h3>Revision queue</h3>
                    <p>{queue.length} saved or missed questions</p>
                    <button
                      className="link mt"
                      onClick={() => navigate("revision")}
                    >
                      Review questions <ArrowRight />
                    </button>
                  </section>
                </div>
              </div>
              {history.length > 0 && (
                <section className="panel mt">
                  <h3>Recent sessions</h3>
                  {history.slice(0, 3).map(past)}
                </section>
              )}
            </>
          )}
          {page === "archive" && (
            <Archive
              journal={journal}
              save={updateBook}
              browse={(year) => browse(-1, "", year)}
            />
          )}
          {(page === "bank" || page === "revision") && (
            <>
              {title(
                page === "bank" ? "Previous year questions" : "Revision queue",
                page === "bank"
                  ? "GATE EC · 2022–2026 · Graded questions and final keys"
                  : "Return to notes, bookmarks, incorrect answers and skipped questions.",
              )}
              {page === "bank" && (
                <div className="row banner">
                  <b>Looking for an earlier paper?</b>
                  <button className="link" onClick={() => go("archive")}>
                    Browse 2012–2026 <ArrowRight />
                  </button>
                </div>
              )}
              <div className="panel filters">
                <label className="search">
                  <Search />
                  <input
                    placeholder="Search topics, subjects or Q38"
                    aria-label="Search questions"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                </label>
                <div className="fields">
                  <select
                    aria-label="Subject"
                    value={subject}
                    onChange={(e) => {
                      choose(+e.target.value);
                      pickTopic("");
                    }}
                  >
                    <option value={-1}>All subjects</option>
                    {page === "revision" &&
                      queue.some((q) => q.subject === 10) && (
                        <option value={10}>Earlier EC papers</option>
                      )}
                    {subjects.map((g, i) => (
                      <option value={i} key={i}>
                        {g}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Topic"
                    value={topic}
                    onChange={(e) => pickTopic(e.target.value)}
                  >
                    <option value="">All topics</option>
                    {topics.map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Year"
                    value={year}
                    onChange={(e) => pickYear(+e.target.value)}
                  >
                    <option value={0}>All years</option>
                    {(page === "revision" ? revisionYears : years).map((y) => (
                      <option key={y}>{y}</option>
                    ))}
                  </select>
                  <select
                    aria-label="Type"
                    value={type}
                    onChange={(e) => pickType(e.target.value)}
                  >
                    <option value="">All types</option>
                    <option>MCQ</option>
                    <option>MSQ</option>
                    <option>NAT</option>
                  </select>
                  <select
                    aria-label="Status"
                    value={filter}
                    onChange={(e) => apply(e.target.value)}
                  >
                    <option value="">All statuses</option>
                    <option value="saved">Bookmarked</option>
                    <option value="notes">With notes</option>
                    <option value="missed">Missed</option>
                    <option value="wrong">Incorrect only</option>
                    <option value="blank">Skipped only</option>
                    {page === "bank" && <option value="unseen">Unseen</option>}
                  </select>
                </div>
              </div>
              <div className="row section">
                <div className="flex">
                  <h3>{items.length} questions</h3>
                  <button className="link" onClick={() => navigate(page)}>
                    Reset
                  </button>
                </div>
                <div className="actions">
                  <button
                    disabled={!items.length}
                    className="btn"
                    onClick={custom}
                  >
                    <Timer />
                    Timed set
                  </button>
                  <button
                    disabled={!items.length}
                    className="btn primary"
                    onClick={() =>
                      start(
                        items.slice(0, 65),
                        0,
                        topic || subjects[subject] || "Mixed practice",
                      )
                    }
                  >
                    Practice {Math.min(items.length, 65)} <ArrowRight />
                  </button>
                </div>
              </div>
              {topic && items.length > 0 && (
                <div className="row banner">
                  <b>{topic}</b>
                  <button
                    className="link"
                    onClick={() => {
                      const i = items[0].subject;
                      choose(i);
                      chapterSet(
                        guide[i].findIndex((c) => c[4].includes(topic)),
                      );
                      go("lab");
                    }}
                  >
                    Review concept <BookOpen />
                  </button>
                </div>
              )}
              <div className="list">
                {items.map((q) => (
                  <article key={q.id} className="entry">
                    <button
                      className="grow flex"
                      onClick={() => start([q], 0, q.topic)}
                    >
                      <TopicIcon i={q.subject} />
                      <span className="grow">
                        <b>{q.topic}</b>
                        <small>
                          {label(q)} · {subjects[q.subject] || "EC"} · {q.kind}{" "}
                          · {q.marks} mark{q.marks === 2 ? "s" : ""}
                        </small>
                        {page === "revision" && journal[q.id]?.note && (
                          <small className="note">{journal[q.id].note}</small>
                        )}
                      </span>
                      <span className={"tag " + log[q.id]?.result}>
                        {names[log[q.id]?.result] || "New"}
                      </span>
                    </button>
                    {star(q)}
                  </article>
                ))}
                {!items.length && (
                  <section className="panel">
                    <h3>
                      {page === "revision" && !queue.length
                        ? "No questions due"
                        : "No matches"}
                    </h3>
                    <button className="link mt" onClick={() => browse()}>
                      Browse the full bank <ArrowRight />
                    </button>
                  </section>
                )}
              </div>
            </>
          )}
          {page === "lab" && (
            <>
              {title(
                "Study guide",
                "Choose a subject for revision notes, formulas and related questions.",
              )}
              <div className="layout flip">
                <section className="panel stack">
                  <select
                    aria-label="Subject"
                    value={focus}
                    onChange={(e) => {
                      choose(+e.target.value);
                      chapterSet(0);
                    }}
                  >
                    {subjects.map((g, i) => (
                      <option key={i} value={i}>
                        {g}
                      </option>
                    ))}
                  </select>
                  {guide[focus].map(([h], i) => (
                    <button
                      key={i}
                      className={
                        "chapter " +
                        (i === Math.min(chapter, guide[focus].length - 1)
                          ? "active"
                          : "")
                      }
                      onClick={() => chapterSet(i)}
                    >
                      {h} <ChevronRight />
                    </button>
                  ))}
                </section>
                {guide[focus].map(([h, t, formula, example, related], i) =>
                  i !== Math.min(chapter, guide[focus].length - 1) ? null : (
                    <section className="stack" key={h}>
                      <article className="panel">
                        <div className="flex">
                          <TopicIcon i={focus} />
                          <small>{subjects[focus]}</small>
                        </div>
                        <h2 className="mt">{h}</h2>
                        <p>{t}</p>
                        <div className="tip">{formula}</div>
                        {h === "Sampling theorem" && (
                          <>
                            <div className="wavebox">
                              <Wave sampling={sample} frequency={freq} />
                            </div>
                            <small>
                              One millisecond of a cosine signal. Dots show the
                              sample values.
                            </small>
                            <label>
                              Signal frequency <b>{freq} kHz</b>
                              <input
                                type="range"
                                min="1"
                                max="10"
                                value={freq}
                                onChange={(e) => tune(+e.target.value)}
                              />
                            </label>
                            <label>
                              Sampling frequency <b>{sample} kHz</b>
                              <input
                                type="range"
                                min="1"
                                max="30"
                                value={sample}
                                onChange={(e) => sampleAt(+e.target.value)}
                              />
                            </label>
                            <div
                              className={
                                "tip " +
                                (sample > freq * 2 ? "correct" : "wrong")
                              }
                            >
                              <b>Nyquist rate · {2 * freq} kHz</b>
                              <p>
                                {sample > freq * 2
                                  ? "Above the Nyquist rate. An ideal low-pass filter recovers the sinusoid."
                                  : sample === freq * 2
                                    ? "At the boundary, reconstruction depends on phase. Leave a margin."
                                    : "Undersampled. An ideal baseband reconstruction gives a tone at " +
                                      Math.abs(
                                        freq -
                                          Math.round(freq / sample) * sample,
                                      ) +
                                      " kHz."}
                              </p>
                            </div>
                          </>
                        )}
                        <h3 className="mt">Worked example</h3>
                        <p>{example}</p>
                        <div className="actions mt">
                          {related.length === 1 ? (
                            <button
                              className="btn primary"
                              onClick={() => browse(focus, related[0])}
                            >
                              Topic PYQs <ArrowRight />
                            </button>
                          ) : (
                            <button
                              className="btn primary"
                              onClick={() => start(chapterBank, 0, h)}
                            >
                              Practice chapter · {chapterBank.length}{" "}
                              <ArrowRight />
                            </button>
                          )}
                          {h === "Sampling theorem" && (
                            <button
                              className="btn"
                              onClick={() => start(selected, 0, h)}
                            >
                              Mixed drill · {selected.length}
                            </button>
                          )}
                        </div>
                      </article>
                      <div className="panel">
                        <div className="row">
                          <h3>Related PYQs</h3>
                          <small>
                            {reviewed(chapterBank)} / {chapterBank.length}{" "}
                            reviewed
                          </small>
                        </div>
                        {related.map((t) => {
                          const qs = chapterBank.filter((q) => q.topic === t);
                          return (
                            <button
                              key={t}
                              className="past row"
                              onClick={() => browse(focus, t)}
                            >
                              <b>{t}</b>
                              <span className="score">
                                {qs.length}{" "}
                                {qs.length === 1 ? "question" : "questions"}
                                <ChevronRight />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </section>
                  ),
                )}
              </div>
            </>
          )}
          {page === "mock" && (
            <>
              {title(
                "Mock tests",
                "GATE CBT practice · 15 exam years and 10 original mock papers.",
              )}
              <div className="layout">
                <div className="stack">
                  <Papers
                    history={history}
                    active={active}
                    review={inspect}
                    resume={() => go("session")}
                    papers={Array.from(
                      new Set(
                        catalog.flatMap((q) => (q.paper ? [q.paper] : [])),
                      ),
                    )}
                    pick={(code) => chooseAttempt(paperSelection(code))}
                  />
                  <section className="panel">
                    <h3>Custom mock</h3>
                    <p>
                      Filter by subject, topic, type or year, then choose Timed
                      set to adjust the duration and size.
                    </p>
                    <button className="btn mt" onClick={() => browse()}>
                      <ListFilter />
                      Choose questions
                    </button>
                  </section>
                  <section className="panel">
                    <h3>Sampling mini mock</h3>
                    <p>5 original questions · 8 marks · 10 min</p>
                    <button
                      className="btn mt"
                      onClick={() => start(drills, 10, "Sampling mini mock")}
                    >
                      Start mini mock
                    </button>
                  </section>
                </div>
                <div className="panel">
                  <h3>Your full papers</h3>
                  <div className="progressTotals">
                    <strong>{completedPapers}</strong> / 36 completed
                  </div>
                  <div className="bar">
                    <div
                      style={{ width: (completedPapers / 36) * 100 + "%" }}
                    />
                  </div>
                  <hr />
                  <h3>Before you begin</h3>
                  <p>
                    The timer keeps running when you leave. In a full paper, use
                    Save &amp; Next or Mark for Review &amp; Next to save your
                    response. Use Resume on your desk to return.
                  </p>
                  <hr />
                  <h3>Marking</h3>
                  <p>
                    Wrong MCQs lose ⅓ of the question marks. MSQs require the
                    exact set. Numerical answers must be in range. There is no
                    penalty for incorrect MSQs, NATs or blanks.
                  </p>
                  <p>
                    Questions marked MTA in the final key award full marks to
                    everyone.
                  </p>
                </div>
              </div>
            </>
          )}
          {page === "history" && (
            <>
              {title(
                "Performance",
                "Based on submitted sessions, including retries.",
              )}
              <div className="layout">
                <section className="panel">
                  <h2>Subject accuracy</h2>
                  <p>
                    {accuracy} across {attempted.length} graded attempts
                  </p>
                  {subjects.map((subject, i) => {
                    const records = history
                      .flatMap((r) =>
                        r.ids
                          .filter((id) => map[id].subject === i)
                          .map((id) => r.revealed[id]),
                      )
                      .filter((v) => ["correct", "wrong"].includes(v.result));
                    const n = records.length;
                    const pct = n
                      ? Math.round(
                          (records.filter((v) => v.result === "correct")
                            .length /
                            n) *
                            100,
                        )
                      : 0;
                    return (
                      <div className="mt" key={subject}>
                        <div className="row">
                          <button className="link" onClick={() => browse(i)}>
                            {subject}
                          </button>
                          <small>
                            {n ? pct + "% · " + n + " tried" : "Unattempted"}
                          </small>
                        </div>
                        <div className="bar">
                          <div style={{ width: pct + "%" }} />
                        </div>
                      </div>
                    );
                  })}
                </section>
                <section className="panel">
                  <h3>Test history</h3>
                  {history.length ? (
                    history.map(past)
                  ) : (
                    <p>No submitted sessions yet.</p>
                  )}
                </section>
              </div>
            </>
          )}
          {page === "report" && report && (
            <>
              {!name && (
                <p className="banner">
                  Guest results are temporary. Review your answers before
                  leaving this page.
                </p>
              )}
              {title(
                report.title,
                "Session review · " +
                  date(report.finished) +
                  " · " +
                  duration(elapsed),
                <div className="actions">
                  <button
                    className="btn"
                    onClick={() => chooseAttempt(selectionFor(report))}
                  >
                    <RotateCcw />
                    {report.paper ? "Retake paper" : "Retake set"}
                  </button>
                  {name && (
                    <button className="btn" onClick={() => go("history")}>
                      <History />
                      History
                    </button>
                  )}
                </div>,
              )}
              <section className="panel row">
                <div>
                  <div className="big">
                    {report.score} <em>/ {report.maximum} marks</em>
                  </div>
                  <div className="actions">
                    {Object.entries(names)
                      .filter(([k]) =>
                        Object.values(report.revealed).some(
                          (v) => v.result === k,
                        ),
                      )
                      .map(([k, t]) => (
                        <span className={"tag " + k} key={k}>
                          {t} ·{" "}
                          {
                            Object.values(report.revealed).filter(
                              (v) => v.result === k,
                            ).length
                          }
                        </span>
                      ))}
                  </div>
                </div>
                {missList.length > 0 && (
                  <button
                    className="btn primary"
                    onClick={() => start(missList, 0, "Retry missed questions")}
                  >
                    <RotateCcw />
                    Retry {missList.length} missed
                  </button>
                )}
              </section>
              {report.paper && <Breakdown report={report} map={map} />}
              <ReviewTools
                report={report}
                filter={reviewFilter}
                change={filterReview}
                retry={() =>
                  start(
                    visibleIds.map((id) => map[id]),
                    0,
                    "Review · " + reviewFilter,
                  )
                }
              />

              <div className="list">
                {report.ids.map((id, i) => {
                  const q = map[id],
                    v = report.revealed[id];
                  return (
                    <details
                      hidden={!visibleIds.includes(id)}
                      className="panel"
                      key={id}
                    >
                      <summary>
                        <b>
                          {i + 1}. {q.topic}
                        </b>{" "}
                        · {label(q)}{" "}
                        {report.flags.includes(id) && (
                          <span className="badge">Flagged</span>
                        )}
                        {report.elapsed?.[id] != null && (
                          <span className="qTime">
                            <Clock3 />
                            {duration(Math.round(report.elapsed[id] / 1000))}
                          </span>
                        )}
                        <span className={"tag " + v.result}>
                          {names[v.result]}
                        </span>
                      </summary>
                      <div className="row mt">
                        <small>
                          {q.kind} · {q.marks} mark{q.marks === 2 ? "s" : ""}
                        </small>
                        {star(q)}
                      </div>
                      <Question q={q} />
                      {q.options &&
                        q.options.map((op, j) => (
                          <p key={op}>
                            {"ABCD"[j]}. {op}
                          </p>
                        ))}
                      <b>Your answer · {report.answers[id] || "Blank"}</b>
                      <Feedback q={q} v={v} />
                      {guide[q.subject]?.some((c) =>
                        c[4].includes(q.topic),
                      ) && (
                        <button
                          className="link mt"
                          onClick={() => {
                            choose(q.subject);
                            chapterSet(
                              guide[q.subject].findIndex((c) =>
                                c[4].includes(q.topic),
                              ),
                            );
                            go("lab");
                          }}
                        >
                          <BookOpen />
                          Review concept
                        </button>
                      )}
                      <form
                        className="mt"
                        onSubmit={(e) => {
                          e.preventDefault();
                          const note = String(
                            new FormData(e.currentTarget).get("note"),
                          );
                          const b = e.currentTarget.querySelector("button")!;
                          act(async () => {
                            await updateBook({ question: id, note });
                            b.textContent = "Saved";
                          });
                        }}
                      >
                        <textarea
                          placeholder="What will you remember next time?"
                          name="note"
                          maxLength={2000}
                          defaultValue={journal[id]?.note}
                          onInput={(e) =>
                            (e.currentTarget.form!.querySelector(
                              "button",
                            )!.textContent = "Save note")
                          }
                        />
                        <button className="btn">Save note</button>
                      </form>
                    </details>
                  );
                })}
              </div>
            </>
          )}
          <footer>
            GateScope - ECE · Independent GATE EC study workspace{" "}
            <a
              href={source + "QPs-answer-keys.html"}
              target="_blank"
              rel="noreferrer"
            >
              Official papers and keys <ArrowUpRight />
            </a>
          </footer>
        </div>
      </main>
      {modal && (
        <div className="overlay" onClick={() => open("")}>
          <section
            role="dialog"
            aria-modal="true"
            className="panel modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="row">
              <h2>
                {
                  {
                    account: name ? "Your account" : "Leave guest mode?",
                    goal: "Daily goal",
                    custom: "Timed set",
                    resume: "Session in progress",
                  }[modal]
                }
              </h2>
              <button
                aria-label="Close"
                className="icon"
                onClick={() => open("")}
              >
                <X />
              </button>
            </div>
            {alerts}
            {modal === "resume" && active && replacement && (
              <>
                <p>
                  <b>{active.title}</b> has{" "}
                  {Object.values(active.answers).filter(Boolean).length} of{" "}
                  {active.ids.length} questions answered.
                </p>
                <p>
                  Starting over clears the unfinished attempt and resets the
                  timer. Completed reports stay intact.
                </p>
                <div className="actions mt">
                  <button
                    className="btn primary"
                    disabled={busy}
                    onClick={() => go("session")}
                  >
                    Resume
                  </button>
                  <button
                    className="btn"
                    disabled={busy}
                    onClick={() => {
                      if (active.paper) {
                        open("");
                        prepare(active.paper);
                      } else launch(selectionFor(active));
                    }}
                  >
                    <RotateCcw />
                    Start over
                  </button>
                </div>
                {(replacement.title !== active.title ||
                  replacement.minutes !== selectionFor(active).minutes ||
                  replacement.ids.join() !== active.ids.join()) && (
                  <>
                    <hr />
                    <p>
                      Prefer <b>{replacement.title}</b> instead?
                    </p>
                    <button
                      className="link"
                      disabled={busy}
                      onClick={() => {
                        if (replacement.paper) {
                          open("");
                          prepare(replacement.paper);
                        } else launch(replacement);
                      }}
                    >
                      Discard &amp; switch <ArrowRight />
                    </button>
                  </>
                )}
                {(active.paper || replacement.paper) && (
                  <small className="mt">
                    For full papers, the current attempt stays available until
                    you begin the new exam.
                  </small>
                )}
              </>
            )}
            {modal === "goal" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const n = Number(new FormData(e.currentTarget).get("target"));
                  act(async () => {
                    await updateBook({ target: n });
                    set((prev) => prev && { ...prev, target: n });
                    open("");
                  });
                }}
              >
                <label>
                  Questions per day
                  <input
                    name="target"
                    type="number"
                    required
                    min={1}
                    max={100}
                    defaultValue={s.target}
                  />
                </label>
                <button className="btn primary mt">Save goal</button>
              </form>
            )}
            {modal === "custom" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  open("");
                  let list = [...items];
                  for (let i = list.length - 1; i > 0; i--) {
                    let j = Math.floor(Math.random() * (i + 1));
                    [list[i], list[j]] = [list[j], list[i]];
                  }
                  start(
                    list.slice(0, limit),
                    mins,
                    topic || subjects[subject] || "Custom mock",
                  );
                }}
              >
                <p>
                  Sampled at random from your {items.length} matching questions.
                </p>
                <label>
                  Questions
                  <input
                    type="number"
                    required
                    min={1}
                    max={Math.min(65, items.length)}
                    value={limit || ""}
                    onChange={(e) => size(+e.target.value)}
                  />
                </label>
                <label>
                  Minutes
                  <input
                    type="number"
                    required
                    min={1}
                    max={180}
                    value={mins || ""}
                    onChange={(e) => minutes(+e.target.value)}
                  />
                </label>
                <button className="btn primary mt">Start timed set</button>
              </form>
            )}
            {modal === "account" && (
              <>
                <p>
                  {name
                    ? "Signed in as " +
                      name +
                      ". Your progress will be here when you return."
                    : "Leaving clears your answers, scores and notes. Sign in before starting a test to save your progress."}
                </p>
                <div className="actions mt">
                  <button
                    className="btn primary"
                    disabled={busy}
                    onClick={() =>
                      act(async () => {
                        if (name) await api("account", { action: "logout" });
                        location.reload();
                      })
                    }
                  >
                    {name ? "Sign out" : "Leave and sign in"}
                  </button>
                  <button className="btn" onClick={() => open("")}>
                    Cancel
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
