import { updateAttempt, isTemporary } from "./attempt";
import { type ReactNode, useState, useEffect, useRef } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Calculator,
  Check,
  ChevronLeft,
  Clock3,
  Expand,
  Flag,
  X,
} from "lucide-react";
import { Parser } from "expr-eval-fork";
import {
  type Q,
  type Verdict,
  type Report,
  type Run,
  names,
  label,
  subjects,
  description,
  duration,
} from "./model";
export function imageUrl(q: Q) {
  return q.legacy
    ? "/api/item/" + q.paper + "/" + q.number
    : "/questions/" + q.id + ".webp";
}
export function useWarmQuestions(a: Run, map: Record<string, Q>) {
  const next = a.ids[(a.index + 1) % a.ids.length];
  const second = a.ids[(a.index + 2) % a.ids.length];
  const section = a.paper && a.index < 10 ? a.ids[10] : undefined;
  useEffect(() => {
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;
    if (connection?.saveData) return;
    for (const id of new Set([next, second, section])) {
      if (!id || map[id].text) continue;
      const image = new Image();
      image.fetchPriority = "low";
      image.src = imageUrl(map[id]);
    }
  }, [next, second, section]);
}
export function Question({
  q,
  exam = false,
  priority = false,
}: {
  q: Q;
  exam?: boolean;
  priority?: boolean;
}) {
  const [zoom, setZoom] = useState(false),
    [failed, fail] = useState(false);
  if (q.text) return <h2 className="mt">{q.text}</h2>;
  const link = q.legacy ? q.source : q.source + "#page=" + q.page;
  return (
    <div className="prompt">
      <div className="row">
        {(!exam || failed) && !q.paper?.startsWith("2015") && (
          <a target="_blank" rel="noreferrer" className="link" href={link}>
            Official paper · p. {q.page} <ArrowUpRight />
          </a>
        )}
        {!failed && (
          <button className="link" onClick={() => setZoom(true)}>
            <Expand />
            Enlarge
          </button>
        )}
      </div>
      {failed ? (
        <p>
          Question image unavailable.{" "}
          <button className="link" onClick={() => fail(false)}>
            Retry image
          </button>
        </p>
      ) : (
        <button
          aria-label="Enlarge question image"
          className="sheet"
          onClick={() => setZoom(true)}
        >
          <img
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            src={imageUrl(q)}
            alt={label(q) + " – " + q.topic}
            onError={() => fail(true)}
          />
        </button>
      )}
      {zoom && (
        <div className="zoom" role="dialog" aria-label="Question image">
          <button className="btn" onClick={() => setZoom(false)}>
            <X />
            Close
          </button>
          <img loading="lazy" src={imageUrl(q)} alt={q.topic} />
        </div>
      )}
    </div>
  );
}
export function Feedback({ q, v }: { q: Q; v: Verdict }) {
  return (
    <div className={"tip " + v.result}>
      <b>
        {names[v.result]} · {Number((v.thirds / 3).toFixed(2))} marks
      </b>
      <p>
        {v.result === "bonus"
          ? "The final key awards these marks to everyone."
          : "Accepted answer · " + v.answer}
      </p>
      {v.why && <p>{v.why}</p>}
      {q.id === "2025-38" && (
        <p>
          Shifting the sampling grid changes the phases of the repeated spectra.
          The baseband copy has no phase shift. With Tₛ &lt; π/ωc, the copies do
          not overlap and the gain Tₛ cancels the sampling scale factor.
        </p>
      )}
      {v.key && (
        <a href={v.key} target="_blank" rel="noreferrer" className="link">
          Final key · Q{q.number}
          <ArrowUpRight />
        </a>
      )}
    </div>
  );
}
export function Calc({ close }: { close: () => void }) {
  const [line, write] = useState(""),
    [bad, error] = useState(false);
  function key(k: string) {
    error(false);
    if (k === "AC") return write("");
    if (k === "DEL") return write(line.slice(0, -1));
    if (k !== "=")
      return write(
        (
          line +
          (["sin", "cos", "tan", "sqrt", "ln", "log10"].includes(k)
            ? k + "("
            : k)
        ).slice(0, 140),
      );
    try {
      let value = new Parser({ allowMemberAccess: false }).evaluate(line);
      if (typeof value !== "number" || !isFinite(value)) throw Error();
      write(String(+value.toPrecision(12)));
    } catch {
      error(true);
    }
  }
  return (
    <div className="panel calc" role="dialog">
      <div className="row">
        <b>Calculator · RAD</b>
        <button className="icon" aria-label="Close calculator" onClick={close}>
          <X />
        </button>
      </div>
      <output>{bad ? "Check expression" : line || "0"}</output>
      <div>
        {[
          "sin",
          "cos",
          "tan",
          "PI",
          "sqrt",
          "ln",
          "log10",
          "^",
          "(",
          ")",
          "DEL",
          "AC",
          "7",
          "8",
          "9",
          "/",
          "4",
          "5",
          "6",
          "*",
          "1",
          "2",
          "3",
          "-",
          "0",
          ".",
          "=",
          "+",
        ].map((k) => (
          <button key={k} onClick={() => key(k)}>
            {k}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Exam({
  initial,
  offset,
  map,
  star,
  exit,
  alerts,
}: {
  initial: Run;
  offset: number;
  map: Record<string, Q>;
  star: (q: Q) => ReactNode;
  exit: (r?: Report, parked?: Run) => Promise<void>;
  alerts: ReactNode;
}) {
  const [a, set] = useState(initial),
    [busy, lock] = useState(false),
    [error, err] = useState(""),
    [saved, status] = useState(true),
    [dialog, ask] = useState(""),
    [calc, toggle] = useState(false);
  const left = () =>
    Math.max(0, Math.ceil((initial.end - Date.now() - offset) / 1000));
  const [seconds, tick] = useState(left);
  const latest = useRef(initial),
    version = useRef(initial.version),
    pending = useRef(Promise.resolve()),
    sequence = useRef(0),
    closing = useRef(false);
  const q = map[a.ids[a.index]],
    v = a.revealed[q.id],
    value = a.answers[q.id] || "",
    flag = a.flags.includes(q.id),
    n = a.ids.filter((id) => a.answers[id]).length;
  const timed = !!a.end;
  useWarmQuestions(a, map);
  function send(next: Run, action = "save", pause = false) {
    if (closing.current) return;
    if (action !== "save" || pause) lock(true);
    // A save and a check can share one draft. Only the newest request
    // should replace the displayed draft, but every write advances version.
    const request = ++sequence.current;
    status(false);
    const update = async () => {
      if (closing.current) return;
      // Later input supersedes queued keystrokes. Checks and exits always run.
      if (action === "save" && !pause && request !== sequence.current) return;
      try {
        const data = await updateAttempt({
          token: next.token,
          version: version.current,
          index: next.index,
          flags: next.flags,
          answers: next.answers,
          action,
        });
        if ("finished" in data || action === "discard" || pause) {
          closing.current = true;
          await exit(
            "finished" in data ? data : undefined,
            pause ? data : undefined,
          );
          return;
        }
        version.current = data.version;
        if (request === sequence.current) {
          latest.current = data;
          set(data);
          status(true);
        }
        err("");
      } catch (e) {
        closing.current = false;
        err(description(e));
      } finally {
        if (action !== "save" || pause) lock(false);
      }
    };
    pending.current = pending.current.then(update);
  }
  function edit(change: Partial<Run>) {
    if (busy || closing.current) return;
    const next = { ...latest.current, ...change };
    latest.current = next;
    set(next);
    send(next);
  }
  function move(index: number) {
    edit({ index });
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    if (!initial.end) return;
    const timer = setInterval(() => {
      const t = left();
      tick(t);
      if (t === 0) {
        clearInterval(timer);
        ask("");
        send(latest.current, "submit");
      }
    }, 500);
    return () => clearInterval(timer);
  }, []);
  function answer(x: string) {
    if (!v) edit({ answers: { ...a.answers, [q.id]: x } });
  }
  function option(x: string) {
    answer(
      q.kind === "MSQ"
        ? value.includes(x)
          ? value.replace(x, "")
          : [...value, x].sort().join("")
        : x,
    );
  }
  return (
    <div className="exam">
      <header>
        <div className="frame row">
          <button
            className="plain"
            disabled={busy}
            onClick={() => send(latest.current, "save", true)}
          >
            <ChevronLeft />
            Study desk
          </button>
          <div className="flex">
            <small className="hide">
              {isTemporary(a)
                ? "Guest · Temporary"
                : saved
                  ? "Saved"
                  : "Saving…"}
            </small>
            <button
              className="icon"
              aria-label="Calculator"
              onClick={() => toggle(!calc)}
            >
              <Calculator />
            </button>
            {timed ? (
              <b className="clock">
                <Clock3 />
                {duration(seconds)}
              </b>
            ) : (
              <span className="badge">Practice</span>
            )}
          </div>
        </div>
      </header>
      <div className="frame content">
        {alerts}
        {error && (
          <div role="alert" className="alert">
            {error}
            <button onClick={() => location.reload()}>Reload</button>
          </div>
        )}
        <div className="row title">
          <div>
            <h1>{a.title}</h1>
            <p>
              {subjects[q.subject] || "EC"} · {q.topic}
            </p>
          </div>
          <b>
            Question {a.index + 1} of {a.ids.length}
          </b>
        </div>
        <div className="layout">
          <section className="panel examMain">
            <div className="row">
              <div className="actions">
                <span className="badge">{label(q)}</span>
                <b>{q.kind}</b>
                <small>
                  +{q.marks} /{" "}
                  {q.kind === "MCQ" ? (q.marks === 1 ? "−⅓" : "−⅔") : "0"}
                </small>
              </div>
              {star(q)}
            </div>
            <Question key={q.id} q={q} />
            <p className="mt">
              {q.kind === "MCQ"
                ? "Choose one answer"
                : q.kind === "MSQ"
                  ? "Select every correct answer"
                  : "Enter a numerical answer"}
            </p>
            <div className={"opts " + (q.text ? "" : "short")}>
              {q.kind === "NAT" ? (
                <input
                  key={q.id}
                  type="number"
                  step="any"
                  aria-label="Numerical answer"
                  disabled={!!v || busy}
                  placeholder="Enter value"
                  value={value}
                  onChange={(e) => answer(e.target.value)}
                />
              ) : (
                ["A", "B", "C", "D"].map((l, i) => (
                  <button
                    key={l}
                    disabled={!!v || busy}
                    aria-pressed={value.includes(l)}
                    onClick={() => option(l)}
                    className={"opt " + (value.includes(l) ? "selected" : "")}
                  >
                    <span>{l}</span>
                    {q.options?.[i]}
                    {value.includes(l) && <Check />}
                  </button>
                ))
              )}
            </div>
            {v && <Feedback q={q} v={v} />}
            <div className="actions mt">
              {!v && (
                <button
                  className="plain muted"
                  disabled={busy}
                  onClick={() => answer("")}
                >
                  Clear response
                </button>
              )}
              <button
                disabled={busy}
                onClick={() =>
                  edit({
                    flags: flag
                      ? a.flags.filter((id) => id !== q.id)
                      : [...a.flags, q.id],
                  })
                }
                className="link"
              >
                <Flag />
                {flag ? "Unflag" : "Mark for review"}
              </button>
            </div>
            <hr />
            <div className="row">
              <button
                className="btn"
                disabled={busy || !a.index}
                onClick={() => move(a.index - 1)}
              >
                Previous
              </button>
              <div className="actions">
                {!timed && !v && (
                  <button
                    className="btn primary"
                    disabled={!value || busy}
                    onClick={() => send(latest.current, "check")}
                  >
                    Check answer
                  </button>
                )}
                {a.index < a.ids.length - 1 ? (
                  <button
                    className={"btn " + (v || timed ? "primary" : "")}
                    disabled={busy}
                    onClick={() => move(a.index + 1)}
                  >
                    Next <ArrowRight />
                  </button>
                ) : (
                  <button className="btn" onClick={() => ask("submit")}>
                    Finish
                  </button>
                )}
              </div>
            </div>
          </section>
          <section className="panel">
            <div className="row">
              <h3>Question map</h3>
              <small>
                {n} / {a.ids.length}
              </small>
            </div>
            <div className="palette">
              {a.ids.map((id, i) => (
                <button
                  key={id}
                  title={label(map[id])}
                  disabled={busy}
                  className={
                    (a.answers[id] ? "answered " : "") +
                    (a.flags.includes(id) ? "flag " : "") +
                    (i === a.index ? "here" : "")
                  }
                  onClick={() => move(i)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <div className="actions">
              <span className="tag correct">Answered · {n}</span>
              <span className="tag flag">Flagged · {a.flags.length}</span>
            </div>
            <p>{a.ids.length - n} unanswered</p>
            <hr />
            <button
              className="btn primary wide"
              disabled={busy}
              onClick={() => ask("submit")}
            >
              Submit set
            </button>
            <button
              className="plain muted wide mt"
              disabled={busy}
              onClick={() => ask("discard")}
            >
              Discard session
            </button>
          </section>
        </div>
      </div>
      {calc && <Calc close={() => toggle(false)} />}
      {dialog && (
        <div className="overlay">
          <div role="dialog" className="panel modal">
            <h2>
              {dialog === "discard"
                ? "Discard this set?"
                : "Submit your answers?"}
            </h2>
            <p>
              {dialog === "discard"
                ? "Your responses in this session will be lost."
                : a.ids.length -
                  n +
                  " blank. Flagged answers count toward your score."}
            </p>
            <div className="actions mt">
              <button className="btn" onClick={() => ask("")}>
                Cancel
              </button>
              <button
                className="btn primary"
                onClick={() => {
                  send(latest.current, dialog);
                  ask("");
                }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
