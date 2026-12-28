import { isTemporary, updateAttempt } from "./attempt";
import { useEffect, useRef, useState } from "react";
import { ApiError, description, type Report, type Run } from "./model";

type Step = { index: number; at: number };
type Write = Pick<Run, "index" | "answers" | "flags"> & {
  steps: Step[];
  write_id: string;
};
type Queue = { version: number; sent?: Write; pending?: Write };
type Closing = "submit" | "discard" | "park";

function restore(initial: Run, key: string) {
  let queue: Queue = { version: initial.version };
  if (isTemporary(initial)) return { queue, run: initial };
  try {
    const stored = JSON.parse(
      sessionStorage.getItem(key) || "null",
    ) as Queue | null;
    if (stored && stored.version === initial.version) queue = stored;
    else if (
      stored?.sent &&
      stored.version + 1 === initial.version &&
      stored.sent.write_id === initial.lastWrite
    )
      queue.pending = stored.pending;
    else sessionStorage.removeItem(key);
  } catch {
    /* Storage may be disabled. Saves still run in memory. */
  }
  const latest = queue.pending || queue.sent;
  const visited = new Set(initial.visited);
  for (const write of [queue.sent, queue.pending])
    for (const step of write?.steps || []) visited.add(initial.ids[step.index]);
  const run = latest
    ? {
        ...initial,
        answers: latest.answers,
        flags: latest.flags,
        index: latest.index,
        visited: [...visited],
      }
    : initial;
  return { queue, run };
}

// Keep one request in flight. Later clicks share one full answer snapshot and
// retain their separate visit times so fast jumps still appear in the report.
export function useExamSync(
  initial: Run,
  offset: number,
  exit: (report?: Report, parked?: Run) => Promise<void>,
) {
  const guest = isTemporary(initial);
  const key = "gatescope:sync:" + initial.token;
  const [start] = useState(() => restore(initial, key));
  const [a, set] = useState(start.run);
  const [draft, change] = useState(a.answers[a.ids[a.index]] || "");
  const [busy, lock] = useState(false);
  const [saving, status] = useState(
    !!(start.queue.sent || start.queue.pending),
  );
  const [syncError, fail] = useState("");
  const [conflict, stop] = useState(false);
  const queue = start.queue;
  const latest = useRef(a);
  const active = useRef(false);
  const ending = useRef<Closing | undefined>(undefined);
  const timer = useRef<number | undefined>(undefined);
  const retries = useRef(0);
  function persist() {
    if (guest) return;
    try {
      if (!queue.sent && !queue.pending) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify(queue));
    } catch {
      /* The unload guard below still protects unsynced edits. */
    }
  }
  async function pump() {
    if (active.current || conflict) return;
    clearTimeout(timer.current);
    active.current = true;
    try {
      while (queue.sent || queue.pending || ending.current) {
        if (!queue.sent) {
          queue.sent = queue.pending;
          delete queue.pending;
          persist();
        }
        const closing = ending.current;
        // If a save might have succeeded, replay that exact request before
        // submitting. Its write ID makes this safe across lost acknowledgements.
        const write = queue.sent;
        const action = write || closing === "park" ? "save" : closing;
        const { index, answers, flags } = write || latest.current;
        const reply = await updateAttempt(
          {
            token: initial.token,
            version: queue.version,
            index,
            answers,
            flags,
            action,
            steps: write?.steps,
            write_id: write?.write_id,
          },
          15000,
        );
        retries.current = 0;
        fail("");
        if ("finished" in reply || !write) {
          delete queue.pending;
          delete queue.sent;
          persist();
          status(false);
          await exit(
            "finished" in reply ? reply : undefined,
            closing === "park" && !("finished" in reply) ? reply : undefined,
          );
          return;
        }
        queue.version = reply.version;
        delete queue.sent;
        persist();
        if (!queue.pending && ending.current === "park") {
          status(false);
          await exit(undefined, reply);
          return;
        }
      }
      status(false);
    } catch (error) {
      const blocked =
        error instanceof ApiError && error.status < 500 && error.status !== 429;
      if (blocked) {
        stop(true);
        fail(description(error));
      } else {
        fail(
          "Connection interrupted. Changes are pending in this tab. Keep it open to sync.",
        );
        timer.current = window.setTimeout(
          pump,
          Math.min(15000, 1000 * 2 ** retries.current++),
        );
      }
    } finally {
      active.current = false;
    }
  }
  useEffect(() => {
    const retry = () => {
      if (queue.sent || queue.pending || ending.current) void pump();
    };
    const guard = (e: BeforeUnloadEvent) => {
      if (!queue.sent && !queue.pending && !ending.current) return;
      e.preventDefault();
      e.returnValue = true;
    };
    if (!conflict) {
      retry();
      window.addEventListener("online", retry);
      window.addEventListener("beforeunload", guard);
    }
    return () => {
      window.removeEventListener("online", retry);
      window.removeEventListener("beforeunload", guard);
      clearTimeout(timer.current);
    };
  }, [conflict]);
  function move(next: Run) {
    if (ending.current || conflict) return;
    const id = next.ids[next.index];
    next.visited = [...new Set([...(next.visited || []), id])];
    latest.current = next;
    set(next);
    change(next.answers[id] || "");
    const steps = queue.pending?.steps || [];
    if (steps.length >= 256) steps.shift();
    steps.push({ index: next.index, at: Date.now() + offset });
    queue.pending = {
      index: next.index,
      answers: next.answers,
      flags: next.flags,
      steps,
      write_id: crypto.randomUUID(),
    };
    persist();
    status(true);
    if (!syncError) void pump();
  }
  function finish(action: Closing) {
    if (ending.current || conflict) return;
    ending.current = action;
    lock(true);
    void pump();
  }
  return {
    a,
    draft,
    change,
    busy: busy || conflict,
    saving,
    syncError,
    conflict,
    retry: pump,
    move,
    finish,
  };
}
